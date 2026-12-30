/**
 * Host-side operations behind the settings page. The page is an ordinary
 * installed Client module, so it reaches this Service through the Host
 * Gateway's small, namespace-scoped Remote surface.
 *
 * Sign-in, status reads and token storage stay in the same session and
 * authorization services the `/siwc` command uses; this file only adapts
 * their results to JSON and keeps secrets out of the UI response.
 */
import type { Context } from '@deepseek-ai/cordis'
import type { AuthorizationService } from '@deepseek-ai/dsh-authorization'
import type { ResolvedNormalRetryPolicy, ResolvedRetryPolicy, RetryPolicyConfig } from '@deepseek-ai/dsh-llm'
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import type { SiwcAdapter } from './adapter.ts'
import type { OpenBrowser } from './browser.ts'
import { readStatusFacts, runLogin } from './commands.ts'
import { normalizeHiddenModels, type ModelFilterController } from './model-filter.ts'
import { USAGE_SETTINGS_URL } from './protocol.ts'
import { redact } from './redact.ts'
import { defaultSiwcRetryPolicy, resolveSiwcRetryPolicy, type RetryPolicyController, type SiwcRetryPolicyInput } from './retry-policy.ts'
import type { SiwcSession } from './session.ts'
import type { LogStatus } from './request-log.ts'

/** Cordis service key and Remote namespace used by the settings Client. */
export const UI_NAMESPACE = 'openaiSiwc'

/**
 * OpenAI's SIWC contract currently exposes only the public Responses and
 * models endpoints. It has no supported way to read ChatGPT plan usage or a
 * remaining balance from these tokens, so the UI must not invent a number.
 * Keep this as structured data so a future official source can be added
 * without changing the page's overall shape.
 */
export interface SiwcUiQuota {
  available: false
  reason: 'unsupported'
}

export interface SiwcUiStatus {
  signedIn: boolean
  email?: string
  planUsage: boolean
  expiresInSeconds?: number
  hasRefreshToken?: boolean
  lastSignInError?: { at: string; message: string }
  catalogError?: string
  requestLog: LogStatus
  quota: SiwcUiQuota
  usageUrl: string
}

export type SiwcUiLoginWarning = 'previous-revocation-unconfirmed'

export type SiwcUiLoginResult =
  | { status: 'authorized'; email?: string; warnings?: SiwcUiLoginWarning[] }
  | { status: 'cancelled' }
  | { status: 'browser-unavailable'; message: string }
  | { status: 'error'; message: string }

export type SiwcUiLogoutResult =
  | { status: 'signed-out'; hadSession: boolean; revoked: boolean }
  | { status: 'error'; message: string }

export interface SiwcUiModelFilterModel {
  id: string
  name: string
  hidden: boolean
}

/** Filter state for the page's model visibility controls; contains no secrets. */
export interface SiwcUiModelFilterState {
  signedIn: boolean
  /** True only when the account catalog was fetched successfully in this read. */
  catalogLoaded: boolean
  editable: boolean
  hiddenModels: string[]
  models: SiwcUiModelFilterModel[]
  catalogError?: string
}

export type SiwcUiModelFilterResult =
  | { status: 'saved'; hiddenModels: string[] }
  | { status: 'error'; message: string }

/** Retry policy state for the settings page; contains no secrets. */
export interface SiwcUiRetryPolicyState {
  editable: boolean
  policy: ResolvedRetryPolicy
  defaults: ResolvedNormalRetryPolicy
}

export type SiwcUiRetryPolicyResult =
  | { status: 'saved'; policy: ResolvedRetryPolicy }
  | { status: 'error'; message: string }

export interface SiwcRemoteDeps {
  session: SiwcSession
  adapter: SiwcAdapter
  authorization: () => AuthorizationService
  openBrowser: OpenBrowser
  authorizeUrl: string
  modelFilter: ModelFilterController
  retryPolicy: RetryPolicyController
  /** Announce that the advertised DSH catalog changed after a filter edit. */
  onModelsUpdated: () => void
}

