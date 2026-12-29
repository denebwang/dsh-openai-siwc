import { describe, expect, it } from 'vitest'
import {
  createDeveloperMessage,
  createSystemMessage,
  createToolResultMessage,
  createUserMessage,
  type GenerateOptions,
  type StreamChunk,
  type ToolCallId,
} from '@deepseek-ai/dsh-llm'
import { ResponsesStreamTranslator, buildResponsesBody, promptCacheKey, replayKey, translateStream, usageFrom } from '../../src/responses.ts'
import { parseModelList } from '../../src/adapter.ts'
import { textEvents, toolCallEvents, type SseEvent } from '../helpers/mock-openai.ts'

const user = (text: string) => createUserMessage({ content: [{ type: 'text', text }], source: { kind: 'user' } })
const req = (over: Partial<GenerateOptions>): GenerateOptions => ({ provider: 'openai-siwc', model: 'm', messages: [user('hi')], ...over })

describe('buildResponsesBody', () => {
  it('always sets store:false and stream:true and nothing forbidden', () => {
    const body = buildResponsesBody(req({ maxTokens: 100 }))
    expect(body).toEqual({ model: 'm', input: [{ type: 'message', role: 'user', content: [{ type: 'input_text', text: 'hi' }] }], store: false, stream: true })
  })

  it('moves the leading system prompt (and one-shot system) into instructions, never a system item', () => {
    const body = buildResponsesBody(req({ system: 'one-shot', messages: [createSystemMessage('You are DSH.'), user('hi')] }))
    expect(body.instructions).toBe('one-shot\n\nYou are DSH.')
    expect(JSON.stringify(body.input)).not.toContain('"role":"system"')
  })

  it('sends a later system message as developer role; DSH strips developer messages on routes without tool updates', () => {
    const body = buildResponsesBody(req({
      messages: [user('a'), createSystemMessage('new rules'), createDeveloperMessage({ content: [{ type: 'text', text: 'dev' }], source: { kind: 'user' } as never })],
    }))
    expect(body.input.slice(1)).toEqual([
      { type: 'message', role: 'developer', content: [{ type: 'input_text', text: 'new rules' }] },
    ])
  })

  it('replays assistant text and tool calls in order, skips reasoning, and sends tool output', () => {
    const assistant = {
      id: 'a', role: 'assistant', source: { kind: 'model', provider: 'openai-siwc', model: 'm' },
      content: [
        { type: 'reasoning', text: 'thinking' },
        { type: 'text', text: 'Let me check.' },
        { type: 'tool-call', id: 'call_9', name: 'ls', arguments: '{}' },
      ],
    } as never
    const result = createToolResultMessage({ callId: 'call_9' as ToolCallId, content: [{ type: 'text', text: 'a.txt' }], isError: true })
    const body = buildResponsesBody(req({ messages: [user('list'), assistant, result] }))
    expect(body.input.slice(1)).toEqual([
      { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'Let me check.' }] },
      { type: 'function_call', call_id: 'call_9', name: 'ls', arguments: '{}', namespace: 'dsh' },
      { type: 'function_call_output', call_id: 'call_9', output: 'a.txt' },
    ])
  })

  it('maps a selected effort to reasoning.effort and requests encrypted reasoning except for none', () => {
    expect(buildResponsesBody(req({ reasoningEffort: 'xhigh' as never }))).toMatchObject({
      reasoning: { effort: 'xhigh' },
      include: ['reasoning.encrypted_content'],
    })
    const noneBody = buildResponsesBody(req({ reasoningEffort: 'none' as never }))
    expect(noneBody.reasoning).toEqual({ effort: 'none' })
    expect(noneBody.include).toBeUndefined()
  })

  it('replays encrypted reasoning only when replayKey and block text match', () => {
    const key = replayKey('oaiapp_1', 'sub_1', 'm')
    const translator = new ResponsesStreamTranslator('req_1', key)
    const chunks = [
      { type: 'response.output_item.added', output_index: 0, item: { id: 'rs_1', type: 'reasoning', summary: [] } },
      { type: 'response.reasoning_summary_text.delta', item_id: 'rs_1', summary_index: 0, delta: 'step 1' },
      { type: 'response.reasoning_summary_text.done', item_id: 'rs_1', summary_index: 0, text: 'step 1' },
      {
        type: 'response.output_item.done',
        output_index: 0,
        item: { id: 'rs_1', type: 'reasoning', encrypted_content: 'enc_abc', summary: [{ type: 'summary_text', text: 'step 1' }] },
      },
      ...toolCallEvents('ls', '{}'),
    ].flatMap((e) => translator.handle(e))
    const finish = chunks.at(-1)!
    expect(finish.type).toBe('finish')
    const replayState = (finish as { replayState?: unknown }).replayState
    expect(replayState).toBeDefined()

    const assistant = {
      id: 'a',
      role: 'assistant',
      source: { kind: 'model', provider: 'openai-siwc', model: 'm', replayState },
      content: [
        { type: 'reasoning', text: 'step 1' },
        { type: 'tool-call', id: 'call_1', name: 'ls', arguments: '{}' },
      ],
    } as never
    const result = createToolResultMessage({ callId: 'call_1' as ToolCallId, content: [{ type: 'text', text: 'ok' }], isError: false })

    // Matching key and text replays the encrypted reasoning item before the tool call.
    const replayed = buildResponsesBody(req({ messages: [user('go'), assistant, result] }), undefined, undefined, key)
    expect(replayed.input.slice(1)).toEqual([
      { type: 'reasoning', encrypted_content: 'enc_abc', summary: [{ type: 'summary_text', text: 'step 1' }], id: 'rs_1' },
      { type: 'function_call', call_id: 'call_1', name: 'ls', arguments: '{}', namespace: 'dsh' },
      { type: 'function_call_output', call_id: 'call_1', output: 'ok' },
    ])

    // Different model/account key skips encrypted reasoning replay.
    const otherKey = replayKey('oaiapp_1', 'sub_1', 'other-model')
    const skippedKey = buildResponsesBody(req({ messages: [user('go'), assistant, result] }), undefined, undefined, otherKey)
    expect(skippedKey.input.slice(1).some((i) => i.type === 'reasoning')).toBe(false)

    // Mutated visible reasoning text fails the hash check and skips replay.
    const mutated = {
      ...(assistant as object),
      content: [
        { type: 'reasoning', text: 'edited' },
        { type: 'tool-call', id: 'call_1', name: 'ls', arguments: '{}' },
      ],
    } as never
    const skippedHash = buildResponsesBody(req({ messages: [user('go'), mutated, result] }), undefined, undefined, key)
    expect(skippedHash.input.slice(1).some((i) => i.type === 'reasoning')).toBe(false)
  })

  it('sets prompt_cache_key from sessionId and hashes ids longer than 64 chars', () => {
    expect(buildResponsesBody(req({})).prompt_cache_key).toBeUndefined()
    expect(buildResponsesBody(req({ sessionId: 'sess-123' as never })).prompt_cache_key).toBe('sess-123')
    const longId = 's'.repeat(100)
    const hashed = promptCacheKey(longId)
    expect(hashed).toMatch(/^[0-9a-f]{64}$/)
    expect(hashed).toBe(promptCacheKey(longId))
    expect(buildResponsesBody(req({ sessionId: longId as never })).prompt_cache_key).toBe(hashed)
  })

  it('refuses image content when no request versions were prepared (text-only projection replaces it first)', () => {
    const image = { type: 'image', attachment: { attachmentId: 'sha256:x', mediaType: 'image/png', bytes: 1, width: 1, height: 1 } } as never
    const body = buildResponsesBody(req({ messages: [createUserMessage({ content: [image], source: { kind: 'user' } })] }))
    expect(JSON.stringify(body.input)).not.toContain('input_image')
  })

  it('does not let Responses make optional DSH filters required', () => {
    const parameters = {
      type: 'object', properties: { query: { type: 'string' }, session_ids: { type: 'array', items: { type: 'string' } } },
      required: ['query'], additionalProperties: false,
    }
    const body = buildResponsesBody(req({ tools: [{ name: 'search', description: 'Search', parameters }] }))
    expect(body.tools?.[0]?.tools).toMatchObject([{ strict: false, parameters: { required: ['query'] } }])
  })

  it('groups tools in one namespace', () => {
    const body = buildResponsesBody(req({ tools: [{ name: 'ls', description: 'List', parameters: { type: 'object' } }] }))
    expect(body.tools).toEqual([{ type: 'namespace', name: 'dsh', description: expect.any(String), tools: [{ type: 'function', strict: false, name: 'ls', description: 'List', parameters: { type: 'object' } }] }])
  })

  it('keeps deferred tools out of top-level body.tools and emits additional_tools in place', () => {
    const baseTool = { name: 'ls', description: 'List', parameters: { type: 'object' } }
    const addedTool = { name: 'grep', description: 'Search', parameters: { type: 'object' } }
    const devMsg = createDeveloperMessage({
      content: [
        { type: 'tool-addition', toolName: 'grep' },
        { type: 'text', text: 'grep is now available' },
      ],
      source: { kind: 'tool-update' } as never,
    })
    const body = buildResponsesBody(req({
      messages: [user('hi'), devMsg],
      tools: [baseTool, addedTool],
      toolHistory: {
        tools: [baseTool],
        updates: [{ messageId: devMsg.id, additions: [addedTool] }],
      } as never,
    }))
    expect(body.tools).toEqual([{
      type: 'namespace',
      name: 'dsh',
      description: expect.any(String),
      tools: [{ type: 'function', strict: false, name: 'ls', description: 'List', parameters: { type: 'object' } }],
    }])
    expect(body.input.slice(1)).toEqual([
      {
        type: 'additional_tools',
        role: 'developer',
        tools: [{
          type: 'namespace',
          name: 'dsh',
          description: expect.any(String),
          tools: [{ type: 'function', strict: false, name: 'grep', description: 'Search', parameters: { type: 'object' } }],
        }],
      },
      { type: 'message', role: 'developer', content: [{ type: 'input_text', text: 'grep is now available' }] },
    ])
  })

  it.each([
    ['temperature', { temperature: 0 }],
    ['stop', { stop: ['END'] }],
  ])('refuses %s explicitly', (_, over) => {
    expect(() => buildResponsesBody(req(over))).toThrow(expect.objectContaining({ code: 'UNSUPPORTED_PARAMETER' }))
  })
})

