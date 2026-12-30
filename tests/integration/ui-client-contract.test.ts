/**
 * Contract test for the hand-written settings Client module. It runs the
 * module factory and apply against inert service stubs only to capture the
 * Remote contribution, then verifies that contribution with the real Typert
 * registry. It never renders React or claims to verify the visual page.
 */
import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import TypertRegistry from '@deepseek-ai/dsh-typert-registry'
import type { InvocationDescriptor, TypertRemoteContribution } from '@deepseek-ai/dsh-typert-protocol'

interface LoadedClient {
  id: string
  factory(require: (name: string) => unknown): {
    inject: string[]
    apply(ctx: unknown): Promise<void> | void
  }
}

describe('settings Client module contract', () => {
  it.each(['remote:openaiSiwc', 'remote.openaiSiwc'])('resolves %s, mounts the Typert contribution and registers both settings slots', async (serviceKey) => {
    const source = await readFile(new URL('../../client.js', import.meta.url), 'utf8')
    const entries: LoadedClient[] = []
    const globals = globalThis as unknown as { window?: unknown }
    const previousWindow = globals.window
    globals.window = {
      __ModuleLoader__: {
        load(entry: LoadedClient) {
          entries.push(entry)
        },
      },
    }

    try {
      await import(`data:text/javascript;base64,${Buffer.from(source + '\n// ' + serviceKey).toString('base64')}`)
      expect(entries).toHaveLength(1)
      expect(entries[0]!.id).toBe('@hackforjoy/dsh-openai-siwc')

      const reactStub = {
        createElement: () => null,
        useCallback: (callback: unknown) => callback,
        useEffect: () => {},
        useId: () => 'test-id',
        useRef: (value: unknown) => ({ current: value }),
        useState: (value: unknown) => [value, () => {}],
        useSyncExternalStore: () => undefined,
      }
      const plugin = entries[0]!.factory((name) => {
        if (name === 'react') return reactStub
        throw new Error(`unexpected Client import: ${name}`)
      })
      expect(plugin.inject).toEqual(['slots', 'locale', 'remote'])

      let contribution: TypertRemoteContribution | undefined
      const slots: Array<{ name: string; id: string }> = []
      const calls = {
        getStatus: async () => ({ ok: true, value: {} }),
        getModelFilter: async () => ({ ok: true, value: {} }),
        setHiddenModels: async () => ({ ok: true, value: {} }),
        getRetryPolicy: async () => ({ ok: true, value: {} }),
        setRetryPolicy: async () => ({ ok: true, value: {} }),
        login: async () => ({ ok: true, value: {} }),
        logout: async () => ({ ok: true, value: {} }),
      }
      const lookups: string[] = []
      const ctx = {
        effect: (callback: () => unknown) => {
          callback()
        },
        locale: {
          register: () => () => {},
          bind: () => (key: string) => key,
          subscribe: () => () => {},
          getSnapshot: () => ({ revision: 0 }),
        },
        remote: {
          $mount: async (value: TypertRemoteContribution) => {
            contribution = value
            return async () => {}
          },
        },
        get: (key: string) => {
          lookups.push(key)
          return key === serviceKey ? calls : undefined
        },
        slots: {
          inject: (_name: string, callback: () => unknown) => {
            callback()
          },
          register: (options: { name: string; id: string }) => {
            slots.push({ name: options.name, id: options.id })
            return () => {}
          },
        },
      }

      await plugin.apply(ctx)
      expect(lookups).toEqual(serviceKey.includes(':') ? [serviceKey] : ['remote:openaiSiwc', serviceKey])
      expect(slots).toEqual([
        { name: 'settings.section', id: 'openai-siwc' },
        { name: 'settings.section.icon', id: 'openai-siwc' },
      ])
      expect(contribution).toBeDefined()

      const registryCtx = new Context()
      await registryCtx.plugin(TypertRegistry)
      try {
        const unmount = registryCtx.typert.remotes.register(contribution!)
        const descriptors: readonly InvocationDescriptor[] = registryCtx.typert.remotes.list()
        expect(descriptors.map(descriptor => `${descriptor.namespace}/${descriptor.method}`).sort()).toEqual([
          'openaiSiwc/getModelFilter',
          'openaiSiwc/getRetryPolicy',
          'openaiSiwc/getStatus',
          'openaiSiwc/login',
          'openaiSiwc/logout',
          'openaiSiwc/setHiddenModels',
          'openaiSiwc/setRetryPolicy',
        ])
        const login = descriptors.find(descriptor => descriptor.method === 'login')!
        expect(login.cancellation).toEqual({ parameter: 'signal' })
        const codec = login.parameters[0]!.codec
        if (codec.mode !== 'strict') throw new Error('expected a strict boolean codec')
        const schema = codec.create() as unknown as { safeParse(value: unknown): { success: boolean; data?: unknown } }
        expect(schema.safeParse(false)).toEqual({ success: true, data: false })
        expect(schema.safeParse('false').success).toBe(false)
        const setter = descriptors.find(descriptor => descriptor.method === 'setHiddenModels')!
        const hiddenCodec = setter.parameters[0]!.codec
        if (hiddenCodec.mode !== 'strict') throw new Error('expected a strict hidden-model array codec')
        const hiddenSchema = hiddenCodec.create() as unknown as {
          safeParse(value: unknown): { success: boolean; data?: unknown }
        }
        expect(hiddenSchema.safeParse(['model-a', 'model-b'])).toEqual({
          success: true,
          data: ['model-a', 'model-b'],
        })
        expect(hiddenSchema.safeParse('model-a').success).toBe(false)
        expect(hiddenSchema.safeParse(['model-a', 7]).success).toBe(false)
        const retrySetter = descriptors.find(descriptor => descriptor.method === 'setRetryPolicy')!
        const retryCodec = retrySetter.parameters[0]!.codec
        if (retryCodec.mode !== 'strict') throw new Error('expected a strict retry policy codec')
        const retrySchema = retryCodec.create() as unknown as {
          safeParse(value: unknown): { success: boolean; data?: unknown }
        }
        expect(retrySchema.safeParse({
          mode: 'normal',
          maxRetries: 3,
          retryableCodes: ['SIWC_SHARING_LIMIT', 'QUOTA'],
          backoff: { initialDelayMs: 1000, maxDelayMs: 30000, jitterRatio: 0.1 },
        }).success).toBe(true)
        expect(retrySchema.safeParse({ mode: 'always' }).success).toBe(true)
        expect(retrySchema.safeParse({ mode: 'invalid' }).success).toBe(false)
        expect(retrySchema.safeParse({ mode: 'normal', maxRetries: -1 }).success).toBe(false)
        expect(retrySchema.safeParse('normal').success).toBe(false)
        unmount()
      } finally {
        await registryCtx.fiber.dispose()
      }
    } finally {
      if (previousWindow === undefined) delete globals.window
      else globals.window = previousWindow
    }
  })
})
