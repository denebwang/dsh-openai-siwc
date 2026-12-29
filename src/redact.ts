/**
 * Last-line scrubbing for any text that may reach a log, an error message, or
 * a diagnostic. Callers still never pass tokens on purpose; this catches what
 * a provider or transport echoes back.
 */

const JWT = /\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\b/g
const BEARER = /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi
const API_KEY = /\b(?:sk-|at_|rt_)[A-Za-z0-9_-]{8,}/g
const SECRET_VALUE = /\b(api[_-]?key|client[_-]?secret|authorization|cookie|access[_-]?token|refresh[_-]?token|id[_-]?token(?:_hint)?|code_verifier|password)\s*[:=]\s*([^\s,;&"']+)/gi
const INLINE_DATA = /data:[^\s,"']*;base64,[\w+/=-]+/gi
const SECRET_PARAM =
  /\b(access_token|refresh_token|id_token|id_token_hint|code|code_verifier|token|state|nonce)=([^&\s"']+)/gi
const SECRET_FIELD =
  /("(?:access[_-]?token|refresh[_-]?token|id[_-]?token(?:_hint)?|code_verifier|authorization|client[_-]?secret|api[_-]?key|password|cookie|encrypted_content|image_url|input|prompt|instructions)"\s*:\s*")([^"]*)(")/gi

const MAX_LENGTH = 500

/**
 * Remove token-shaped values and secret query/JSON fields, then bound length.
 * @param text - untrusted text such as a provider error body.
 * @returns text safe to show in diagnostics.
 */
export function redact(text: string, limit = MAX_LENGTH): string {
  const scrubbed = text
    .replace(JWT, '[redacted-jwt]')
    .replace(BEARER, '$1 [redacted]')
    .replace(SECRET_PARAM, '$1=[redacted]')
    .replace(SECRET_FIELD, '$1[redacted]$3')
    .replace(SECRET_VALUE, '$1=[redacted]')
    .replace(API_KEY, '[redacted]')
    .replace(INLINE_DATA, '[redacted-data]')
  return scrubbed.length > limit ? `${scrubbed.slice(0, limit)}…` : scrubbed
}
