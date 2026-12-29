/**
 * `/siwc login | status | models | logout`: sign-in, diagnostics and sign-out.
 * Output never contains tokens; the client id is shortened and the host id is
 * opaque. `runLogin` and `readStatusFacts` are shared by the command and the
 * settings page's Host Remote so both surfaces run one authorization flow.
 */
import { AuthorizationDeclinedError, type AuthorizationService } from '@deepseek-ai/dsh-authorization'
import type { CommandDefinition } from '@deepseek-ai/dsh-commands'
import type { SiwcAdapter } from './adapter.ts'
import type { OpenBrowser } from './browser.ts'
import { PREVIOUS_ACCOUNT_REVOCATION_UNCONFIRMED } from './flow.ts'
import { SESSION_KEY } from './store.ts'
import { hasPlanUsage } from './oauth.ts'
import { PLAN_USAGE_SCOPE, USAGE_SETTINGS_URL } from './protocol.ts'
import { redact } from './redact.ts'
import type { SiwcSession } from './session.ts'
import type { LogStatus } from './request-log.ts'

const shorten = (id: string) => (id.length > 14 ? `${id.slice(0, 10)}…${id.slice(-4)}` : id)

export interface StatusFacts {
  signedIn: boolean
  email?: string
  clientId?: string
  scopes?: string[]
  planUsage?: boolean
  expiresInSeconds?: number
  hasRefreshToken?: boolean
  requestLog?: LogStatus
  catalogError?: string
  lastSignInError?: { at: string; message: string }
}

export function formatStatus(f: StatusFacts): string {
  const failure = f.lastSignInError ? `\nLast sign-in failure (${f.lastSignInError.at}): ${f.lastSignInError.message}` : ''
  if (!f.signedIn) {
    return 'ChatGPT plan: not signed in. Run "/siwc login" (Continue with ChatGPT).' + failure +
      (f.catalogError ? `\nLast model-list error: ${f.catalogError}` : '')
  }
  const lines = [
    `ChatGPT plan: signed in${f.email ? ` as ${f.email}` : ''}`,
    `Client: ${shorten(f.clientId ?? '')}`,
    `Plan usage: ${f.planUsage ? 'enabled' : `disabled (${PLAN_USAGE_SCOPE} not granted)`}`,
    `Granted scopes: ${(f.scopes ?? []).join(' ') || '(none)'}`,
    `Access token: ${f.expiresInSeconds !== undefined && f.expiresInSeconds > 0 ? `valid for ${f.expiresInSeconds}s` : 'expired (refreshes on next request)'}` +
      `; refresh token ${f.hasRefreshToken ? 'present' : 'missing'}`,
    `Usage: ${USAGE_SETTINGS_URL}`,
  ]
  const log = f.requestLog
  if (log) lines.push(`Request error log: ${log.enabled ? log.path : 'disabled'}`)
  if (log?.last) {
    const last = log.last
    lines.push(`Last request failure: ${[last.at, last.model, last.providerCode ?? last.code, last.requestId].filter(Boolean).join(' · ')}`)
    if (log.enabled && last.saved === false) lines.push('Could not save this failure to the log file.')
  }
  if (f.catalogError) lines.push(`Last model-list error: ${f.catalogError}`)
  return lines.join('\n') + failure
}

/** Read the facts shown by both `/siwc status` and the settings page; never includes tokens. */
export async function readStatusFacts(session: SiwcSession, adapter: SiwcAdapter): Promise<StatusFacts> {
  const s = await session.current()
  const lastSignInError = (await session.registry())?.lastSignInError
  if (!s) return { signedIn: false, catalogError: adapter.lastCatalogError, lastSignInError }
  return {
    signedIn: true,
    requestLog: adapter.requestLog.status(),
    email: s.email,
    clientId: s.clientId,
    scopes: s.scopes,
    planUsage: hasPlanUsage(s.scopes),
    expiresInSeconds: Math.round((s.expiresAt - Date.now()) / 1000),
    hasRefreshToken: !!s.refreshToken,
    catalogError: adapter.lastCatalogError,
    lastSignInError,
  }
}

export interface LoginDeps {
  authorization: () => AuthorizationService
  /** Opens the authorization URL; the URL never enters command output or logs. */
  openBrowser: OpenBrowser
  /** Prefix identifying our own authorization URL among notices. */
  authorizeUrl: string
}

/** A sign-in attempt, factored so the command and the settings page share one implementation. */
export type LoginOutcome =
  | {
      status: 'authorized'
      email?: string
      messages: string[]
      previousAccountRevocationUnconfirmed: boolean
    }
  | { status: 'cancelled' }
  | { status: 'browser-unavailable'; message: string }

/**
 * The saved registration the flow should reuse. Prefer the signed-in account;
 * after sign-out prefer the most recently saved account (the registry moves
 * the account just used to the end). Any unexpected read falls back to the
 * flow's own prompt options.
 */
