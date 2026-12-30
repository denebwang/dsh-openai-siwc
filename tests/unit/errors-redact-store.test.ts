import { describe, expect, it } from 'vitest'
import { providerError, retryAfterMs } from '../../src/errors.ts'
import { redact } from '../../src/redact.ts'
import { needsRefresh, REFRESH_SKEW_MS, SiwcSession } from '../../src/session.ts'
import { OFFICIAL_ENDPOINTS } from '../../src/protocol.ts'
import { isPositiveFinite, parseRegistry, parseSession, toRecord, type SessionTokens } from '../../src/store.ts'
import { formatStatus } from '../../src/commands.ts'

describe('providerError mapping (errors-and-recovery)', () => {
  it.each([
    ['subscription_sharing_user_not_eligible', 403, 'SIWC_NOT_ELIGIBLE'],
    ['subscription_sharing_usage_limit_exceeded', 429, 'SIWC_SHARING_LIMIT'],
    ['invalid_prompt', 400, 'SIWC_INVALID_PROMPT'],
    ['subscription_sharing_usage_unavailable', 503, 'SERVER'],
    ['subscription_sharing_unsupported_capability', 400, 'SIWC_UNSUPPORTED_CAPABILITY'],
    ['subscription_sharing_route_not_supported', 403, 'SIWC_ROUTE_NOT_SUPPORTED'],
    ['subscription_sharing_invalid_user', 401, 'AUTH'],
    ['chatpass_v2_scope_not_authorized', 403, 'SIWC_SCOPE_NOT_AUTHORIZED'],
    ['chatpass_v2_invalid_authorization_context', 403, 'SIWC_SCOPE_NOT_AUTHORIZED'],
    ['subscription_sharing_user_unavailable', 503, 'SERVER'],
  ])('%s → %s', (errorCode, status, code) => {
    expect(providerError({ errorCode, status }).code).toBe(code)
  })

  it.each([
    [401, 'AUTH'],
    [403, 'SIWC_FORBIDDEN'],
    [429, 'RATE_LIMIT'],
    [500, 'SERVER'],
    [503, 'SERVER'],
    [400, 'SIWC_REQUEST_REJECTED'],
  ])('falls back to HTTP %i → %s', (status, code) => {
    expect(providerError({ status }).code).toBe(code)
  })

  it('keeps specific non-retryable prompt and sharing codes ahead of generic status and wording', () => {
    const e = providerError({ errorCode: 'invalid_prompt', errorType: 'invalid_request_error', detail: 'Invalid prompt: your prompt was flagged as potentially violating our usage policy.' })
    expect(e.code).toBe('SIWC_INVALID_PROMPT')
    expect(e.message).toContain('OpenAI rejected this prompt')
    expect(e.message).not.toContain('without a recognized code')
    expect(providerError({ errorType: 'subscription_sharing_usage_limit_exceeded', status: 429 }).code).toBe('SIWC_SHARING_LIMIT')
    expect(providerError({ errorCode: 'invalid_prompt', detail: 'context length exceeded' }).code).toBe('SIWC_INVALID_PROMPT')
    expect(providerError({ errorCode: 'toString', status: 429 }).code).toBe('RATE_LIMIT')
  })

  it('recognizes context overflow', () => {
    expect(providerError({ status: 400, errorCode: 'context_length_exceeded' }).code).toBe('CONTEXT_WINDOW_EXCEEDED')
  })

  it('recognizes generic quota exhaustion across HTTP and stream failures while keeping sharing limit distinct', () => {
    const httpQuota = providerError({ status: 429, errorCode: 'insufficient_quota', detail: 'You exceeded your current quota.' })
    expect(httpQuota.code).toBe('QUOTA')
    expect(httpQuota.message).toContain('chatgpt.com/settings/usage')

    const streamQuota = providerError({ errorType: 'insufficient_quota', detail: 'Usage limit reached for this plan.' })
    expect(streamQuota.code).toBe('QUOTA')

    const sharing = providerError({
      errorCode: 'subscription_sharing_usage_limit_exceeded',
      detail: 'The ChatGPT user has reached their Subscription Sharing usage limit.',
    })
    expect(sharing.code).toBe('SIWC_SHARING_LIMIT')
  })

  it('maps generic provider error codes and types to retryable codes without an HTTP status', () => {
    expect(providerError({ errorType: 'server_error' })).toMatchObject({
      code: 'SERVER',
      message: expect.stringContaining('type=server_error'),
    })
    expect(providerError({ errorType: 'service_unavailable_error' }).code).toBe('SERVER')
    expect(providerError({ errorType: 'rate_limit_exceeded' }).code).toBe('RATE_LIMIT')
    expect(providerError({ errorCode: 'rate_limit_exceeded' }).code).toBe('RATE_LIMIT')
    expect(providerError({ errorCode: 'server_error' }).message).toContain('code=server_error')
  })

  it('keeps error type alongside a distinct code and classifies by either', () => {
    const e = providerError({ errorCode: 'upstream_rejected', errorType: 'server_error', requestId: 'req_2' })
    expect(e).toMatchObject({ code: 'SERVER', failure: { requestId: 'req_2' } })
    expect(e.message).toContain('code=upstream_rejected, type=server_error')
  })

  it('uses an unclassified non-retryable code when no recognized facts are available', () => {
    const e = providerError({ requestId: 'req_3' })
    expect(e).toMatchObject({ code: 'SIWC_UNCLASSIFIED_ERROR', failure: { requestId: 'req_3' } })
    expect(e.message).toContain('request id req_3')
    expect(e.message).not.toContain('The request was rejected')
  })

  it('keeps status and request id, and scrubs secrets from detail', () => {
    const e = providerError({ status: 401, detail: 'bad token Bearer abcdefghijklmnop', requestId: 'req_9' })
    expect(e.failure).toMatchObject({ status: 401, requestId: 'req_9' })
    expect(e.message).toContain('request id req_9')
    expect(e.message).not.toContain('abcdefghijklmnop')
  })

  it('parses retry-after seconds', () => {
    expect(retryAfterMs('3')).toBe(3000)
    expect(retryAfterMs(null)).toBeUndefined()
    expect(retryAfterMs('0')).toBeUndefined()
  })
})

