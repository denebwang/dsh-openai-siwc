/**
 * dsh-openai-siwc: a DeepSeek Harness LLM provider that uses OpenAI's
 * Sign in with ChatGPT "ChatGPT plan usage" flow for open-source clients.
 * Community plugin; not affiliated with or endorsed by OpenAI or DeepSeek.
 *
 * @module dsh-openai-siwc
 */
import type { Context, Volatile } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import type {} from '@deepseek-ai/dsh-attachment'
import type {} from '@deepseek-ai/dsh-authorization'
import type {} from '@deepseek-ai/dsh-commands'
import type {} from '@deepseek-ai/dsh-credentials'
import type { RetryPolicyConfig } from '@deepseek-ai/dsh-llm'
import { PROVIDER, SiwcAdapter, type AdapterConfig } from './adapter.ts'
import { openSystemBrowser, type OpenBrowser } from './browser.ts'
import { createSiwcCommand } from './commands.ts'
import { createSignInFlow } from './flow.ts'
import { createConfigModelFilter, type ConfigEditorLike, type ModelFilterController } from './model-filter.ts'
import { OFFICIAL_ENDPOINTS, type SiwcEndpoints } from './protocol.ts'
import { redact } from './redact.ts'
import { SiwcUiRemote } from './remote.ts'
import {
  SiwcRetryPolicySchema,
  createConfigRetryPolicy,
  resolveSiwcRetryPolicy,
  retryPolicyEquals,
  type RetryPolicyController,
} from './retry-policy.ts'
import { SiwcSession } from './session.ts'
import { PLUGIN_NAME, SESSION_KEY } from './store.ts'

export const name = PLUGIN_NAME
export const inject = ['llm', 'credentials', 'authorization']

export interface Config extends Omit<AdapterConfig, 'hiddenModels' | 'retryPolicy'> {
  /** Exact model slugs hidden from DSH's advertised catalog; edits apply to the live list. */
  hiddenModels: Volatile<string[]>
  /** Provider-owned model-request retry policy; defaults include bounded retries for sharing-limit and quota failures. */
  retryPolicy: Volatile<RetryPolicyConfig | undefined>
}

/** Raw input accepted by the Config schema. */
export interface ConfigInput {
  defaultContextWindow?: number | null
  models?: Record<string, { contextWindow?: number }> | null
  hiddenModels?: string[] | null
  retryPolicy?: RetryPolicyConfig | null
  errorLogging?: boolean | null
  streamIdleTimeoutMs?: number | null
  maxRequestImageBytes?: number | null
}

/**
 * Public callable shape of the Config schema. The runtime value is the full
 * schemastery schema; this annotation keeps the emitted declaration free of
 * internal schemastery helper types while exposing the raw-input/output types.
 */
export interface ConfigSchema {
  (input?: ConfigInput | null): Config
}

export const Config: ConfigSchema = z.object({
  defaultContextWindow: z.number().step(1).min(1).default(128_000)
    .description('Context window for a model whose catalog entry discloses none.'),
  models: z.dict(z.object({
    contextWindow: z.number().step(1).min(1),
  })).default({}).description('Per-model overrides keyed by model slug.'),
  hiddenModels: z.array(z.string()).default([])
    .description('Exact model slugs hidden from the DSH model picker. Changes apply without restarting the plugin.')
    .volatile(),
  retryPolicy: SiwcRetryPolicySchema
    .description('Model-request retry policy. Defaults retry transient failures, SIWC_SHARING_LIMIT, and QUOTA up to 5 times with backoff.')
    .volatile(),
  errorLogging: z.boolean().default(true)
    .description('Write redacted OpenAI request failures to state/openai-siwc/errors.jsonl in the DSH home.'),
  streamIdleTimeoutMs: z.number().min(1).max(2_147_483_647).default(300_000)
    .description('Longest silence tolerated on an open response stream.'),
  maxRequestImageBytes: z.number().step(1).min(1).default(20 * 1024 * 1024)
    .description('Base64 image bytes one request may carry before older images are offloaded.'),
}) as unknown as ConfigSchema

