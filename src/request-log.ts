/** Failure-only diagnostics. Never serialize a request, Response or SSE envelope. */
import { constants } from 'node:fs'
import { lstat, mkdir, open, rename } from 'node:fs/promises'
import { dirname } from 'node:path'
import { dshHomeDisplay, dshPath, resolveDshHome } from '@deepseek-ai/dsh-home-paths'
import { LlmError } from '@deepseek-ai/dsh-llm'
import { providerFacts, requestIdOf } from './errors.ts'
import { redact } from './redact.ts'

const MAX_FILE_BYTES = 2 * 1024 * 1024
const LOG_FIELDS = [
  'type', 'code', 'error_code', 'param', 'message', 'msg', 'detail', 'description', 'error_description',
  'reason', 'status', 'status_code', 'request_id', 'limit', 'limit_type', 'limit_name', 'remaining',
  'window', 'reset_at', 'resets_at', 'reset_after_seconds', 'retry_after', 'retry_after_ms',
]
const LIMIT_HEADER = /^(?:retry-after(?:-ms)?|x-ratelimit-(?:limit|remaining|reset)-(?:tokens|requests)(?:-\w+)?|x-codex-(?:primary|secondary)-(?:used-percent|window-minutes|reset-at|reset-after-seconds))$/

/** Preserve the upstream field names, text and nulls rather than a formatted exception. */
function originalError(value: unknown, depth = 0): unknown {
  if (typeof value === 'string') return redact(value, 16_384)
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined
  const source = value as Record<string, unknown>
  const out: Record<string, unknown> = {}
  for (const key of LOG_FIELDS) {
    const v = source[key]
    if (typeof v === 'string') out[key] = redact(v, ['message', 'detail', 'msg'].includes(key) ? 16_384 : 512)
    else if (v === null || typeof v === 'number' || typeof v === 'boolean') out[key] = v
  }
  if (depth < 2 && source.error !== undefined) out.error = originalError(source.error, depth + 1)
  return out
}

function limitHeaders(headers?: Headers) {
  const selected: Record<string, string> = {}
  headers?.forEach((value, name) => {
    if (LIMIT_HEADER.test(name)) selected[name] = redact(value, 128)
  })
  return Object.keys(selected).length ? selected : undefined
}

type Route = 'models' | 'responses'
export interface RequestFailure {
  at: string
  route: Route
  model?: string
  code: string
  requestId?: string
  providerCode?: string
  providerType?: string
  param?: string
  httpStatus?: number
  eventStatus?: number
  event?: string
  message: string
  /** Omitted while a write is in flight. */
  saved?: boolean
}

export interface LogStatus {
  enabled: boolean
  path: string
  last?: RequestFailure
}

const clean = (s?: string) => s ? redact(s, 256) : undefined

/** One bounded archive, private on POSIX. An existing symlink is not a log. */
async function append(file: string, line: string) {
  const dir = dirname(file)
  await mkdir(dir, { recursive: true, mode: 0o700 })
  if (!(await lstat(dir)).isDirectory()) throw new Error('Invalid log directory')
  const current = await lstat(file).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== 'ENOENT') throw error
  })
  if (current) {
    if (!current.isFile() || current.nlink !== 1) throw new Error('Invalid log file')
    if (current.size + Buffer.byteLength(line) > MAX_FILE_BYTES) await rename(file, `${file}.1`)
  }
  const flags = constants.O_WRONLY | constants.O_APPEND | constants.O_CREAT | (constants.O_NOFOLLOW ?? 0)
  const handle = await open(file, flags, 0o600)
  try {
    if (process.platform !== 'win32') await handle.chmod(0o600)
    await handle.writeFile(line, 'utf8')
  } finally {
    await handle.close()
  }
}

/** A short on-screen summary, plus longer redacted provider fields on disk only. */
export class RequestLog {
  private last?: RequestFailure
  private pending = Promise.resolve()
  private readonly display = `${dshHomeDisplay(resolveDshHome())}/state/openai-siwc/errors.jsonl`

  constructor(
    private readonly enabled = true,
    private readonly file = dshPath('state', 'openai-siwc', 'errors.jsonl'),
  ) {}

  status(): LogStatus {
    return { enabled: this.enabled, path: this.display, ...(this.last ? { last: { ...this.last } } : {}) }
  }

  clearSummary() {
    this.last = undefined
  }

  async record(route: Route, error: unknown, response?: Response, model?: string, purpose?: string) {
    let summary: RequestFailure | undefined
    try {
      const llm = error instanceof LlmError ? error : undefined
      const facts = llm && providerFacts(llm)
      const requestId = facts?.requestId ?? (response && requestIdOf(response.headers)) ?? llm?.failure.requestId
      const message = facts?.detail ?? (error instanceof Error ? error.message : 'Unknown request failure')
      summary = {
        at: new Date().toISOString(), route, model: clean(model), code: clean(llm?.code) ?? 'UNKNOWN',
        requestId: clean(requestId), providerCode: clean(facts?.errorCode), providerType: clean(facts?.errorType),
        param: clean(facts?.param), httpStatus: response?.status, eventStatus: facts?.event ? facts.status : undefined,
        event: facts?.event, message: redact(message),
      }
      this.last = summary
      if (!this.enabled) {
        summary.saved = false
        return
      }
      const line = JSON.stringify({
        ...summary, purpose: clean(purpose), headers: limitHeaders(response?.headers),
        retryAfterMs: facts?.retryAfterMs, original: originalError(facts?.original),
      }) + '\n'
      // Serialize rotation with appends and recover after a failed write.
      const write = this.pending.then(() => append(this.file, line))
      this.pending = write.catch(() => {})
      await write
      summary.saved = true
    } catch {
      // Reporting must never mask a provider failure.
      if (summary) summary.saved = false
    }
  }
}