function messageOf(error: unknown): string {
  return redact(error instanceof Error ? error.message : String(error))
}

/**
 * Apply the SDK's Remote decorator at runtime. The build supports standard
 * decorators, but the Vitest transform used by this repository does not parse
 * their syntax; calling the same decorator keeps one marker implementation
 * and lets tests exercise the real Service.
 */
function markRemote(prototype: object, method: string): void {
  const decorate = Remote as unknown as (method: Function, context: ClassMethodDecoratorContext) => void
  decorate(Reflect.get(prototype, method) as Function, {
    kind: 'method',
    name: method,
    static: false,
    private: false,
    addInitializer(initializer: (this: object) => void) {
      initializer.call(Object.create(prototype) as object)
    },
  } as ClassMethodDecoratorContext)
}

/**
 * One Service exported to the Web Client. The methods are deliberately
 * unary and JSON-only: the settings page reads a snapshot and starts/cancels
 * the same browser sign-in flow the command uses.
 */
export class SiwcUiRemote extends TypertRemoteService {
  constructor(ctx: Context, private readonly deps: SiwcRemoteDeps) {
    super(ctx, UI_NAMESPACE)
  }

  async getStatus(): Promise<SiwcUiStatus> {
    const facts = await readStatusFacts(this.deps.session, this.deps.adapter)
    return {
      signedIn: facts.signedIn,
      ...(facts.email === undefined ? {} : { email: facts.email }),
      planUsage: facts.planUsage === true,
      ...(facts.expiresInSeconds === undefined ? {} : { expiresInSeconds: facts.expiresInSeconds }),
      ...(facts.hasRefreshToken === undefined ? {} : { hasRefreshToken: facts.hasRefreshToken }),
      ...(facts.lastSignInError === undefined ? {} : { lastSignInError: facts.lastSignInError }),
      ...(facts.catalogError === undefined ? {} : { catalogError: facts.catalogError }),
      requestLog: this.deps.adapter.requestLog.status(),
      quota: { available: false, reason: 'unsupported' },
      usageUrl: USAGE_SETTINGS_URL,
    }
  }

  private async readModelFilter(): Promise<SiwcUiModelFilterState> {
    const hiddenModels = normalizeHiddenModels(this.deps.modelFilter.current())
    const hidden = new Set(hiddenModels)
    const signedIn = (await this.deps.session.current()) !== undefined
    let catalogLoaded = false
    let models: SiwcUiModelFilterModel[] = []
    let catalogError: string | undefined
    if (signedIn) {
      try {
        models = (await this.deps.adapter.fetchCatalog()).map((model) => ({
          id: model.slug,
          name: model.displayName,
          hidden: hidden.has(model.slug),
        }))
        catalogLoaded = true
      } catch (error) {
        catalogError = messageOf(error)
      }
    }
    return {
      signedIn,
      catalogLoaded,
      editable: this.deps.modelFilter.editable(),
      hiddenModels,
      models,
      ...(catalogError === undefined ? {} : { catalogError }),
    }
  }

  async getModelFilter(): Promise<SiwcUiModelFilterState> {
    return this.readModelFilter()
  }

  /**
   * Replace the saved hidden-slug list. The filter is volatile plugin Config,
   * edited through the Host ConfigEditor; the adapter reads the live list for
   * every catalog listing, and this method announces the change to DSH.
   */
  async setHiddenModels(hiddenModels: string[]): Promise<SiwcUiModelFilterResult> {
    if (!Array.isArray(hiddenModels) || hiddenModels.some((slug) => typeof slug !== 'string')) {
      return { status: 'error', message: 'The hidden model list must be an array of model slugs.' }
    }
    const normalized = normalizeHiddenModels(hiddenModels)
    try {
      if (!this.deps.modelFilter.editable()) {
        return {
          status: 'error',
          message: 'Model filtering cannot be saved in this profile because plugin configuration editing is unavailable.',
        }
      }
      await this.deps.modelFilter.update(normalized)
    } catch (error) {
      return { status: 'error', message: messageOf(error) }
    }
    try {
      this.deps.onModelsUpdated()
    } catch {
      // The configuration is already committed; a failed announcement must not
      // turn a successful save into an error that prompts the user to retry.
    }
    return { status: 'saved', hiddenModels: normalized }
  }

