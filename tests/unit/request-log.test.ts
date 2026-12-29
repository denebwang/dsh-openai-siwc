import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { providerError } from '../../src/errors.ts'
import { RequestLog } from '../../src/request-log.ts'

let dir: string
let file: string
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'siwc-log-'))
  file = join(dir, 'errors.jsonl')
})
afterEach(async () => { await rm(dir, { recursive: true, force: true }) })

describe('private request error log', () => {
  it('keeps safe source fields and limit hints, never raw inputs, credentials or cookies', async () => {
    const log = new RequestLog(true, file)
    const message = 'bad Bearer secretA12345, sk-secretB123, access_token=secretC and data:image/png;base64,secretD'
    const original = { code: null, type: 'server_error', message, limit_type: 'shared', input: 'secretE',
      encrypted_content: 'secretF', authorization: 'secretG', prompt: 'secretH', error: { message: 'nested' } }
    const err = providerError({ errorType: 'server_error', event: 'error', detail: message, status: 503, original })
    const writing = log.record('responses', err, new Response(null, { headers: {
      'x-request-id': 'req_a', 'set-cookie': 'secretI', 'x-codex-primary-reset-at': '123',
    } }), 'model-a')
    expect(log.status().last?.saved).toBeUndefined()
    await writing
    expect(log.status().last?.saved).toBe(true)
    const raw = await readFile(file, 'utf8')
    expect(raw).not.toMatch(/secret[A-I]/)
    expect(JSON.stringify(log.status())).not.toMatch(/secret[A-I]|original|nested/)
    expect(JSON.parse(raw)).toMatchObject({ httpStatus: 200, eventStatus: 503, requestId: 'req_a',
      original: { code: null, type: 'server_error', limit_type: 'shared', error: { message: 'nested' } },
      headers: { 'x-codex-primary-reset-at': '123' },
    })
    if (process.platform !== 'win32') expect((await stat(file)).mode & 0o777).toBe(0o600)
  })

  it('serializes concurrent appends, rotates the old file and bounds original text', async () => {
    await writeFile(file, 'x'.repeat(2 * 1024 * 1024))
    const log = new RequestLog(true, file)
    await Promise.all(Array.from({ length: 12 }, (_, index) => log.record('models', providerError({
      status: 500, requestId: `req_${index}`, original: { message: 'text\n' + 'a'.repeat(20000) },
    }))))
    const entries = (await readFile(file, 'utf8')).trim().split('\n').map((line) => JSON.parse(line))
    expect(entries).toHaveLength(12)
    expect(entries[11]).toMatchObject({ requestId: 'req_11', code: 'SERVER', route: 'models' })
    expect(entries[0].original.message.length).toBeLessThanOrEqual(16385)
    expect((await stat(`${file}.1`)).size).toBe(2 * 1024 * 1024)
    expect(log.status().last).toMatchObject({ saved: true, requestId: 'req_11' })
  })

  it('retains the original failure in memory when disabled or unable to write, and recovers', async () => {
    const error = providerError({ errorCode: 'invalid_prompt', detail: 'Rejected' })
    const disabled = new RequestLog(false, file)
    await disabled.record('responses', error)
    expect(disabled.status().last?.saved).toBe(false)
    await expect(stat(file)).rejects.toMatchObject({ code: 'ENOENT' })
    await writeFile(file, 'not a directory')
    const blocked = new RequestLog(true, join(file, 'log'))
    await blocked.record('responses', error)
    expect(blocked.status().last).toMatchObject({ saved: false, code: 'SIWC_INVALID_PROMPT' })
    await rm(file)
    await blocked.record('responses', error)
    expect(blocked.status().last?.saved).toBe(true)
  })
})
