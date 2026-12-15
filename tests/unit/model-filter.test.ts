import { describe, expect, it } from 'vitest'
import { Config } from '../../src/index.ts'
import {
  createConfigModelFilter,
  normalizeHiddenModels,
  type ConfigEditorLike,
} from '../../src/model-filter.ts'

describe('model filter', () => {
  it('trims, drops empty entries, and de-duplicates hidden slugs in order', () => {
    expect(normalizeHiddenModels([' model-b ', '', '  ', 'model-a', 'model-b', 42 as never])).toEqual([
      'model-b',
      'model-a',
    ])
    expect(normalizeHiddenModels(undefined)).toEqual([])
    expect(normalizeHiddenModels('model-a' as never)).toEqual([])
  })

  it('keeps hiddenModels as a volatile Config field with an empty default', () => {
    const defaults = Config({}) as unknown as { hiddenModels: { get(): string[] } }
    expect(defaults.hiddenModels.get()).toEqual([])
    const configured = Config({ hiddenModels: ['model-b'] }) as unknown as { hiddenModels: { get(): string[] } }
    expect(configured.hiddenModels.get()).toEqual(['model-b'])
  })

  it('edits only hiddenModels through the optional ConfigEditor and is read-only when it is absent', async () => {
    let hidden = ['model-a']
    let entry: unknown = { id: 'include:openai-siwc' }
    const edits: Array<Record<string, unknown>> = []
    const editor: ConfigEditorLike = {
      async edit(target, change) {
        expect(target).toBe(entry)
        const next = change({ defaultContextWindow: 128_000, hiddenModels: hidden }, {})
        edits.push(next)
        hidden = next.hiddenModels as string[]
      },
    }
    const controller = createConfigModelFilter({
      entry: () => entry,
      hiddenModels: { get: () => hidden },
      configEditor: () => editor,
    })
    expect(controller.editable()).toBe(true)
    expect(controller.current()).toEqual(['model-a'])
    await controller.update([' model-a ', 'model-b', 'model-a', ''])
    expect(edits).toEqual([{ defaultContextWindow: 128_000, hiddenModels: ['model-a', 'model-b'] }])
    expect(controller.current()).toEqual(['model-a', 'model-b'])

    entry = undefined
    expect(controller.editable()).toBe(false)
    await expect(controller.update(['model-a'])).rejects.toThrow(/configuration editing is unavailable/)

    const readOnly = createConfigModelFilter({
      entry: () => ({ id: 'row' }),
      hiddenModels: { get: () => ['model-a'] },
      configEditor: () => undefined,
    })
    expect(readOnly.editable()).toBe(false)
    expect(readOnly.current()).toEqual(['model-a'])
    await expect(readOnly.update([])).rejects.toThrow(/configuration editing is unavailable/)
  })
})