  async getRetryPolicy(): Promise<SiwcUiRetryPolicyState> {
    return {
      editable: this.deps.retryPolicy.editable(),
      policy: this.deps.retryPolicy.current(),
      defaults: defaultSiwcRetryPolicy(),
    }
  }

  /**
   * Replace the saved retry policy. The policy is volatile plugin Config,
   * persisted through ConfigEditor and immediately re-registered on `ctx.llm`
   * so DSH's retry executor picks it up on the next agent step.
   */
  async setRetryPolicy(policy: RetryPolicyConfig): Promise<SiwcUiRetryPolicyResult> {
    if (!policy || typeof policy !== 'object' || Array.isArray(policy)) {
      return { status: 'error', message: 'The retry policy must be a configuration object.' }
    }
    try {
      resolveSiwcRetryPolicy(policy as SiwcRetryPolicyInput)
    } catch (error) {
      return { status: 'error', message: messageOf(error) }
    }
    if (!this.deps.retryPolicy.editable()) {
      return {
        status: 'error',
        message: 'Retry policy cannot be saved in this profile because plugin configuration editing is unavailable.',
      }
    }
    try {
      const saved = await this.deps.retryPolicy.update(policy as SiwcRetryPolicyInput)
      return { status: 'saved', policy: saved }
    } catch (error) {
      return { status: 'error', message: messageOf(error) }
    }
  }

  /**
   * Start a browser sign-in. `useNew` mirrors `/siwc login new`: false reuses
   * the current saved registration (or the most recent saved one after
   * sign-out), true registers another ChatGPT account. The final `signal` is
   * supplied by the Gateway and lets a closed settings page or a clicked
   * Cancel withdraw the attempt.
   */
  async login(useNew: boolean, signal?: AbortSignal): Promise<SiwcUiLoginResult> {
    this.deps.adapter.invalidateCatalog()
    try {
      const outcome = await runLogin(
        {
          authorization: this.deps.authorization,
          openBrowser: this.deps.openBrowser,
          authorizeUrl: this.deps.authorizeUrl,
        },
        this.deps.session,
        useNew === true,
        signal ?? new AbortController().signal,
      )
      switch (outcome.status) {
        case 'authorized': {
          const warnings: SiwcUiLoginWarning[] = []
          if (outcome.previousAccountRevocationUnconfirmed) warnings.push('previous-revocation-unconfirmed')
          return {
            status: 'authorized',
            ...(outcome.email === undefined ? {} : { email: outcome.email }),
            ...(warnings.length === 0 ? {} : { warnings }),
          }
        }
        case 'cancelled':
          return { status: 'cancelled' }
        case 'browser-unavailable':
          return { status: 'browser-unavailable', message: outcome.message }
      }
    } catch (error) {
      if (signal?.aborted) return { status: 'cancelled' }
      return { status: 'error', message: messageOf(error) }
    }
  }

  async logout(): Promise<SiwcUiLogoutResult> {
    try {
      const result = await this.deps.session.signOut()
      this.deps.adapter.invalidateCatalog()
      return { status: 'signed-out', hadSession: result.hadSession, revoked: result.revoked }
    } catch (error) {
      return { status: 'error', message: messageOf(error) }
    }
  }
}

markRemote(SiwcUiRemote.prototype, 'getStatus')
markRemote(SiwcUiRemote.prototype, 'getModelFilter')
markRemote(SiwcUiRemote.prototype, 'setHiddenModels')
markRemote(SiwcUiRemote.prototype, 'getRetryPolicy')
markRemote(SiwcUiRemote.prototype, 'setRetryPolicy')
markRemote(SiwcUiRemote.prototype, 'login')
markRemote(SiwcUiRemote.prototype, 'logout')