describe('ResponsesStreamTranslator', () => {
  const run = (events: SseEvent[]) => {
    const t = new ResponsesStreamTranslator('req_1')
    return events.flatMap((e) => t.handle(e))
  }

  it('turns text deltas into one text block with usage and stop', () => {
    expect(run(textEvents('Hi!', { input_tokens: 10, output_tokens: 2, total_tokens: 12, input_tokens_details: { cached_tokens: 4 }, output_tokens_details: { reasoning_tokens: 1 } } as never))).toEqual([
      { type: 'block-start', index: 0, blockType: 'text' },
      { type: 'text-delta', index: 0, text: 'Hi' },
      { type: 'text-delta', index: 0, text: '!' },
      { type: 'block-end', index: 0, block: { type: 'text', text: 'Hi!' } },
      { type: 'usage', usage: { inputTokens: 6, outputTokens: 2, cacheReadTokens: 4, reasoningTokens: 1, totalTokens: 12 } },
      { type: 'finish', reason: { kind: 'stop' } },
    ])
  })

  it('assembles a tool call using the final arguments and finishes with tool-calls', () => {
    const chunks = run(toolCallEvents('ls', '{"dir":"src"}'))
    expect(chunks.filter((c) => c.type === 'tool-call-delta').map((c) => (c as { argumentsDelta: string }).argumentsDelta).join('')).toBe('{"dir":"src"}')
    expect(chunks).toContainEqual({ type: 'block-end', index: 0, block: { type: 'tool-call', id: 'call_1', name: 'ls', arguments: '{"dir":"src"}' } })
    expect(chunks.at(-1)).toEqual({ type: 'finish', reason: { kind: 'tool-calls' } })
  })

  it('maps response.incomplete for max_output_tokens to max-tokens and other reasons to errors', () => {
    const base = textEvents('cut').slice(0, 3)
    expect(run([...base, { type: 'response.incomplete', response: { incomplete_details: { reason: 'max_output_tokens' } } }]).at(-1))
      .toEqual({ type: 'finish', reason: { kind: 'max-tokens' } })
    expect(() => run([...base, { type: 'response.incomplete', response: { incomplete_details: { reason: 'content_filter' } } }]))
      .toThrow(/incomplete:content_filter/)
  })

  it('throws EMPTY_RESPONSE when completed carries no content', () => {
    expect(() => run([{ type: 'response.completed', response: {} }])).toThrow(expect.objectContaining({ code: 'EMPTY_RESPONSE' }))
  })

  it('maps response.failed and error events through the documented codes', () => {
    expect(() => run([{ type: 'response.failed', response: { error: { code: 'subscription_sharing_usage_unavailable' } } }]))
      .toThrow(expect.objectContaining({ code: 'SERVER' }))
    expect(() => run([{ type: 'error', code: 'subscription_sharing_unsupported_capability', param: 'tools[0]', message: 'no' }]))
      .toThrow(expect.objectContaining({ code: 'SIWC_UNSUPPORTED_CAPABILITY', message: expect.stringContaining('param=tools[0]') }))
  })

  it('reads nested error events with a null code and retains the provider type and message', () => {
    const nested = {
      type: 'error',
      error: { type: 'server_error', code: null, message: 'Sorry, something went wrong.', param: null },
      sequence_number: 2,
    }
    expect(() => run([nested])).toThrow(expect.objectContaining({
      code: 'SERVER',
      message: expect.stringMatching(/type=server_error.*Detail: Sorry, something went wrong\./),
    }))
  })

  it('maps nested transient error types to retryable DSH codes', () => {
    expect(() => run([{ type: 'error', error: { type: 'service_unavailable_error', code: null, message: 'Unable to verify model access right now. Please retry.' } }]))
      .toThrow(expect.objectContaining({ code: 'SERVER', message: expect.stringContaining('Unable to verify model access right now.') }))
    expect(() => run([{ type: 'error', error: { type: 'rate_limit_exceeded', code: 'rate_limit_exceeded', message: 'Slow down.' } }]))
      .toThrow(expect.objectContaining({ code: 'RATE_LIMIT', message: expect.stringContaining('code=rate_limit_exceeded') }))
  })

  it('reads alternative response.failed shapes and string errors', () => {
    expect(() => run([{ type: 'response.failed', response: { error: { type: 'server_error', code: null, message: 'Backend failed.' } } }]))
      .toThrow(expect.objectContaining({ code: 'SERVER', message: expect.stringContaining('Backend failed.') }))
    expect(() => run([{ type: 'response.failed', error: { type: 'rate_limit_exceeded', code: null, message: 'Too many.' } }]))
      .toThrow(expect.objectContaining({ code: 'RATE_LIMIT', message: expect.stringContaining('Too many.') }))
    expect(() => run([{ type: 'response.failed', response: { error: 'upstream closed the stream' } }]))
      .toThrow(expect.objectContaining({ code: 'SIWC_UNCLASSIFIED_ERROR', message: expect.stringContaining('upstream closed the stream') }))
  })

  it('does not collapse an unrecognized terminal error payload, and redacts it', () => {
    expect(() => run([{ type: 'response.failed', response: { error: { mystery: 'value' } } }]))
      .toThrow(expect.objectContaining({
        code: 'SIWC_UNCLASSIFIED_ERROR',
        message: expect.stringContaining('unrecognized response.failed payload: {"error":{"mystery":"value"}}'),
      }))
    expect(() => run([{ type: 'error', error: { transport: 'Bearer supersecrettoken123' } }]))
      .toThrow(expect.objectContaining({
        code: 'SIWC_UNCLASSIFIED_ERROR',
        message: expect.not.stringContaining('supersecrettoken123'),
      }))
  })

  it('does not echo input, output or credentials in unrecognized payloads', () => {
    expect(() => run([{ type: 'error', error: {
      input: [{ text: 'secret-input' }], output: ['secret-output'], headers: { Cookie: 'secret-cookie' },
    } }])).toThrow(expect.objectContaining({ message: expect.not.stringContaining('secret-') }))
  })

  it('keeps a flat error message even when its code is null', () => {
    expect(() => run([{ type: 'error', code: null, message: 'The model backend failed.', param: null }]))
      .toThrow(expect.objectContaining({
        code: 'SIWC_UNCLASSIFIED_ERROR',
        message: expect.stringContaining('Detail: The model backend failed.'),
      }))
  })

  it('ignores unknown events', () => {
    expect(run([{ type: 'response.in_progress' }, { type: 'response.something_new' }])).toEqual([])
  })
})