describe('redact', () => {
  const jwt = 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJ4In0.c2lnbmF0dXJlLXZhbHVl'
  it.each([
    [`id_token=${jwt}`, jwt],
    ['Authorization: Bearer at_0123456789abcdef', 'at_0123456789abcdef'],
    ['https://x/cb?code=SECRETCODE&state=SECRETSTATE', 'SECRETCODE'],
    ['https://x/cb?code=SECRETCODE&state=SECRETSTATE', 'SECRETSTATE'],
    ['{"refresh_token":"rt_secret_value"}', 'rt_secret_value'],
    ['{"accessToken":"at_secret_value"}', 'at_secret_value'],
  ])('removes secrets from %s', (input, secret) => {
    expect(redact(input)).not.toContain(secret)
  })

  it('bounds length', () => {
    expect(redact('x'.repeat(2000)).length).toBeLessThanOrEqual(501)
  })
})

describe('credential records', () => {
  const session: SessionTokens = {
    version: 1, clientId: 'oaiapp_1', subject: 's', idToken: 'i', accessToken: 'a', expiresAt: 1, scopes: ['openid'], savedAt: 'now',
    email: undefined, refreshToken: undefined, earliestRefreshAt: undefined,
  }

  it('drops undefined optional fields so the JSON-only store accepts the record', () => {
    const record = toRecord(session)
    expect(record.kind === 'grant' && Object.values(record.payload as object).includes(undefined)).toBe(false)
    expect(parseSession(record)).toEqual(session)
  })

  it('treats malformed or foreign payloads as absent', () => {
    expect(parseSession({ kind: 'api-key', key: 'k' })).toBeUndefined()
    expect(parseSession({ kind: 'grant', payload: { version: 2 } })).toBeUndefined()
    expect(parseSession({ kind: 'grant', payload: { ...session, accessToken: 5 } })).toBeUndefined()
    expect(parseRegistry({ kind: 'grant', payload: { version: 1, hostId: 'h', registrations: [{ clientId: 'c' }, 'x'] } }))
      .toEqual({ version: 1, hostId: 'h', registrations: [] })
  })

  const grant = (payload: object) => ({ kind: 'grant' as const, payload })

  it('accepts normal time values', () => {
    const valid = { ...session, expiresAt: 1_790_000_000_000, earliestRefreshAt: 1_789_999_640_000 }
    expect(parseSession(grant(valid))).toEqual(valid)
    // earliestRefreshAt is only required to be finite.
    expect(parseSession(grant({ ...valid, earliestRefreshAt: 0 }))!.earliestRefreshAt).toBe(0)
    expect(parseSession(grant({ ...valid, earliestRefreshAt: undefined }))!.earliestRefreshAt).toBeUndefined()
  })

  it.each([NaN, Infinity, -Infinity, -1, 0, '1790000000000', null])('rejects a session whose expiresAt is %s', (expiresAt) => {
    expect(parseSession(grant({ ...session, expiresAt }))).toBeUndefined()
  })

  it.each([NaN, Infinity, -Infinity, '1790000000000', null])('rejects a session whose earliestRefreshAt is %s', (earliestRefreshAt) => {
    expect(parseSession(grant({ ...session, expiresAt: 1_790_000_000_000, earliestRefreshAt }))).toBeUndefined()
  })

  it('treats a stored session with an invalid expiry as signed out instead of using its token', async () => {
    const store = { readRecord: async () => grant({ ...session, expiresAt: NaN }) }
    const logger = { warn() {}, info() {}, debug() {} }
    const s = new SiwcSession(() => store as never, OFFICIAL_ENDPOINTS, logger as never)
    expect(await s.current()).toBeUndefined()
    await expect(s.accessToken()).rejects.toMatchObject({ code: 'MISSING_CREDENTIAL' })
  })
})

