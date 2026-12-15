/**
 * Model visibility filtering. Hidden entries are exact model slugs kept in
 * the plugin Config; this module normalizes them and edits the live Config
 * through the profile ConfigEditor. It never keeps a second filtered catalog.
 */

/** Read and update the saved hidden-model list for the settings surface. */
export interface ModelFilterController {
  /** Whether this composition can persist edits through the ConfigEditor. */
  editable(): boolean
  /** Current normalized hidden slugs. */
  current(): string[]
  /** Persist a new hidden list and wait for the live Config value to update. */
  update(hiddenModels: readonly string[]): Promise<void>
}

/** The subset of the Host ConfigEditor service this plugin uses. */
export interface ConfigEditorLike {
  edit(
    entry: unknown,
    change: (current: Record<string, unknown>, inherited: Record<string, unknown>) => Record<string, unknown>,
  ): Promise<void>
}

export interface ConfigModelFilterOptions {
  /** The Loader entry of this plugin, when this composition has one. */
  entry: () => unknown | undefined
  /** The live Config reference supplied by the plugin schema. */
  hiddenModels: { get(): unknown }
  /** Optional Host service; absent in minimal programmatic compositions. */
  configEditor: () => ConfigEditorLike | undefined
}

/**
 * Trim, drop empty entries, and de-duplicate while preserving order. Model ids
 * are matched exactly after this normalization, not as patterns.
 */
export function normalizeHiddenModels(models: readonly unknown[] | null | undefined): string[] {
  if (!Array.isArray(models)) return []
  const seen = new Set<string>()
  const normalized: string[] = []
  for (const value of models) {
    if (typeof value !== 'string') continue
    const slug = value.trim()
    if (!slug || seen.has(slug)) continue
    seen.add(slug)
    normalized.push(slug)
  }
  return normalized
}

/** Back the settings controls with the plugin's volatile `hiddenModels` field. */
export function createConfigModelFilter(options: ConfigModelFilterOptions): ModelFilterController {
  return {
    editable: () => options.entry() !== undefined && options.configEditor() !== undefined,
    current: () => normalizeHiddenModels(options.hiddenModels.get() as readonly unknown[] | undefined),
    async update(hiddenModels) {
      const entry = options.entry()
      const editor = options.configEditor()
      if (entry === undefined || editor === undefined) {
        throw new Error('Model filtering cannot be saved in this profile because plugin configuration editing is unavailable.')
      }
      const normalized = normalizeHiddenModels(hiddenModels)
      await editor.edit(entry, (current) => ({ ...current, hiddenModels: normalized }))
    },
  }
}