describe('translateStream', () => {
  const sse = (events: SseEvent[], split = 7) => {
    const text = events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join('')
    const bytes = new TextEncoder().encode(text)
    return new ReadableStream<Uint8Array>({
      start(c) {
        for (let i = 0; i < bytes.length; i += split) c.enqueue(bytes.slice(i, i + split))
        c.close()
      },
    })
  }
  const collect = async (s: AsyncIterable<StreamChunk>) => {
    const out: StreamChunk[] = []
    for await (const c of s) out.push(c)
    return out
  }

  it('parses events split across arbitrary byte boundaries', async () => {
    const chunks = await collect(translateStream(sse(textEvents('héllo wörld'), 3), 'r', 1000))
    expect(chunks).toContainEqual({ type: 'block-end', index: 0, block: { type: 'text', text: 'héllo wörld' } })
  })

  it('fails a stream that ends without a terminal event', async () => {
    await expect(collect(translateStream(sse(textEvents('x').slice(0, 3)), 'r', 1000))).rejects.toMatchObject({ code: 'TRANSPORT' })
  })

  it('times out an idle stream', async () => {
    const stalled = new ReadableStream<Uint8Array>({ start() {} })
    await expect(collect(translateStream(stalled, 'r', 30))).rejects.toMatchObject({ code: 'TIMEOUT' })
  })

  it('rejects malformed event data', async () => {
    const bad = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(new TextEncoder().encode('data: {not json\n\n'))
        c.close()
      },
    })
    await expect(collect(translateStream(bad, 'r', 1000))).rejects.toThrow(/malformed stream event/)
  })

  it.each([
    ['invalid_prompt', 'SIWC_INVALID_PROMPT'],
    ['subscription_sharing_usage_limit_exceeded', 'SIWC_SHARING_LIMIT'],
    ['rate_limit_exceeded', 'RATE_LIMIT'],
  ])('handles event: error with a direct provider type and the frame request ID (%s)', async (code, expected) => {
    const frame = { code, type: 'invalid_request_error', message: 'Upstream detail', request_id: 'req_frame' }
    const body = new Response(`event: error\ndata: ${JSON.stringify(frame)}\n\n`).body!
    await expect(collect(translateStream(body, undefined, 1000, undefined, 1234))).rejects.toMatchObject({
      code: expected, failure: { requestId: 'req_frame', providerRetryAfterMs: 1234 },
      message: expect.stringContaining('type=invalid_request_error'),
    })
  })

  it('surfaces a nested SSE error event with its original message', async () => {
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(new TextEncoder().encode('event: error\ndata: {"type":"error","error":{"type":"server_error","code":null,"message":"Sorry, something went wrong.","param":null}}\n\n'))
        c.close()
      },
    })
    await expect(collect(translateStream(body, 'req_1', 1000))).rejects.toMatchObject({
      code: 'SERVER',
      message: expect.stringContaining('Detail: Sorry, something went wrong.'),
    })
  })

  it('treats an SSE error frame without a payload type or valid JSON as provider detail', async () => {
    const raw = (text: string) => new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(new TextEncoder().encode(text))
        c.close()
      },
    })
    await expect(collect(translateStream(raw('event: error\ndata: {"error":{"type":"service_unavailable_error","code":null,"message":"Try again soon."}}\n\n'), 'req_2', 1000)))
      .rejects.toMatchObject({ code: 'SERVER', message: expect.stringContaining('Try again soon.') })
    await expect(collect(translateStream(raw('event: error\ndata: upstream connection reset\n\n'), 'req_3', 1000)))
      .rejects.toMatchObject({ code: 'SIWC_UNCLASSIFIED_ERROR', message: expect.stringContaining('upstream connection reset') })
  })
})

