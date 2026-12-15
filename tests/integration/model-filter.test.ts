/**
 * Model visibility filtering: Config-backed startup behavior, live changes
 * through the settings Remote, command diagnostics, and the real Host Gateway.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import TypertGatewayService from '@deepseek-ai/dsh-api-gateway'
import RemoteAccessService from '@deepseek-ai/dsh-api-remote-access'
import TypertRegistry from '@deepseek-ai/dsh-typert-registry'
import type { PeerScope } from '@deepseek-ai/dsh-typert-protocol'
import { createSiwcCommand } from '../../src/commands.ts'
import type { ModelFilterController } from '../../src/model-filter.ts'
import { SiwcUiRemote, UI_NAMESPACE } from '../../src/remote.ts'
import { MockOpenAI } from '../helpers/mock-openai.ts'
import { mountHarness, signIn, type Harness } from '../helpers/harness.ts'

let mock: MockOpenAI

beforeEach(async () => {
  mock = await new MockOpenAI().start()
})

afterEach(async () => {
  await mock.stop()
})

function fakeFilter(initial: readonly string[] = []): ModelFilterController & { edits: string[][] } {
  let hidden = [...initial]
  const edits: string[][] = []
  return {
    edits,
    editable: () => true,
    current: () => [...hidden],
    async update(models) {
      edits.push([...models])
      hidden = [...models]
    },
  }
}

async function runModels(h: Harness): Promise<string> {
  const cmd = createSiwcCommand(h.session, h.adapter)
  const result = await cmd.handler({ rawInput: 'models', signal: new AbortController().signal } as never)
  expect(result.kind).toBe('success')
  return result.text ?? ''
}

describe('hidden model filter', () => {
  it('omits configured slugs from the DSH catalog, normalizes them, and keeps exact-id resolution', async () => {
    const h = await mountHarness(mock, { hiddenModels: [' model-b ', '', 'model-b'] })
    try {
      await signIn(h, mock)
      const models = await h.ctx.llm.listModels('openai-siwc')
      expect(models.map((model) => model.id)).toEqual(['model-a'])
      expect(models[0]).toMatchObject({ name: 'Model A', inputModalities: ['text', 'image'] })
      expect(await h.ctx.llm.isModelInCatalog('openai-siwc', 'model-a')).toBe(true)
      expect(await h.ctx.llm.isModelInCatalog('openai-siwc', 'model-b')).toBe(false)
      expect((await h.adapter.fetchCatalog()).map((model) => model.slug)).toEqual(['model-a', 'model-b'])
      const resolved = await h.ctx.llm.resolveModelInfo('openai-siwc', 'model-b')
      expect(resolved).toMatchObject({ id: 'model-b', name: 'Model B', inputModalities: ['text'] })
      expect(h.adapter.hiddenModelSlugs()).toEqual(['model-b'])
    } finally {
      await h.dispose()
    }
  })

  it('updates the live catalog and announces the change after a Remote save', async () => {
    const filter = fakeFilter()
    const h = await mountHarness(mock, {}, undefined, undefined, filter)
    try {
      const service = h.ctx.get(UI_NAMESPACE)
      expect(service).toBeInstanceOf(SiwcUiRemote)
      const ui = service as SiwcUiRemote
      expect(await ui.getModelFilter()).toMatchObject({
        signedIn: false,
        catalogLoaded: false,
        editable: true,
        hiddenModels: [],
        models: [],
      })
      await signIn(h, mock)
      const unsaved = await ui.getModelFilter()
      expect(unsaved.catalogLoaded).toBe(true)
      expect(unsaved.models).toEqual([
        { id: 'model-a', name: 'Model A', hidden: false },
        { id: 'model-b', name: 'Model B', hidden: false },
      ])

      const updates: string[] = []
      h.ctx.on('llm/models-updated', (provider) => updates.push(provider))
      const saved = await ui.setHiddenModels([' model-a ', 'model-a', ''])
      expect(saved).toEqual({ status: 'saved', hiddenModels: ['model-a'] })
      expect(await ui.getModelFilter()).toMatchObject({
        signedIn: true,
        catalogLoaded: true,
        editable: true,
        hiddenModels: ['model-a'],
        models: [
          { id: 'model-a', name: 'Model A', hidden: true },
          { id: 'model-b', name: 'Model B', hidden: false },
        ],
      })
      expect(filter.edits).toEqual([['model-a']])
      expect(updates).toEqual(['openai-siwc'])
      expect((await h.ctx.llm.listModels('openai-siwc')).map((model) => model.id)).toEqual(['model-b'])

      expect((await ui.setHiddenModels([])).status).toBe('saved')
      expect((await h.ctx.llm.listModels('openai-siwc')).map((model) => model.id)).toEqual(['model-a', 'model-b'])
      expect(filter.edits).toEqual([['model-a'], []])

      const invalid = await ui.setHiddenModels('model-a' as never)
      expect(invalid.status).toBe('error')
      expect(filter.edits).toHaveLength(2)
    } finally {
      await h.dispose()
    }
  })

  it('is read-only without a ConfigEditor and does not change the filter on a rejected save', async () => {
    const h = await mountHarness(mock, { hiddenModels: ['model-b'] })
    try {
      await signIn(h, mock)
      const ui = h.ctx.get(UI_NAMESPACE) as SiwcUiRemote
      const state = await ui.getModelFilter()
      expect(state).toMatchObject({
        signedIn: true,
        catalogLoaded: true,
        editable: false,
        hiddenModels: ['model-b'],
      })
      expect(state.models).toEqual([
        { id: 'model-a', name: 'Model A', hidden: false },
        { id: 'model-b', name: 'Model B', hidden: true },
      ])
      const rejected = await ui.setHiddenModels(['model-a'])
      expect(rejected.status).toBe('error')
      expect((await h.ctx.llm.listModels('openai-siwc')).map((model) => model.id)).toEqual(['model-a'])
    } finally {
      await h.dispose()
    }
  })

  it('marks hidden entries in /siwc models while keeping the full account catalog visible', async () => {
    const h = await mountHarness(mock, { hiddenModels: ['model-b'] })
    try {
      await signIn(h, mock)
      const text = await runModels(h)
      expect(text).toContain('- model-a — Model A')
      expect(text).toContain('- model-b — Model B (hidden from the DSH model picker)')
    } finally {
      await h.dispose()
    }
  })

  it('exposes getModelFilter and setHiddenModels through the real Host Gateway in source mode', async () => {
    const filter = fakeFilter()
    const h = await mountHarness(mock, {}, undefined, undefined, filter)
    try {
      await signIn(h, mock)
      await h.ctx.plugin(TypertRegistry)
      await h.ctx.plugin(RemoteAccessService)
      await h.ctx.plugin(TypertGatewayService, {})
      const peer: PeerScope = {
        id: 'settings-test-owner' as PeerScope['id'],
        ctx: h.ctx,
        principal: { kind: 'owner' },
        signal: new AbortController().signal,
        interactions: 'none',
        dispose: async () => {},
      }
      const initial = await h.ctx.typertGateway.invoke({
        namespace: UI_NAMESPACE,
        method: 'getModelFilter',
        args: {},
        peer,
      }) as { models?: unknown[] }
      expect(initial).toMatchObject({ signedIn: true, catalogLoaded: true, editable: true, hiddenModels: [] })
      expect(initial.models).toHaveLength(2)
      const saved = await h.ctx.typertGateway.invoke({
        namespace: UI_NAMESPACE,
        method: 'setHiddenModels',
        args: { hiddenModels: ['model-b'] },
        peer,
      })
      expect(saved).toMatchObject({ status: 'saved', hiddenModels: ['model-b'] })
      expect(filter.edits).toEqual([['model-b']])
      expect((await h.ctx.llm.listModels('openai-siwc')).map((model) => model.id)).toEqual(['model-a'])
      const refreshed = await h.ctx.typertGateway.invoke({
        namespace: UI_NAMESPACE,
        method: 'getModelFilter',
        args: {},
        peer,
      }) as { hiddenModels?: unknown[]; models?: unknown[] }
      expect(refreshed).toMatchObject({ catalogLoaded: true, hiddenModels: ['model-b'] })
      expect(refreshed.models).toHaveLength(2)
    } finally {
      await h.dispose()
    }
  })

  it('distinguishes an unavailable catalog from a catalog without a saved hidden id', async () => {
    const h = await mountHarness(mock, { hiddenModels: ['model-b'] })
    try {
      const ui = h.ctx.get(UI_NAMESPACE) as SiwcUiRemote
      expect(await ui.getModelFilter()).toMatchObject({
        signedIn: false,
        catalogLoaded: false,
        hiddenModels: ['model-b'],
        models: [],
      })

      await signIn(h, mock)
      mock.models = { unexpected: true }
      h.adapter.invalidateCatalog()
      const failed = await ui.getModelFilter()
      expect(failed).toMatchObject({
        signedIn: true,
        catalogLoaded: false,
        hiddenModels: ['model-b'],
        models: [],
      })
      expect(failed.catalogError).toEqual(expect.any(String))

      mock.models = { models: [] }
      h.adapter.invalidateCatalog()
      expect(await ui.getModelFilter()).toMatchObject({
        signedIn: true,
        catalogLoaded: true,
        hiddenModels: ['model-b'],
        models: [],
      })
    } finally {
      await h.dispose()
    }
  })
})