/**
 * Mount the plugin against a specific endpoint set. Production uses
 * {@link apply}; tests point this at a local mock server.
 */
export function applyWith(
  ctx: Context,
  config: Config,
  endpoints: SiwcEndpoints,
  callbackTimeoutMs?: number,
  openBrowser: OpenBrowser = openSystemBrowser,
  modelFilterController?: ModelFilterController,
  retryPolicyController?: RetryPolicyController,
) {
  const logger = ctx.logger(PLUGIN_NAME)
  const credentials = () => ctx.credentials
  const session = new SiwcSession(credentials, endpoints, logger)
  const { hiddenModels: liveHiddenModels, retryPolicy: liveRetryPolicy, ...adapterOptions } = config
  const entry = () => (ctx.fiber as unknown as { entry?: unknown }).entry
  const configEditor = () => ctx.get('configEditor') as ConfigEditorLike | undefined
  const filterController = modelFilterController ?? createConfigModelFilter({
    entry,
    hiddenModels: liveHiddenModels,
    configEditor,
  })
  let activeRetryPolicy = resolveSiwcRetryPolicy(liveRetryPolicy.get())
  const adapter = new SiwcAdapter(session, endpoints, {
    ...adapterOptions,
    hiddenModels: () => filterController.current(),
    retryPolicy: () => activeRetryPolicy,
  }, logger, () => ctx.get('attachments'))
  const notifyModelsUpdated = () => ctx.emit('llm/models-updated', PROVIDER)

  const registration = ctx.llm.registerAdapter([PROVIDER], adapter)
  const applyRetryPolicy = (nextPolicy: typeof activeRetryPolicy) => {
    if (retryPolicyEquals(nextPolicy, activeRetryPolicy)) return
    const previous = activeRetryPolicy
    activeRetryPolicy = nextPolicy
    try {
      if (typeof registration?.replace === 'function') registration.replace([PROVIDER])
    } catch (error) {
      activeRetryPolicy = previous
      throw error
    }
  }
  const retryController = retryPolicyController ?? createConfigRetryPolicy({
    entry,
    current: () => activeRetryPolicy,
    configEditor,
    apply: applyRetryPolicy,
  })
  ctx.authorization.registerFlow(createSignInFlow({ credentials, endpoints, logger, callbackTimeoutMs }))
  const loaderEvents = ctx as unknown as { on(event: 'loader/volatile-update', listener: () => void): void }
  loaderEvents.on('loader/volatile-update', () => {
    notifyModelsUpdated()
    let nextPolicy: typeof activeRetryPolicy
    try {
      nextPolicy = resolveSiwcRetryPolicy(liveRetryPolicy.get())
    } catch (error) {
      logger.warn('invalid retryPolicy update ignored: %s', redact(error instanceof Error ? error.message : String(error)))
      return
    }
    try {
      applyRetryPolicy(nextPolicy)
    } catch (error) {
      logger.warn('failed to apply retryPolicy update: %s', redact(error instanceof Error ? error.message : String(error)))
    }
  })
  ctx.on('credentials/record-updated', (key) => {
    if (key === SESSION_KEY) {
      adapter.invalidateCatalog()
      adapter.requestLog.clearSummary()
    }
  })
  ctx.inject(['commands'], (ctx) => {
    ctx.commands.register(createSiwcCommand(session, adapter, {
      authorization: () => ctx.authorization,
      openBrowser,
      authorizeUrl: endpoints.authorize,
    }))
  })
  ctx.plugin(SiwcUiRemote, {
    session,
    adapter,
    authorization: () => ctx.authorization,
    openBrowser,
    authorizeUrl: endpoints.authorize,
    modelFilter: filterController,
    retryPolicy: retryController,
    onModelsUpdated: notifyModelsUpdated,
  })
  return { session, adapter }
}

export function apply(ctx: Context, config: Config) {
  applyWith(ctx, config, OFFICIAL_ENDPOINTS)
}