describe('model list and usage parsing', () => {
  it('keeps visibility=list models in order and falls back to slug for names', () => {
    expect(parseModelList({ models: [
      { slug: 'b', display_name: 'B', visibility: 'list' },
      { slug: 'x', visibility: 'hide' },
      { slug: 'a', visibility: 'list' },
      { display_name: 'no slug', visibility: 'list' },
    ] }).map((m) => [m.slug, m.displayName])).toEqual([['b', 'B'], ['a', 'a']])
  })

  it('reads catalog capabilities and keeps only API-accepted efforts', () => {
    const [m] = parseModelList({ models: [{
      slug: 'g', visibility: 'list', input_modalities: ['image', 'audio'], context_window: 272000,
      supported_reasoning_levels: [{ effort: 'low' }, { effort: 'ultra' }, { effort: 'max', description: 'Most' }, { effort: 'low' }, 'junk'],
    }] })
    expect(m).toEqual({
      slug: 'g', displayName: 'g', inputModalities: ['text', 'image'], contextWindow: 272000,
      efforts: [{ id: 'low', name: 'Low' }, { id: 'max', name: 'Max', description: 'Most' }],
    })
  })

  it('treats a model without capability fields as text-only with no efforts', () => {
    expect(parseModelList({ models: [{ slug: 'p', visibility: 'list' }] })).toEqual([{ slug: 'p', displayName: 'p', inputModalities: ['text'], efforts: [] }])
  })

  it('rejects an API-key style data[] list instead of guessing', () => {
    expect(() => parseModelList({ data: [{ id: 'gpt' }] })).toThrow(/no models array/)
  })

  it('returns no usage when counts are missing', () => {
    expect(usageFrom(undefined)).toBeUndefined()
    expect(usageFrom({ input_tokens: 1 })).toBeUndefined()
  })
})
