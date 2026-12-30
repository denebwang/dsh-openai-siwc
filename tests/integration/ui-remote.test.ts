/**
 * The settings page's Host operations: same sign-in flow and credential store
 * as the command, but a JSON-only surface that never returns tokens.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import TypertGatewayService from '@deepseek-ai/dsh-api-gateway'
import RemoteAccessService from '@deepseek-ai/dsh-api-remote-access'
import TypertRegistry from '@deepseek-ai/dsh-typert-registry'
import type { PeerScope } from '@deepseek-ai/dsh-typert-protocol'
import { SESSION_KEY, parseSession } from '../../src/store.ts'
import { resolveSiwcRetryPolicy, type RetryPolicyController } from '../../src/retry-policy.ts'
import { EMAIL, MockOpenAI } from '../helpers/mock-openai.ts'
import { mountHarness, type Harness } from '../helpers/harness.ts'
import { SiwcUiRemote, UI_NAMESPACE } from '../../src/remote.ts'

let mock: MockOpenAI
let h: Harness
let opened: string[]
const opener = {
  current: async (_url: string): Promise<void> => {
    throw new Error('unexpected browser open')
  },
}

function ui(): SiwcUiRemote {
  const service = h.ctx.get(UI_NAMESPACE)
  if (!(service instanceof SiwcUiRemote)) throw new Error('settings Remote service is not mounted')
  return service
}

async function mountGateway(): Promise<PeerScope> {
  await h.ctx.plugin(TypertRegistry)
  await h.ctx.plugin(RemoteAccessService)
  await h.ctx.plugin(TypertGatewayService, {})
  return {
    id: 'settings-test-owner' as PeerScope['id'],
    ctx: h.ctx,
    principal: { kind: 'owner' },
    signal: new AbortController().signal,
    interactions: 'none',
    dispose: async () => {},
  }
}

beforeEach(async () => {
  mock = await new MockOpenAI().start()
  opened = []
  opener.current = async (url) => {
    opened.push(url)
    await mock.completeBrowserSignIn(url)
  }
  h = await mountHarness(mock, {}, undefined, (url) => opener.current(url))
})

afterEach(async () => {
  await h.dispose()
  await mock.stop()
})

describe('settings page Remote service', () => {
  it('reports a signed-out state and marks the plan balance unavailable', async () => {
    const status = await ui().getStatus()
    expect(status).toMatchObject({
      signedIn: false,
      planUsage: false,
      quota: { available: false, reason: 'unsupported' },
      usageUrl: 'https://chatgpt.com/settings/usage',
    })
    expect(status.email).toBeUndefined()
    expect(ui().typertRemote).toMatchObject({ serviceKey: UI_NAMESPACE, namespace: UI_NAMESPACE })
  })

  it('signs in through the shared browser flow and exposes only safe status fields', async () => {
    const result = await ui().login(false)
    expect(result).toEqual({ status: 'authorized', email: EMAIL })
    expect(opened).toHaveLength(1)
    expect(new URL(opened[0]!).searchParams.get('client_id')).toBe('dynamic_agent_client')

    const status = await ui().getStatus()
    expect(status).toMatchObject({ signedIn: true, email: EMAIL, planUsage: true, hasRefreshToken: true })
    expect(status.expiresInSeconds).toBeGreaterThan(0)
    expect(status.quota).toEqual({ available: false, reason: 'unsupported' })

    const session = parseSession(await h.ctx.credentials.readRecord(SESSION_KEY))!
    const serialized = JSON.stringify({ result, status })
    for (const secret of [session.accessToken, session.refreshToken ?? '', session.idToken ?? '']) {
      if (secret) expect(serialized).not.toContain(secret)
    }
    expect(serialized).not.toContain('clientId')
    expect(serialized).not.toContain('scopes')
  })

  it('reports a cancelled sign-in and withdraws the authorization attempt', async () => {
    const controller = new AbortController()
    opener.current = async () => {
      controller.abort()
    }
    expect(await ui().login(false, controller.signal)).toEqual({ status: 'cancelled' })
    expect(h.ctx.authorization.describe(SESSION_KEY)?.inFlight).toBe(false)
    expect((await ui().getStatus()).signedIn).toBe(false)
  })

  it('warns when switching accounts could not confirm revocation of the previous session', async () => {
    expect(await ui().login(false)).toMatchObject({ status: 'authorized' })
    mock.options.subject = 'subject-account-b'
    mock.options.email = 'account-b@example.com'
    mock.options.revokeFailure = true
    expect(await ui().login(true)).toEqual({
      status: 'authorized',
      email: 'account-b@example.com',
      warnings: ['previous-revocation-unconfirmed'],
    })
    expect(await ui().getStatus()).toMatchObject({ signedIn: true, email: 'account-b@example.com' })
  })

  it('returns a browser failure as a user-facing result instead of leaving the attempt open', async () => {
    opener.current = async () => {
      throw new Error('no browser')
    }
    const result = await ui().login(false)
    expect(result.status).toBe('browser-unavailable')
    if (result.status === 'browser-unavailable') expect(result.message).toContain('no browser')
    expect(h.ctx.authorization.describe(SESSION_KEY)?.inFlight).toBe(false)
  })

  it('signs out through the same session cleanup and refreshes the status', async () => {
    await ui().login(false)
    expect(await ui().logout()).toMatchObject({ status: 'signed-out', hadSession: true })
    expect(await h.ctx.credentials.readRecord(SESSION_KEY)).toBeUndefined()
    expect((await ui().getStatus()).signedIn).toBe(false)
  })

  it('is discovered by the real Host Gateway in source mode', async () => {
    const peer = await mountGateway()
    const status = await h.ctx.typertGateway.invoke({
      namespace: UI_NAMESPACE,
      method: 'getStatus',
      args: {},
      peer,
    })
    expect(status).toMatchObject({
      signedIn: false,
      planUsage: false,
      quota: { available: false, reason: 'unsupported' },
      usageUrl: 'https://chatgpt.com/settings/usage',
    })
  })

  it('delivers cancellation to login through the real Host Gateway', async () => {
    const peer = await mountGateway()
    const caller = new AbortController()
    opener.current = async () => {
      caller.abort()
    }
    const outcome = await h.ctx.typertGateway.invoke({
      namespace: UI_NAMESPACE,
      method: 'login',
      args: { useNew: false },
      peer,
      signal: caller.signal,
    })
    expect(outcome).toEqual({ status: 'cancelled' })
    expect(h.ctx.authorization.describe(SESSION_KEY)?.inFlight).toBe(false)
  })

  it('reads and updates retryPolicy through the settings Remote and real Host Gateway', async () => {
    const readOnly = await ui().getRetryPolicy()
    expect(readOnly.editable).toBe(false)
    expect(readOnly.policy).toMatchObject({
      mode: 'normal',
      maxRetries: 5,
      retryableCodes: expect.arrayContaining(['SIWC_SHARING_LIMIT', 'QUOTA']),
    })
    expect(await ui().setRetryPolicy({ mode: 'normal', maxRetries: 3 })).toMatchObject({ status: 'error' })

    let active = resolveSiwcRetryPolicy(undefined)
    const updates: unknown[] = []
    const controller: RetryPolicyController = {
      editable: () => true,
      current: () => active,
      async update(next) {
        active = resolveSiwcRetryPolicy(next)
        updates.push(active)
        return active
      },
    }
    await h.dispose()
    h = await mountHarness(mock, {}, undefined, (url) => opener.current(url), undefined, controller)
    const peer = await mountGateway()

    const initial = await h.ctx.typertGateway.invoke({
      namespace: UI_NAMESPACE,
      method: 'getRetryPolicy',
      args: {},
      peer,
    })
    expect(initial).toMatchObject({ editable: true, policy: { mode: 'normal', maxRetries: 5 } })

    const saved = await h.ctx.typertGateway.invoke({
      namespace: UI_NAMESPACE,
      method: 'setRetryPolicy',
      args: {
        policy: {
          mode: 'normal',
          maxRetries: 3,
          retryableCodes: ['SIWC_SHARING_LIMIT', 'QUOTA', 'SERVER'],
          backoff: { initialDelayMs: 2000, maxDelayMs: 20000, jitterRatio: 0.2 },
        },
      },
      peer,
    })
    expect(saved).toMatchObject({
      status: 'saved',
      policy: {
        mode: 'normal',
        maxRetries: 3,
        retryableCodes: ['SIWC_SHARING_LIMIT', 'QUOTA', 'SERVER'],
        initialDelayMs: 2000,
        maxDelayMs: 20000,
        jitterRatio: 0.2,
      },
    })
    expect(updates).toHaveLength(1)

    const invalid = await ui().setRetryPolicy({ mode: 'normal', maxRetries: -1 } as never)
    expect(invalid.status).toBe('error')
    expect(updates).toHaveLength(1)
  })
})
