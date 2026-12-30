/**
 * Mapping from SIWC/Responses failures to DSH `LlmError` codes, following the
 * official errors-and-recovery page. Retryability is decided by the provider's
 * `retryPolicy` (which defaults to DSH's transient set plus `SIWC_SHARING_LIMIT`
 * and `QUOTA`): recoverable or quota-throttled conditions map into it, while
 * permanent request/account failures map outside it. Messages carry codes/types,
 * status, request id and official guidance — never a response body verbatim.
 */
import {
  CONTEXT_WINDOW_EXCEEDED_CODE,
  LlmError,
  QUOTA_EXCEEDED_CODE,
  isContextWindowExceededError,
  isQuotaExceededError,
} from '@deepseek-ai/dsh-llm'
import type { ProviderRequestId } from '@deepseek-ai/dsh-llm'
import { USAGE_SETTINGS_URL } from './protocol.ts'
import { redact } from './redact.ts'

export const SIGN_IN_HINT = 'Sign in again with "/siwc login" (Continue with ChatGPT).'
export const SIWC_SHARING_LIMIT_CODE = 'SIWC_SHARING_LIMIT'

interface Mapping {
  code: string
  advice: string
}

/** Structured Responses `error.code` values documented for ChatGPT plan usage. */
const STRUCTURED: Record<string, Mapping> = {
  invalid_prompt: {
    code: 'SIWC_INVALID_PROMPT',
    advice: 'OpenAI rejected this prompt. Review the request and its conversation context before sending a revised prompt.',
  },
  subscription_sharing_user_not_eligible: {
    code: 'SIWC_NOT_ELIGIBLE',
    advice: 'ChatGPT plan usage is not available for this user, workspace, or policy.',
  },
  subscription_sharing_usage_limit_exceeded: {
    // The generic QUOTA UI hides provider detail and implies account exhaustion.
    // Keep a distinct code while allowing bounded retries via the provider retry policy.
    code: SIWC_SHARING_LIMIT_CODE,
    advice: `OpenAI reported a ChatGPT subscription sharing limit, not necessarily an empty plan. Check usage windows and app limits at ${USAGE_SETTINGS_URL}.`,
  },
  subscription_sharing_usage_unavailable: {
    code: 'SERVER',
    advice: 'Usage could not be checked right now; retry later.',
  },
  subscription_sharing_unsupported_capability: {
    code: 'SIWC_UNSUPPORTED_CAPABILITY',
    advice: 'The request used an input, tool, model, or option that ChatGPT plan usage does not support.',
  },
  subscription_sharing_route_not_supported: {
    code: 'SIWC_ROUTE_NOT_SUPPORTED',
    advice: 'This endpoint or method is not supported for ChatGPT plan usage.',
  },
  subscription_sharing_invalid_user: {
    code: 'AUTH',
    advice: 'The ChatGPT subscriber context could not be validated.',
  },
  chatpass_v2_scope_not_authorized: {
    code: 'SIWC_SCOPE_NOT_AUTHORIZED',
    advice: 'The granted permissions do not authorize this operation.',
  },
  chatpass_v2_invalid_authorization_context: {
    code: 'SIWC_SCOPE_NOT_AUTHORIZED',
    advice: 'The granted permissions do not authorize this operation.',
  },
  subscription_sharing_user_unavailable: {
    code: 'SERVER',
    advice: 'ChatGPT account information is temporarily unavailable; retry later.',
  },
}

/**
 * Generic Responses/provider error classes that are transient even when the
 * stream supplies no HTTP status. Responses can nest these under `error.type`
 * with a null `error.code`; they are also accepted as a flat `error.code`.
 */
const GENERIC_PROVIDER_ERRORS: Record<string, Mapping> = {
  server_error: { code: 'SERVER', advice: 'OpenAI reported a server error; retry later.' },
  service_unavailable_error: { code: 'SERVER', advice: 'OpenAI is temporarily unavailable; retry later.' },
  rate_limit_exceeded: { code: 'RATE_LIMIT', advice: 'Too many requests; retry later.' },
}

export interface ProviderErrorFacts {
  status?: number
  /** `error.code` from a structured body or a stream error event. */
  errorCode?: string
  /** `error.type`; retains the provider's error class when `code` is null or absent. */
  errorType?: string
  /** `error.param`, when present. */
  param?: string
  /** `error.message` or admission `detail` — diagnostic text only. */
  detail?: string
  requestId?: string
  retryAfterMs?: number
  event?: 'error' | 'response.failed' | 'response.incomplete'
  /** Only the upstream error, never a response or request envelope. */
  original?: unknown
}

