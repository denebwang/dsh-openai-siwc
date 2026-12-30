/**
 * Provider-owned request retry policy for OpenAI SIWC.
 *
 * DSH's `dsh-llm-retry` plugin executes this policy at durable agent-step
 * boundaries, including mid-stream `response.failed` errors. Unlike DSH's
 * generic default, SIWC's default policy also retries `SIWC_SHARING_LIMIT`
 * and `QUOTA` a bounded number of times so transient subscription-sharing
 * limit spikes can recover automatically without losing provider diagnostics.
 */
import z from '@deepseek-ai/schemastery'
import {
  EMPTY_RESPONSE_CODE,
  QUOTA_EXCEEDED_CODE,
  resolveRetryPolicy,
  type BackoffConfig,
  type ResolvedNormalRetryPolicy,
  type ResolvedRetryPolicy,
  type RetryPolicyConfig,
} from '@deepseek-ai/dsh-llm'
import { SIWC_SHARING_LIMIT_CODE } from './errors.ts'
import type { ConfigEditorLike } from './model-filter.ts'

const MAX_TIMER_DELAY_MS = 2_147_483_647

export const DEFAULT_SIWC_MAX_RETRIES = 5
export const DEFAULT_SIWC_INITIAL_DELAY_MS = 1_000
export const DEFAULT_SIWC_MAX_DELAY_MS = 30_000
export const DEFAULT_SIWC_JITTER_RATIO = 0.1

/**
 * Failure codes retried by default in `normal` mode. Extends DSH's transient
 * set with `SIWC_SHARING_LIMIT` and `QUOTA`.
 */
export const DEFAULT_SIWC_RETRYABLE_CODES: readonly string[] = Object.freeze([
  EMPTY_RESPONSE_CODE,
  'INVALID_TOOL_ARGUMENTS',
  'RATE_LIMIT',
  'SERVER',
  'TIMEOUT',
  'TRANSPORT',
  SIWC_SHARING_LIMIT_CODE,
  QUOTA_EXCEEDED_CODE,
])

/** Selectable failure-code choices published to DSH settings forms. */
const SIWC_RETRY_CODE_CHOICES = [
  EMPTY_RESPONSE_CODE,
  'INVALID_TOOL_ARGUMENTS',
  'MALFORMED_RESPONSE',
  QUOTA_EXCEEDED_CODE,
  'RATE_LIMIT',
  'SERVER',
  'STREAM_CLOSED',
  'TIMEOUT',
  'TRANSPORT',
  SIWC_SHARING_LIMIT_CODE,
] as const

const backoffSchema: z<BackoffConfig> = z.object({
  initialDelayMs: z.number().min(Number.MIN_VALUE).max(MAX_TIMER_DELAY_MS).default(DEFAULT_SIWC_INITIAL_DELAY_MS),
  maxDelayMs: z.number().min(Number.MIN_VALUE).max(MAX_TIMER_DELAY_MS).default(DEFAULT_SIWC_MAX_DELAY_MS),
  jitterRatio: z.number().min(0).max(1).default(DEFAULT_SIWC_JITTER_RATIO),
})

const normalPolicySchema = z.object({
  mode: z.const('normal').required(),
  maxRetries: z.number().step(1).min(0).max(Number.MAX_SAFE_INTEGER).default(DEFAULT_SIWC_MAX_RETRIES),
  retryableCodes: z.array(z.union([...SIWC_RETRY_CODE_CHOICES.map((code) => z.const(code)), z.string().min(1)]))
    .min(1)
    .default([...DEFAULT_SIWC_RETRYABLE_CODES]),
  backoff: backoffSchema,
})

const alwaysPolicySchema = z.object({
  mode: z.const('always').required(),
  backoff: backoffSchema,
})

/** Cordis schema for SIWC's optional `retryPolicy` configuration field. */
export const SiwcRetryPolicySchema: z<RetryPolicyConfig> = z.union([
  normalPolicySchema,
  alwaysPolicySchema,
]) as unknown as z<RetryPolicyConfig>

/** Input accepted by {@link resolveSiwcRetryPolicy}, including readonly snapshots from `Volatile.get()`. */
export type SiwcRetryPolicyInput =
  | {
    readonly mode: 'normal'
    readonly maxRetries?: number
    readonly retryableCodes?: readonly string[]
    readonly backoff?: Readonly<BackoffConfig>
  }
  | {
    readonly mode: 'always'
    readonly backoff?: Readonly<BackoffConfig>
  }

function mergeBackoff(backoff: Readonly<BackoffConfig> | undefined): BackoffConfig {
  return {
    ...backoff,
    initialDelayMs: backoff?.initialDelayMs ?? DEFAULT_SIWC_INITIAL_DELAY_MS,
    maxDelayMs: backoff?.maxDelayMs ?? DEFAULT_SIWC_MAX_DELAY_MS,
    jitterRatio: backoff?.jitterRatio ?? DEFAULT_SIWC_JITTER_RATIO,
  }
}

