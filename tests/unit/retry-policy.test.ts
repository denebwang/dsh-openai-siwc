import { describe, expect, it } from 'vitest'
import { Config } from '../../src/index.ts'
import {
  DEFAULT_SIWC_INITIAL_DELAY_MS,
  DEFAULT_SIWC_JITTER_RATIO,
  DEFAULT_SIWC_MAX_DELAY_MS,
  DEFAULT_SIWC_MAX_RETRIES,
  DEFAULT_SIWC_RETRYABLE_CODES,
  createConfigRetryPolicy,
  resolveSiwcRetryPolicy,
  retryPolicyEquals,
} from '../../src/retry-policy.ts'

describe('SIWC retry policy', () => {
  it('defaults to bounded normal retries including SIWC_SHARING_LIMIT and QUOTA', () => {
    for (const input of [undefined, null]) {
      const policy = resolveSiwcRetryPolicy(input)
      expect(policy).toEqual({
        mode: 'normal',
        maxRetries: DEFAULT_SIWC_MAX_RETRIES,
        retryableCodes: DEFAULT_SIWC_RETRYABLE_CODES,
        initialDelayMs: DEFAULT_SIWC_INITIAL_DELAY_MS,
        maxDelayMs: DEFAULT_SIWC_MAX_DELAY_MS,
        jitterRatio: DEFAULT_SIWC_JITTER_RATIO,
      })
      expect(policy.mode === 'normal' && policy.retryableCodes).toContain('SIWC_SHARING_LIMIT')
      expect(policy.mode === 'normal' && policy.retryableCodes).toContain('QUOTA')
      expect(policy.mode === 'normal' && policy.retryableCodes).not.toContain('SIWC_INVALID_PROMPT')
      expect(policy.mode === 'normal' && policy.retryableCodes).not.toContain('SIWC_NOT_ELIGIBLE')
      expect(policy.mode === 'normal' && policy.retryableCodes).not.toContain('AUTH')
    }
  })

  it('fills omitted normal-mode fields with SIWC defaults while honoring overrides', () => {
    const partial = resolveSiwcRetryPolicy({ mode: 'normal', maxRetries: 3 })
    expect(partial).toEqual({
      mode: 'normal',
      maxRetries: 3,
      retryableCodes: DEFAULT_SIWC_RETRYABLE_CODES,
      initialDelayMs: DEFAULT_SIWC_INITIAL_DELAY_MS,
      maxDelayMs: DEFAULT_SIWC_MAX_DELAY_MS,
      jitterRatio: DEFAULT_SIWC_JITTER_RATIO,
    })

    const optedOut = resolveSiwcRetryPolicy({
      mode: 'normal',
      maxRetries: 2,
      retryableCodes: ['SERVER', 'RATE_LIMIT'],
      backoff: { initialDelayMs: 500 },
    })
    expect(optedOut).toEqual({
      mode: 'normal',
      maxRetries: 2,
      retryableCodes: ['SERVER', 'RATE_LIMIT'],
      initialDelayMs: 500,
      maxDelayMs: DEFAULT_SIWC_MAX_DELAY_MS,
      jitterRatio: DEFAULT_SIWC_JITTER_RATIO,
    })

    const disabled = resolveSiwcRetryPolicy({ mode: 'normal', maxRetries: 0 })
    expect(disabled).toMatchObject({ mode: 'normal', maxRetries: 0 })
  })

  it('supports always mode with SIWC default backoff and custom backoff', () => {
    expect(resolveSiwcRetryPolicy({ mode: 'always' })).toEqual({
      mode: 'always',
      initialDelayMs: DEFAULT_SIWC_INITIAL_DELAY_MS,
      maxDelayMs: DEFAULT_SIWC_MAX_DELAY_MS,
      jitterRatio: DEFAULT_SIWC_JITTER_RATIO,
    })
    expect(resolveSiwcRetryPolicy({
      mode: 'always',
      backoff: { initialDelayMs: 2_000, maxDelayMs: 60_000, jitterRatio: 0.25 },
    })).toEqual({
      mode: 'always',
      initialDelayMs: 2_000,
      maxDelayMs: 60_000,
      jitterRatio: 0.25,
    })
  })

  it('rejects invalid retryPolicy configurations', () => {
    expect(() => resolveSiwcRetryPolicy({ mode: 'normal', maxRetries: -1 })).toThrow(/maxRetries/)
    expect(() => resolveSiwcRetryPolicy({ mode: 'normal', retryableCodes: [] })).toThrow(/retryableCodes/)
    expect(() => resolveSiwcRetryPolicy({ mode: 'normal', retryableCodes: ['QUOTA', 'QUOTA'] })).toThrow(/duplicates/)
    expect(() => resolveSiwcRetryPolicy({ mode: 'normal', backoff: { initialDelayMs: 40_000 } })).toThrow(/initialDelayMs/)
    expect(() => resolveSiwcRetryPolicy({ mode: 'normal', backoff: { extra: 1 } as never })).toThrow(/unknown key/)
  })

  it('normalizes retryPolicy through the plugin Config schema', () => {
    expect(Config({}).retryPolicy.get()).toBeUndefined()
    const parsed = Config({ retryPolicy: { mode: 'normal', maxRetries: 3 } })
    expect(resolveSiwcRetryPolicy(parsed.retryPolicy.get())).toMatchObject({
      mode: 'normal',
      maxRetries: 3,
      retryableCodes: expect.arrayContaining(['SIWC_SHARING_LIMIT', 'QUOTA']),
      initialDelayMs: DEFAULT_SIWC_INITIAL_DELAY_MS,
      maxDelayMs: DEFAULT_SIWC_MAX_DELAY_MS,
    })
    const alwaysParsed = Config({ retryPolicy: { mode: 'always' } })
    expect(resolveSiwcRetryPolicy(alwaysParsed.retryPolicy.get())).toMatchObject({ mode: 'always' })
  })

  it('compares resolved policies structurally', () => {
    const base = resolveSiwcRetryPolicy(undefined)
    expect(retryPolicyEquals(base, resolveSiwcRetryPolicy({ mode: 'normal' }))).toBe(true)
    expect(retryPolicyEquals(base, resolveSiwcRetryPolicy({ mode: 'normal', maxRetries: 3 }))).toBe(false)
    expect(retryPolicyEquals(base, resolveSiwcRetryPolicy({ mode: 'normal', retryableCodes: ['SERVER'] }))).toBe(false)
    expect(retryPolicyEquals(base, resolveSiwcRetryPolicy({ mode: 'always' }))).toBe(false)
    expect(retryPolicyEquals(resolveSiwcRetryPolicy({ mode: 'always' }), resolveSiwcRetryPolicy({ mode: 'always' }))).toBe(true)
  })

  it('persists and applies retry policy updates through ConfigEditor', async () => {
    let stored: Record<string, unknown> = { errorLogging: true }
    let active = resolveSiwcRetryPolicy(undefined)
    const entry = { id: 'openai-siwc' }
    const controller = createConfigRetryPolicy({
      entry: () => entry,
      current: () => active,
      configEditor: () => ({
        async edit(_entry, change) {
          stored = change(stored, {})
        },
      }),
      apply: (next) => {
        active = next
      },
    })

    expect(controller.editable()).toBe(true)
    const saved = await controller.update({ mode: 'normal', maxRetries: 3 })
    expect(saved).toMatchObject({ mode: 'normal', maxRetries: 3 })
    expect(active).toEqual(saved)
    expect(stored).toMatchObject({
      errorLogging: true,
      retryPolicy: {
        mode: 'normal',
        maxRetries: 3,
        retryableCodes: expect.arrayContaining(['SIWC_SHARING_LIMIT', 'QUOTA']),
        backoff: { initialDelayMs: 1_000, maxDelayMs: 30_000, jitterRatio: 0.1 },
      },
    })

    const reset = await controller.update(undefined)
    expect(reset).toMatchObject({ mode: 'normal', maxRetries: DEFAULT_SIWC_MAX_RETRIES })
    expect(stored).not.toHaveProperty('retryPolicy')
  })
})