// Never attach a raw payload to the serializable DSH failure. The adapter
// projects these fields into its restricted local log before rethrowing.
const providerDetails = new WeakMap<LlmError, ProviderErrorFacts>()
export function providerFacts(error: LlmError): ProviderErrorFacts | undefined {
  return providerDetails.get(error)
}

function byStatus(status: number | undefined): Mapping {
  switch (true) {
    case status === 401:
      return { code: 'AUTH', advice: 'The access token or ChatGPT plan permission was not accepted.' }
    case status === 403:
      return { code: 'SIWC_FORBIDDEN', advice: 'A policy or permission check (for example serving region) blocked this request.' }
    case status === 404:
      return { code: 'SIWC_NOT_FOUND', advice: 'The requested model or route was not found for this account.' }
    case status === 429:
      return { code: 'RATE_LIMIT', advice: 'Too many requests; retry later.' }
    case status !== undefined && status >= 500:
      return { code: 'SERVER', advice: 'OpenAI returned a server error; retry later.' }
    default:
      return status === undefined
        ? { code: 'SIWC_UNCLASSIFIED_ERROR', advice: 'OpenAI reported an error without a recognized code or HTTP status.' }
        : { code: 'SIWC_REQUEST_REJECTED', advice: 'The request was rejected.' }
  }
}

/** Build the terminal error for one failed Responses request or stream. */
export function providerError(f: ProviderErrorFacts): LlmError {
  const detail = f.detail ? redact(f.detail) : ''
  const mappingFor = (code: string | undefined): Mapping | undefined =>
    code === undefined ? undefined
      : Object.hasOwn(STRUCTURED, code) ? STRUCTURED[code]
        : Object.hasOwn(GENERIC_PROVIDER_ERRORS, code) ? GENERIC_PROVIDER_ERRORS[code] : undefined
  const known = mappingFor(f.errorCode) ?? mappingFor(f.errorType)
  let mapping = known ?? byStatus(f.status)
  const detailText = `${f.errorCode ?? ''} ${f.errorType ?? ''} ${detail}`
  if (!known && isContextWindowExceededError(detailText)) {
    mapping = { code: CONTEXT_WINDOW_EXCEEDED_CODE, advice: 'The conversation exceeds the model context window.' }
  } else if (!known && isQuotaExceededError(detailText)) {
    mapping = {
      code: QUOTA_EXCEEDED_CODE,
      advice: `OpenAI reported a usage or quota limit. Check usage windows and plan limits at ${USAGE_SETTINGS_URL}.`,
    }
  }
  const errorType = f.errorType && f.errorType !== f.errorCode ? f.errorType : undefined
  const facts = [
    f.errorCode && `code=${redact(f.errorCode)}`,
    errorType && `type=${redact(errorType)}`,
    f.param && `param=${redact(f.param)}`,
    f.status && `HTTP ${f.status}`,
    f.requestId && `request id ${redact(f.requestId)}`,
  ].filter(Boolean).join(', ')
  const message = `ChatGPT plan request failed${facts ? ` (${facts})` : ''}: ${mapping.advice}${detail ? ` Detail: ${detail}` : ''}`
  const error = LlmError.fromFailure({
    message,
    code: mapping.code,
    status: f.status,
    requestId: f.requestId ? (redact(f.requestId) as ProviderRequestId) : undefined,
    providerRetryAfterMs: f.retryAfterMs && f.retryAfterMs > 0 ? f.retryAfterMs : undefined,
  })
  providerDetails.set(error, f)
  return error
}

/**
 * OpenAI's request id for diagnostics. Observed on api.openai.com as
 * `x-oai-request-id`; the auth docs name `openai-request-id` / `x-request-id`.
 */
export function requestIdOf(headers: Headers): string | undefined {
  const id = headers.get('x-oai-request-id') ?? headers.get('openai-request-id') ?? headers.get('x-request-id')
  return id ? redact(id, 256) : undefined
}

/** Parse `retry-after` seconds or HTTP date into milliseconds. */
export function retryAfterMs(header: string | null): number | undefined {
  if (!header) return
  const seconds = Number(header)
  if (Number.isFinite(seconds)) return seconds > 0 ? seconds * 1000 : undefined
  const at = Date.parse(header)
  return Number.isFinite(at) && at > Date.now() ? at - Date.now() : undefined
}