/**
 * Resolve SIWC's retry policy using DSH's canonical validator, filling omitted
 * fields with SIWC's quota/sharing-limit-aware defaults.
 */
export function resolveSiwcRetryPolicy(
  config: SiwcRetryPolicyInput | null | undefined,
  path = 'openai-siwc: retryPolicy',
): ResolvedRetryPolicy {
  if (config === undefined || config === null) {
    return resolveRetryPolicy({
      mode: 'normal',
      maxRetries: DEFAULT_SIWC_MAX_RETRIES,
      retryableCodes: [...DEFAULT_SIWC_RETRYABLE_CODES],
      backoff: mergeBackoff(undefined),
    }, path)
  }
  if (config.mode === 'normal') {
    return resolveRetryPolicy({
      ...config,
      maxRetries: config.maxRetries ?? DEFAULT_SIWC_MAX_RETRIES,
      retryableCodes: config.retryableCodes === undefined ? [...DEFAULT_SIWC_RETRYABLE_CODES] : [...config.retryableCodes],
      backoff: mergeBackoff(config.backoff),
    }, path)
  }
  if (config.mode === 'always') {
    return resolveRetryPolicy({
      ...config,
      backoff: mergeBackoff(config.backoff),
    }, path)
  }
  return resolveRetryPolicy(config as RetryPolicyConfig, path)
}

/** Structural equality for two resolved retry policies. */
export function retryPolicyEquals(left: ResolvedRetryPolicy, right: ResolvedRetryPolicy): boolean {
  if (
    left.mode !== right.mode
    || left.initialDelayMs !== right.initialDelayMs
    || left.maxDelayMs !== right.maxDelayMs
    || left.jitterRatio !== right.jitterRatio
  ) {
    return false
  }
  if (left.mode === 'always' || right.mode === 'always') return true
  if (left.maxRetries !== right.maxRetries || left.retryableCodes.length !== right.retryableCodes.length) {
    return false
  }
  return left.retryableCodes.every((code, index) => code === right.retryableCodes[index])
}

/** Canonical SIWC default retry policy. */
export function defaultSiwcRetryPolicy(): ResolvedNormalRetryPolicy {
  return resolveSiwcRetryPolicy(undefined) as ResolvedNormalRetryPolicy
}

/** Convert a resolved retry policy into plain JSON suitable for `ConfigEditor`. */
export function serializeRetryPolicy(policy: ResolvedRetryPolicy): RetryPolicyConfig {
  const backoff: BackoffConfig = {
    initialDelayMs: policy.initialDelayMs,
    maxDelayMs: policy.maxDelayMs,
    jitterRatio: policy.jitterRatio,
  }
  if (policy.mode === 'always') {
    return { mode: 'always', backoff }
  }
  return {
    mode: 'normal',
    maxRetries: policy.maxRetries,
    retryableCodes: [...policy.retryableCodes],
    backoff,
  }
}

/** Read and update the saved retry policy for the settings surface. */
export interface RetryPolicyController {
  /** Whether this composition can persist edits through the ConfigEditor. */
  editable(): boolean
  /** Current active resolved retry policy. */
  current(): ResolvedRetryPolicy
  /** Persist a new retry policy (or undefined for defaults) and return the resolved policy. */
  update(policy: SiwcRetryPolicyInput | undefined): Promise<ResolvedRetryPolicy>
}

export interface ConfigRetryPolicyOptions {
  /** The Loader entry of this plugin, when this composition has one. */
  entry: () => unknown | undefined
  /** Current active resolved retry policy. */
  current: () => ResolvedRetryPolicy
  /** Optional Host service; absent in minimal programmatic compositions. */
  configEditor: () => ConfigEditorLike | undefined
  /** Apply the validated policy immediately to the live adapter registration. */
  apply: (policy: ResolvedRetryPolicy) => void
}

/** Back the settings page retry controls with the plugin's volatile `retryPolicy` field. */
export function createConfigRetryPolicy(options: ConfigRetryPolicyOptions): RetryPolicyController {
  return {
    editable: () => options.entry() !== undefined && options.configEditor() !== undefined,
    current: () => options.current(),
    async update(policy) {
      const resolved = resolveSiwcRetryPolicy(policy)
      const entry = options.entry()
      const editor = options.configEditor()
      if (entry === undefined || editor === undefined) {
        throw new Error('Retry policy cannot be saved in this profile because plugin configuration editing is unavailable.')
      }
      const persisted = policy === undefined ? undefined : serializeRetryPolicy(resolved)
      await editor.edit(entry, (current) => {
        if (persisted === undefined) {
          const { retryPolicy: _removed, ...rest } = current
          return rest
        }
        return { ...current, retryPolicy: persisted }
      })
      options.apply(resolved)
      return resolved
    },
  }
}