describe('isPositiveFinite', () => {
  it.each([1, 3600, 0.5])('accepts %s', (v) => expect(isPositiveFinite(v)).toBe(true))
  it.each([NaN, Infinity, -Infinity, 0, -0, -1, '3600', null, undefined])('rejects %s', (v) => expect(isPositiveFinite(v)).toBe(false))
})

describe('needsRefresh', () => {
  const now = 1_000_000_000
  const s = (expiresAt: number, earliestRefreshAt?: number) => ({ expiresAt, earliestRefreshAt }) as SessionTokens

  it('refreshes within the skew window and after expiry', () => {
    expect(needsRefresh(s(now + REFRESH_SKEW_MS + 1), now)).toBe(false)
    expect(needsRefresh(s(now + REFRESH_SKEW_MS - 1), now)).toBe(true)
    expect(needsRefresh(s(now - 1), now)).toBe(true)
  })

  it('defers an early refresh until earliest_refresh_at but never past expiry', () => {
    expect(needsRefresh(s(now + 10, now + 5), now)).toBe(false)
    expect(needsRefresh(s(now - 1, now + 5), now)).toBe(true)
  })
})

describe('status formatting', () => {
  it('shortens the client id and shows plan usage state', () => {
    const text = formatStatus({ signedIn: true, email: 'a@b.c', clientId: 'oaiapp_ABCDEFGHIJKLMNOP', scopes: ['openid'], planUsage: false, expiresInSeconds: 10, hasRefreshToken: true })
    expect(text).not.toContain('oaiapp_ABCDEFGHIJKLMNOP')
    expect(text).toContain('disabled (chatgpt.tokens.use.direct not granted)')
  })
})