async function preferredSavedIndex(session: SiwcSession): Promise<number | undefined> {
  try {
    const saved = (await session.registry())?.registrations ?? []
    if (saved.length === 0) return undefined
    const current = await session.current()
    if (current) {
      const index = saved.findIndex((registration) =>
        registration.clientId === current.clientId && registration.subject === current.subject)
      if (index >= 0) return index
    }
    return saved.length - 1
  } catch {
    return undefined
  }
}

/**
 * Run the registered sign-in flow for whichever surface started it.
 * @param useNew - register another ChatGPT account instead of reusing a saved registration.
 */
export async function runLogin(deps: LoginDeps, session: SiwcSession, useNew: boolean, signal: AbortSignal): Promise<LoginOutcome> {
  const messages: string[] = []
  let previousAccountRevocationUnconfirmed = false
  let openFailure: unknown
  const preferredIndex = useNew ? undefined : await preferredSavedIndex(session)
  const attempt = new AbortController()
  const onAbort = () => attempt.abort(signal.reason)
  signal.addEventListener('abort', onAbort, { once: true })
  if (signal.aborted) attempt.abort(signal.reason)
  try {
    const outcome = await deps.authorization().begin({
      key: SESSION_KEY,
      signal: attempt.signal,
      interaction: {
        notify(notice) {
          if (notice.url?.startsWith(deps.authorizeUrl)) {
            deps.openBrowser(notice.url).catch((error: unknown) => {
              openFailure = error
              attempt.abort(error)
            })
          } else {
            if (notice.message === PREVIOUS_ACCOUNT_REVOCATION_UNCONFIRMED) previousAccountRevocationUnconfirmed = true
            messages.push(notice.url ? `${notice.message} ${notice.url}` : notice.message)
          }
        },
        async prompt(p) {
          if (p.kind !== 'select') throw new AuthorizationDeclinedError()
          if (useNew) return 'new'
          if (preferredIndex !== undefined) {
            const preferred = p.options.find((option) => option.id === String(preferredIndex))
            if (preferred) return preferred.id
          }
          const saved = p.options.filter((option) => option.id !== 'new')
          const fallback = saved[saved.length - 1]
          return fallback ? fallback.id : 'new'
        },
      },
    })
    if (openFailure) {
      return { status: 'browser-unavailable', message: redact(String(openFailure)) }
    }
    if (outcome.status === 'cancelled') return { status: 'cancelled' }
    const s = await session.current()
    return { status: 'authorized', email: s?.email, messages, previousAccountRevocationUnconfirmed }
  } finally {
    signal.removeEventListener('abort', onAbort)
  }
}

/** Text form used by the `/siwc` command. */
export function formatLoginOutcome(outcome: LoginOutcome): string {
  switch (outcome.status) {
    case 'authorized':
      return [`Signed in to ChatGPT${outcome.email ? ` as ${outcome.email}` : ''}.`, ...outcome.messages].join('\n')
    case 'cancelled':
      return 'Sign-in cancelled.'
    case 'browser-unavailable':
      return `Could not open the system browser (${outcome.message}). Sign-in was not started.`
  }
}

export function createSiwcCommand(session: SiwcSession, adapter: SiwcAdapter, loginDeps?: LoginDeps): CommandDefinition {
  return {
    name: 'siwc',
    description: 'ChatGPT plan (Sign in with ChatGPT): login, status, models, logout',
    input: { hint: 'login [new] | status | models | logout' },
    async handler({ rawInput, signal }) {
      const sub = rawInput.trim() || 'status'
      try {
        switch (sub) {
          case 'login':
          case 'login new': {
            if (!loginDeps) return { kind: 'error', text: 'Sign-in is not available in this composition.' }
            adapter.invalidateCatalog()
            const outcome = await runLogin(loginDeps, session, sub === 'login new', signal)
            return { kind: 'success', text: formatLoginOutcome(outcome) }
          }
          case 'status': {
            return { kind: 'success', text: formatStatus(await readStatusFacts(session, adapter)) }
          }
          case 'models': {
            adapter.invalidateCatalog()
            const models = await adapter.fetchCatalog(signal)
            const hidden = new Set(adapter.hiddenModelSlugs())
            return {
              kind: 'success',
              text: models.length
                ? `Models available to this ChatGPT account (provider "openai-siwc"):\n${models.map((m) =>
                    `- ${m.slug} — ${m.displayName}${hidden.has(m.slug) ? ' (hidden from the DSH model picker)' : ''}`,
                  ).join('\n')}`
                : 'The model list for this ChatGPT account is empty.',
            }
          }
          case 'logout': {
            const result = await session.signOut()
            adapter.invalidateCatalog()
            if (!result.hadSession) return { kind: 'success', text: 'Not signed in; nothing to sign out.' }
            return {
              kind: 'success',
              text: result.revoked
                ? 'Signed out: the ChatGPT session was revoked and local tokens were removed.'
                : 'Signed out locally, but remote revocation was NOT confirmed. ' +
                  'You can disconnect this app in ChatGPT Settings to be sure.',
            }
          }
          default:
            return { kind: 'error', text: `Unknown subcommand "${redact(sub)}". Use: login [new] | status | models | logout` }
        }
      } catch (error) {
        return { kind: 'error', text: redact(error instanceof Error ? error.message : String(error)) }
      }
    },
  }
}
