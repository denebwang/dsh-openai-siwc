/**
 * Mount the real DSH services this plugin depends on — the LLM runtime, the
 * authorization seam, and the local credential store on a temp file — then the
 * plugin itself, pointed at a mock OpenAI.
 */
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import { LlmRuntime, type RetryPolicyConfig } from '@deepseek-ai/dsh-llm'
import { AuthorizationService, type AuthorizationNotice } from '@deepseek-ai/dsh-authorization'
import { LocalCredentialProvider } from '@deepseek-ai/dsh-credentials-local'
import { LocalAttachmentStore } from '@deepseek-ai/dsh-attachment-local'
import { Config, applyWith } from '../../src/index.ts'
import type { SiwcAdapter } from '../../src/adapter.ts'
import type { OpenBrowser } from '../../src/browser.ts'
import type { ModelFilterController } from '../../src/model-filter.ts'
import type { RetryPolicyController } from '../../src/retry-policy.ts'
import type { SiwcSession } from '../../src/session.ts'
import type { MockOpenAI } from './mock-openai.ts'

export type HarnessConfigOverrides = Partial<Omit<Config, 'hiddenModels' | 'retryPolicy'>> & {
  /** Raw plugin Config input; the schema normalizes it into the live hidden-list reference. */
  hiddenModels?: readonly string[]
  /** Raw retry policy input; the schema normalizes it into the live retry-policy reference. */
  retryPolicy?: RetryPolicyConfig
}

export interface Harness {
  ctx: Context
  dir: string
  credentialsPath: string
  config: Config
  session: SiwcSession
  adapter: SiwcAdapter
  dispose(): Promise<void>
}

export async function mountHarness(
  mock: MockOpenAI,
  config: HarnessConfigOverrides = {},
  credentialsPath?: string,
  openBrowser?: OpenBrowser,
  modelFilter?: ModelFilterController,
  retryPolicy?: RetryPolicyController,
): Promise<Harness> {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-siwc-'))
  const path = credentialsPath ?? join(dir, '.credentials.yaml')
  const ctx = new Context()
  await ctx.plugin(LocalCredentialProvider, { path })
  await ctx.plugin(LocalAttachmentStore, { dshHome: dir })
  await ctx.plugin(AuthorizationService)
  await ctx.plugin(LlmRuntime)
  let handles!: { session: SiwcSession; adapter: SiwcAdapter }
  let parsedConfig!: Config
  await ctx.plugin({
    name: 'openai-siwc',
    inject: ['llm', 'credentials', 'authorization'],
    apply: (c: Context) => {
      parsedConfig = Config(config as never) as Config
      handles = applyWith(c, parsedConfig, mock.endpoints, 5_000, openBrowser, modelFilter, retryPolicy)
    },
  })
  return {
    ctx,
    dir,
    credentialsPath: path,
    config: parsedConfig,
    ...handles,
    async dispose() {
      await ctx.fiber.dispose()
      await rm(dir, { recursive: true, force: true })
    },
  }
}

/** Run the registered sign-in flow, acting as the browser for the notice URL. */
export async function signIn(h: Harness, mock: MockOpenAI, answer: (message: string) => string = () => 'new') {
  const notices: AuthorizationNotice[] = []
  const pending: Promise<number>[] = []
  const outcome = await h.ctx.authorization.begin({
    key: (await import('../../src/store.ts')).SESSION_KEY,
    interaction: {
      notify(notice) {
        notices.push(notice)
        if (notice.url?.startsWith(mock.endpoints.authorize)) pending.push(mock.completeBrowserSignIn(notice.url))
      },
      async prompt(p) {
        return answer(p.message)
      },
    },
  })
  const callbackStatuses = await Promise.all(pending)
  return { outcome, notices, callbackStatuses }
}
