/**
 * Translation between the DSH request/stream vocabulary and the Responses API
 * as constrained by ChatGPT plan usage: `store:false`, `stream:true`, full
 * history in `input`, system prompt in `instructions`, tools grouped in one
 * namespace, and none of the fields the preview forbids.
 */
import { createHash } from 'node:crypto'
import { createParser } from 'eventsource-parser'
import type { RequestImageAttachment } from '@deepseek-ai/dsh-attachment'
import {
  EMPTY_RESPONSE_CODE,
  LlmError,
  offloadedImageText,
  projectImagesForTextModel,
  projectToolUpdates,
  requestImageHandleText,
  type ContentBlock,
  type GenerateOptions,
  type ImageBlock,
  type ProviderRequestId,
  type ReplayEnvelope,
  type RequestMessage,
  type StreamChunk,
  type TokenUsage,
  type ToolCallId,
  type ToolSchema,
} from '@deepseek-ai/dsh-llm'
import { providerError, type ProviderErrorFacts } from './errors.ts'

/** Namespace every DSH tool is declared under. */
export const TOOL_NAMESPACE = 'dsh'
const NAMESPACE_DESCRIPTION = 'Tools provided by the DeepSeek Harness agent runtime.'

type InputItem = Record<string, unknown>
type InputPart = { type: 'input_text'; text: string } | { type: 'input_image'; image_url: string; detail: 'auto' }

export interface ResponsesBody {
  model: string
  instructions?: string
  input: InputItem[]
  tools?: Record<string, unknown>[]
  reasoning?: { effort: string }
  include?: string[]
  prompt_cache_key?: string
  store: false
  stream: true
}

/**
 * Derive a Responses `prompt_cache_key` (max 64 chars) from the DSH session id.
 * Longer ids are hashed with SHA-256 (64 hex chars) so the route stays stable.
 */
export function promptCacheKey(sessionId: string): string {
  return sessionId.length <= 64 ? sessionId : createHash('sha256').update(sessionId).digest('hex')
}

/**
 * Scope encrypted reasoning replay to one account registration and model without
 * putting tokens or emails in persisted session records.
 */
export function replayKey(clientId: string, subject: string, model: string): string {
  return createHash('sha256').update(JSON.stringify([clientId, subject, model])).digest('hex').slice(0, 32)
}

interface ReasoningReplayItem {
  type: 'reasoning'
  encrypted_content: string
  summary: unknown[]
  id?: string
  content?: unknown[]
  status?: string
}

type ReplayBlockEntry = { type: 'reasoning'; textHash: string; item: ReasoningReplayItem } | null

function hashText(text: string): string {
  return createHash('sha256').update(text).digest('hex').slice(0, 16)
}

function sanitizeReasoningItem(item: Record<string, unknown>): ReasoningReplayItem | undefined {
  const encrypted = item.encrypted_content
  if (typeof encrypted !== 'string' || encrypted.length === 0) return undefined
  const out: ReasoningReplayItem = {
    type: 'reasoning',
    encrypted_content: encrypted,
    summary: Array.isArray(item.summary) ? item.summary : [],
  }
  if (typeof item.id === 'string' && item.id.length > 0) out.id = item.id
  if (Array.isArray(item.content)) out.content = item.content
  if (typeof item.status === 'string' && item.status.length > 0) out.status = item.status
  return out
}

function replayBlocksFor(message: RequestMessage, expectedKey: string | undefined): readonly ReplayBlockEntry[] | undefined {
  if (!expectedKey || message.role !== 'assistant') return undefined
  const raw = message.source.replayState as { response?: unknown; blocks?: unknown } | undefined
  if (!raw || typeof raw !== 'object') return undefined
  const meta = raw.response as { v?: unknown; key?: unknown } | undefined
  if (!meta || meta.v !== 1 || meta.key !== expectedKey) return undefined
  if (!Array.isArray(raw.blocks) || raw.blocks.length !== message.content.length) return undefined
  return raw.blocks as readonly ReplayBlockEntry[]
}

/** Request versions of the retained images of one request, keyed by attachment id. */
export type RequestImages = ReadonlyMap<string, RequestImageAttachment>

export interface ProjectedRequest {
  messages: readonly RequestMessage[]
  tools: readonly ToolSchema[] | undefined
}

function unsupported(message: string): LlmError {
  return LlmError.fromFailure({ message, code: 'UNSUPPORTED_PARAMETER' })
}

/** Current tool declarations and the history this route receives (`addition-only` tool updates). */
export function projectRequest(options: GenerateOptions): ProjectedRequest {
  return projectToolUpdates(options.messages, options.tools, 'addition-only', options.toolHistory)
}

function functionTool(t: ToolSchema): Record<string, unknown> {
  // Responses can otherwise normalize optional DSH arguments into required ones,
  // forcing callers to invent filters/flags. The Host validates the original schema.
  return { type: 'function', name: t.name, description: t.description, parameters: t.parameters, strict: false }
}

function toolNamespace(tools: readonly ToolSchema[]): Record<string, unknown> {
  return {
    type: 'namespace',
    name: TOOL_NAMESPACE,
    description: NAMESPACE_DESCRIPTION,
    tools: tools.map(functionTool),
  }
}

/** Image blocks a request will send as images (not offloaded), in request order. */
export function retainedImages(messages: readonly RequestMessage[]): ImageBlock[] {
  const out: ImageBlock[] = []
  for (const message of messages) {
    if (message.role !== 'user' && message.role !== 'tool') continue
    for (const block of message.content) if (block.type === 'image' && !block.offloaded) out.push(block)
  }
  return out
}

/** Collapse content to text; anything that cannot be text is refused, not dropped. */
function textOf(content: readonly ContentBlock[], where: string): string {
  return contentParts(content, where, undefined).map((p) => (p.type === 'input_text' ? p.text : '')).join('')
}

/**
 * Typed input parts for user or tool content. Images become the DSH handle
 * text plus an inline data-URL image (the Files API is not available on this
 * route); offloaded images become DSH's recovery placeholder.
 */
function contentParts(content: readonly ContentBlock[], where: string, images: RequestImages | undefined): InputPart[] {
  const parts: InputPart[] = []
  const text = (t: string) => {
    const last = parts.at(-1)
    if (last?.type === 'input_text') last.text += t
    else parts.push({ type: 'input_text', text: t })
  }
  for (const block of content) {
    switch (block.type) {
      case 'text':
        text(block.text)
        break
      case 'tool-addition':
      case 'tool-removal':
        // Already folded into the tool declarations by projectToolUpdates.
        break
      case 'image': {
        if (!images) throw unsupported(`openai-siwc cannot send image content in ${where}`)
        if (block.offloaded) {
          text(offloadedImageText(block.attachment))
          break
        }
        const version = images.get(block.attachment.attachmentId)
        if (!version) {
          throw LlmError.fromFailure({
            message: `openai-siwc: no request version prepared for an image in ${where}`,
            code: 'INVARIANT',
          })
        }
        text(requestImageHandleText(block.attachment, version))
        parts.push({
          type: 'input_image',
          image_url: `data:${version.mediaType};base64,${Buffer.from(version.data).toString('base64')}`,
          detail: 'auto',
        })
        break
      }
      default:
        throw unsupported(`openai-siwc cannot send ${block.type} content in ${where}`)
    }
  }
  return parts
}

/**
 * Build the Responses request body for one DSH request.
 * @param images - prepared request versions on an image-capable route; omitted, images become text placeholders.
 * @throws LlmError `UNSUPPORTED_PARAMETER` for controls ChatGPT plan usage rejects.
 */
export function buildResponsesBody(
  options: GenerateOptions,
  projected: ProjectedRequest = projectRequest(options),
  images?: RequestImages,
  expectedReplayKey?: string,
): ResponsesBody {
  if (options.temperature !== undefined) {
    throw unsupported('ChatGPT plan usage does not accept temperature; remove it for the openai-siwc provider')
  }
  if (options.stop?.length) {
    throw unsupported('The Responses API used by ChatGPT plan usage has no stop sequences; remove them for the openai-siwc provider')
  }

  const messages = images ? projected.messages : projectImagesForTextModel(projected.messages)

  const toolSchemas = new Map<string, ToolSchema>()
  for (const tool of projected.tools ?? []) toolSchemas.set(tool.name, tool)

  const instructions: string[] = []
  if (options.system) instructions.push(options.system)
  const input: InputItem[] = []
  let leading = true

  for (const message of messages) {
    if (message.role === 'system' && leading) {
      instructions.push(textOf(message.content, 'the system prompt'))
      continue
    }
    leading = false
    switch (message.role) {
      case 'system':
      case 'developer': {
        // Responses rejects system-role items; a later system prompt rides as developer text.
        // On addition-only routes, tool-addition blocks emit an additional_tools item in place.
        if (message.role === 'developer') {
          const addedTools: ToolSchema[] = []
          for (const block of message.content) {
            if (block.type !== 'tool-addition') continue
            const schema = toolSchemas.get(block.toolName)
            if (schema) addedTools.push(schema)
          }
          if (addedTools.length) {
            input.push({ type: 'additional_tools', role: 'developer', tools: [toolNamespace(addedTools)] })
          }
        }
        const text = textOf(message.content, 'a developer message')
        if (text) input.push({ type: 'message', role: 'developer', content: [{ type: 'input_text', text }] })
        break
      }
      case 'user': {
        const parts = contentParts(message.content, 'a user message', images)
        input.push({ type: 'message', role: 'user', content: parts.length ? parts : [{ type: 'input_text', text: '' }] })
        break
      }
      case 'assistant': {
        let text = ''
        const flush = () => {
          if (text) input.push({ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] })
          text = ''
        }
        const replayBlocks = replayBlocksFor(message, expectedReplayKey)
        for (let i = 0; i < message.content.length; i++) {
          const block = message.content[i]!
          if (block.type === 'text') text += block.text
          else if (block.type === 'reasoning') {
            const entry = replayBlocks?.[i]
            if (entry && entry.type === 'reasoning' && entry.textHash === hashText(block.text)) {
              const item = sanitizeReasoningItem(entry.item as unknown as Record<string, unknown>)
              if (item) {
                flush()
                input.push(item as unknown as InputItem)
              }
            }
          } else if (block.type === 'tool-call') {
            flush()
            input.push({ type: 'function_call', call_id: block.id, name: block.name, arguments: block.arguments, namespace: TOOL_NAMESPACE })
          } else throw unsupported(`openai-siwc cannot replay ${block.type} content in an assistant message`)
        }
        flush()
        break
      }
      case 'tool': {
        const parts = contentParts(message.content, 'a tool result', images)
        const output = parts.some((p) => p.type === 'input_image')
          ? parts
          : parts.map((p) => (p.type === 'input_text' ? p.text : '')).join('')
        input.push({ type: 'function_call_output', call_id: message.toolCallId, output })
        break
      }
      default:
        throw unsupported(`openai-siwc cannot send messages with role ${(message as { role: string }).role}`)
    }
  }

  const body: ResponsesBody = { model: options.model, input, store: false, stream: true }
  if (instructions.length) body.instructions = instructions.join('\n\n')
  if (options.reasoningEffort !== undefined) {
    body.reasoning = { effort: options.reasoningEffort }
    if (options.reasoningEffort !== 'none') body.include = ['reasoning.encrypted_content']
  }
  if (options.sessionId) body.prompt_cache_key = promptCacheKey(options.sessionId)
  const immediateTools = projected.tools?.filter((t) => !t.deferLoading) ?? []
  if (immediateTools.length) {
    body.tools = [toolNamespace(immediateTools)]
  }
  return body
}

// ---------------------------------------------------------------- stream

interface OpenBlock {
  index: number
  kind: 'text' | 'reasoning' | 'tool-call'
  text: string
  callId?: string
  name?: string
}

interface ResponseEvent {
  type: string
  [key: string]: unknown
}

const obj = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {})
const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined)
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)

const scalar = (v: unknown): string | undefined => {
  if (typeof v === 'string') {
    const text = v.trim()
    return text.length > 0 ? text : undefined
  }
  if (typeof v === 'number' && Number.isFinite(v)) return String(v)
  return undefined
}

const httpStatus = (...values: unknown[]): number | undefined => {
  for (const value of values) {
    const status = typeof value === 'number'
      ? value
      : typeof value === 'string' && /^[1-5]\d\d$/.test(value.trim()) ? Number(value) : NaN
    if (Number.isInteger(status) && status >= 100 && status <= 599) return status
  }
  return undefined
}

/** Read error fields from an object, preferring `code` but retaining a distinct `type`. */
function errorFieldsOf(value: Record<string, unknown>): ProviderErrorFacts {
  const facts: ProviderErrorFacts = {}
  const code = scalar(value.code) ?? scalar(value.error_code)
  if (code) facts.errorCode = code
  const type = scalar(value.type)
  if (type && type !== 'error') facts.errorType = type
  const param = scalar(value.param)
  if (param) facts.param = param
  const requestId = scalar(value.request_id) ?? scalar(value.requestId)
  if (requestId) facts.requestId = requestId
  const detail = scalar(value.message) ?? scalar(value.msg) ?? scalar(value.detail)
    ?? scalar(value.description) ?? scalar(value.error_description)
  if (detail) facts.detail = detail
  const status = httpStatus(value.status, value.status_code, value.statusCode, value.http_status, value.httpStatus)
  if (status !== undefined) facts.status = status
  return facts
}

function mergeFacts(preferred: ProviderErrorFacts, fallback: ProviderErrorFacts): ProviderErrorFacts {
  return {
    status: preferred.status ?? fallback.status,
    errorCode: preferred.errorCode ?? fallback.errorCode,
    errorType: preferred.errorType ?? fallback.errorType,
    param: preferred.param ?? fallback.param,
    detail: preferred.detail ?? fallback.detail,
    requestId: preferred.requestId ?? fallback.requestId,
    retryAfterMs: preferred.retryAfterMs ?? fallback.retryAfterMs,
  }
}

/**
 * Read an error value in either its flat or nested shape. Some live Responses
 * streams send `{type:"error", error:{type, code:null, message, param}}`
 * instead of the flat event fields; a null code must not hide `type`/`message`.
 */
export function errorValueFacts(value: unknown, depth = 0): ProviderErrorFacts {
  if (typeof value === 'string') return scalar(value) ? { detail: value } : {}
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {}
  const record = value as Record<string, unknown>
  const facts = errorFieldsOf(record)
  if (depth >= 2 || record.error === undefined) return facts
  return mergeFacts(facts, errorValueFacts(record.error, depth + 1))
}

function eventShape(value: Record<string, unknown>, keys: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const key of keys) if (key in value) out[key] = value[key]
  return out
}

/** A bounded, redactable fallback for terminal events whose fields are all unrecognized. */
function unrecognizedEventDetail(event: ResponseEvent): string {
  const response = obj(event.response)
  let target: unknown
  if (event.type === 'response.failed') {
    target = 'error' in response
      ? { error: response.error }
      : event.error !== undefined
        ? { error: event.error }
        : { response: eventShape(response, ['status', 'error', 'incomplete_details']), eventKeys: Object.keys(event).filter((key) => key !== 'type') }
  } else {
    target = event.error !== undefined
      ? event.error
      : eventShape(event, Object.keys(event).filter((key) => key !== 'type'))
  }
  let encoded: string
  try {
    // Unknown shapes can include an entire response. Suppress request content,
    // auth fields and model output before building the bounded fallback.
    const sensitive = /^(?:input|output|content|arguments|messages?|response|prompt|instructions|tools|image_url|encrypted_content|headers|body|request|payload|data|metadata|authorization|cookie|password|token|secret|api_key|access_token|refresh_token|id_token)$/i
    encoded = JSON.stringify(target, (key, value) => sensitive.test(key) ? '[redacted]' : value) ?? String(target)
  } catch {
    encoded = String(target)
  }
  return `unrecognized ${event.type} payload: ${encoded}`
}

/** Structured facts from a terminal `error`/`response.failed` event, including nested envelopes. */
function streamErrorFacts(event: ResponseEvent): ProviderErrorFacts {
  const response = obj(event.response)
  let facts: ProviderErrorFacts = {}
  if (event.type === 'response.failed') {
    facts = errorValueFacts(response.error)
    facts = mergeFacts(facts, errorValueFacts(event.error))
    facts = mergeFacts(facts, errorFieldsOf({ ...response, type: undefined, error: undefined }))
  } else {
    facts = errorValueFacts(event.error)
  }
  facts = mergeFacts(facts, errorFieldsOf({ ...event, type: undefined, error: undefined, response: undefined }))
  if (!facts.errorCode && !facts.errorType && !facts.detail && facts.param === undefined && facts.status === undefined) {
    facts = { ...facts, detail: unrecognizedEventDetail(event) }
  }
  return facts
}

export function usageFrom(raw: unknown): TokenUsage | undefined {
  const u = obj(raw)
  const input = num(u.input_tokens)
  const output = num(u.output_tokens)
  if (input === undefined || output === undefined) return undefined
  const cached = num(obj(u.input_tokens_details).cached_tokens) ?? 0
  const usage: TokenUsage = { inputTokens: Math.max(0, input - cached), outputTokens: output }
  if (cached) usage.cacheReadTokens = cached
  const reasoning = num(obj(u.output_tokens_details).reasoning_tokens)
  if (reasoning) usage.reasoningTokens = reasoning
  const total = num(u.total_tokens)
  if (total !== undefined) usage.totalTokens = total
  return usage
}

/** Translates Responses SSE events into DSH chunks; holds per-response block state. */
export class ResponsesStreamTranslator {
  private readonly blocks = new Map<string, OpenBlock>()
  private readonly reasoningIndexByItemId = new Map<string, number>()
  private readonly replayBlocks: ReplayBlockEntry[] = []
  private readonly blockTexts: string[] = []
  private hasReasoningReplay = false
  private nextIndex = 0
  private sawToolCall = false
  private emitted = 0
  /** Set once a terminal event has been handled. */
  done = false

  constructor(
    private readonly requestId?: string,
    private readonly expectedReplayKey?: string,
    private readonly retryAfterMs?: number,
  ) {}

  private open(key: string, kind: OpenBlock['kind'], out: StreamChunk[], extra: Partial<OpenBlock> = {}): OpenBlock {
    let block = this.blocks.get(key)
    if (!block) {
      block = { index: this.nextIndex++, kind, text: '', ...extra }
      this.blocks.set(key, block)
      this.replayBlocks[block.index] = null
      this.blockTexts[block.index] = ''
      out.push({ type: 'block-start', index: block.index, blockType: kind })
    }
    return block
  }

  private close(key: string, out: StreamChunk[], finalText?: string) {
    const block = this.blocks.get(key)
    if (!block) return
    this.blocks.delete(key)
    const text = finalText ?? block.text
    this.blockTexts[block.index] = text
    this.emitted++
    if (block.kind === 'tool-call') {
      this.sawToolCall = true
      out.push({
        type: 'block-end',
        index: block.index,
        block: { type: 'tool-call', id: block.callId as ToolCallId, name: block.name ?? '', arguments: text },
      })
    } else {
      out.push({ type: 'block-end', index: block.index, block: { type: block.kind, text } })
    }
  }

  private closeAll(out: StreamChunk[]) {
    for (const key of [...this.blocks.keys()]) this.close(key, out)
  }

  private recordReasoningItem(item: Record<string, unknown>, out: StreamChunk[]) {
    const sanitized = sanitizeReasoningItem(item)
    const itemId = str(item.id)
    if (!sanitized) return
    let blockIndex = itemId ? this.reasoningIndexByItemId.get(itemId) : undefined
    if (blockIndex === undefined) {
      // Find any already-open reasoning block for this itemId, or open one if no summary delta arrived.
      const key = itemId ? `r:${itemId}:0` : `r:${this.nextIndex}:0`
      const summaryText = Array.isArray(item.summary)
        ? item.summary.map((s) => str(obj(s).text) ?? '').filter(Boolean).join('\n\n')
        : ''
      const contentText = Array.isArray(item.content)
        ? item.content.map((c) => str(obj(c).text) ?? '').filter(Boolean).join('\n\n')
        : ''
      const existing = this.blocks.get(key)
      const block = existing ?? this.open(key, 'reasoning', out)
      blockIndex = block.index
      if (itemId) this.reasoningIndexByItemId.set(itemId, blockIndex)
      if (this.blocks.has(key)) this.close(key, out, summaryText || contentText || block.text)
    }
    this.replayBlocks[blockIndex] = {
      type: 'reasoning',
      textHash: hashText(this.blockTexts[blockIndex] ?? ''),
      item: sanitized,
    }
    this.hasReasoningReplay = true
  }

  private buildReplayState(response: Record<string, unknown>): ReplayEnvelope | undefined {
    if (!this.expectedReplayKey) return undefined
    // Backfill encrypted_content when a provider omits it from output_item.done
    // and only includes it in response.completed.response.output.
    if (Array.isArray(response.output)) {
      for (const rawItem of response.output) {
        const item = obj(rawItem)
        if (item.type !== 'reasoning') continue
        const sanitized = sanitizeReasoningItem(item)
        const itemId = str(item.id)
        if (!sanitized || !itemId) continue
        const blockIndex = this.reasoningIndexByItemId.get(itemId)
        if (blockIndex === undefined || this.replayBlocks[blockIndex]) continue
        this.replayBlocks[blockIndex] = {
          type: 'reasoning',
          textHash: hashText(this.blockTexts[blockIndex] ?? ''),
          item: sanitized,
        }
        this.hasReasoningReplay = true
      }
    }
    if (!this.hasReasoningReplay) return undefined
    return {
      response: { v: 1, key: this.expectedReplayKey },
      blocks: this.replayBlocks.slice(0, this.nextIndex),
    }
  }

  /** Handle one event; returns the chunks to emit, or throws the terminal failure. */
  handle(event: ResponseEvent): StreamChunk[] {
    const out: StreamChunk[] = []
    const itemKey = (prefix: string) => `${prefix}:${str(event.item_id) ?? ''}:${num(event.content_index) ?? num(event.summary_index) ?? 0}`
    switch (event.type) {
      case 'response.output_text.delta':
      case 'response.refusal.delta': {
        const block = this.open(itemKey('t'), 'text', out)
        const delta = str(event.delta) ?? ''
        block.text += delta
        if (delta) out.push({ type: 'text-delta', index: block.index, text: delta })
        break
      }
      case 'response.output_text.done':
      case 'response.refusal.done':
        this.close(itemKey('t'), out, str(event.text) ?? str(event.refusal))
        break
      case 'response.reasoning_summary_text.delta': {
        const key = itemKey('r')
        const block = this.open(key, 'reasoning', out)
        const itemId = str(event.item_id)
        if (itemId && !this.reasoningIndexByItemId.has(itemId)) this.reasoningIndexByItemId.set(itemId, block.index)
        const delta = str(event.delta) ?? ''
        block.text += delta
        if (delta) out.push({ type: 'reasoning-delta', index: block.index, text: delta })
        break
      }
      case 'response.reasoning_summary_text.done':
        this.close(itemKey('r'), out, str(event.text))
        break
      case 'response.output_item.added': {
        const item = obj(event.item)
        if (item.type !== 'function_call') break
        const callId = str(item.call_id)
        const name = str(item.name)
        if (!callId || !name) throw providerError({ detail: 'function_call item without call_id or name', requestId: this.requestId })
        const block = this.open(`f:${str(item.id) ?? callId}`, 'tool-call', out, { callId, name })
        out.push({ type: 'tool-call-delta', index: block.index, id: callId as ToolCallId, name, argumentsDelta: '' })
        break
      }
      case 'response.function_call_arguments.delta': {
        const block = this.blocks.get(`f:${str(event.item_id) ?? ''}`)
        const delta = str(event.delta) ?? ''
        if (!block || !delta) break
        block.text += delta
        out.push({ type: 'tool-call-delta', index: block.index, id: block.callId as ToolCallId, argumentsDelta: delta })
        break
      }
      case 'response.output_item.done': {
        const item = obj(event.item)
        if (item.type === 'function_call') {
          this.close(`f:${str(item.id) ?? str(item.call_id) ?? ''}`, out, str(item.arguments))
        } else if (item.type === 'reasoning') {
          this.recordReasoningItem(item, out)
        }
        break
      }
      case 'response.completed': {
        this.done = true
        this.closeAll(out)
        if (this.emitted === 0) {
          throw new LlmError('ChatGPT plan request completed without any content', EMPTY_RESPONSE_CODE)
        }
        const response = obj(event.response)
        const usage = usageFrom(response.usage)
        if (usage) out.push({ type: 'usage', usage })
        const replayState = this.buildReplayState(response)
        out.push({
          type: 'finish',
          reason: this.sawToolCall ? { kind: 'tool-calls' } : { kind: 'stop' },
          ...(replayState ? { replayState } : {}),
        })
        break
      }
      case 'response.incomplete': {
        this.done = true
        const response = obj(event.response)
        const reason = str(obj(response.incomplete_details).reason) ?? 'unknown'
        if (reason !== 'max_output_tokens') {
          throw providerError({ errorCode: `incomplete:${reason}`, detail: 'The response ended incomplete.',
            event: 'response.incomplete', original: response.incomplete_details, requestId: this.requestId })
        }
        this.closeAll(out)
        const usage = usageFrom(response.usage)
        if (usage) out.push({ type: 'usage', usage })
        out.push({ type: 'finish', reason: { kind: 'max-tokens' } })
        break
      }
      case 'response.failed':
      case 'error': {
        this.done = true
        const facts = streamErrorFacts(event)
        const original = event.type === 'response.failed' ? obj(event.response).error : undefined
        throw providerError({
          ...facts, requestId: this.requestId ?? facts.requestId, retryAfterMs: this.retryAfterMs,
          event: event.type, original: original ?? event.error ?? event,
        })
      }
    }
    return out
  }
}

/** Accept flat/nested Responses events and error envelopes that omit their payload `type`. */
function responseEventFrom(parsed: unknown, eventName: string | undefined): ResponseEvent | undefined {
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return undefined
  const record = parsed as Record<string, unknown>
  const ownType = str(record.type)
  // Some SSE servers declare the event only on the event: line and put the
  // provider error class in data.type. Never treat that as a successful frame.
  if (eventName === 'error' && ownType && ownType !== 'error' && ownType !== 'response.failed') {
    return { type: 'error', error: record }
  }
  const type = ownType || (eventName && eventName !== 'message' ? eventName : undefined)
  if (type) return { ...record, type }
  return record.error !== undefined ? { ...record, type: 'error' } : undefined
}

/**
 * Read an SSE body to its terminal event.
 * @param idleTimeoutMs - longest silence tolerated while waiting for the next bytes.
 */
export async function* translateStream(
  body: ReadableStream<Uint8Array>,
  requestId: string | undefined,
  idleTimeoutMs: number,
  expectedReplayKey?: string,
  retryAfterMs?: number,
): AsyncGenerator<StreamChunk> {
  const translator = new ResponsesStreamTranslator(requestId, expectedReplayKey, retryAfterMs)
  const pending: ResponseEvent[] = []
  let malformed = false
  const parser = createParser({
    onEvent(message) {
      if (!message.data.trim()) return
      const eventName = str(message.event)
      let parsed: unknown
      try {
        parsed = JSON.parse(message.data)
      } catch {
        if (eventName === 'error') {
          pending.push({ type: 'error', message: message.data })
        } else {
          malformed = true
        }
        return
      }
      const event = responseEventFrom(parsed, eventName)
      if (event) pending.push(event)
    },
  })
  const reader = body.getReader()
  const decoder = new TextDecoder()
  try {
    while (!translator.done) {
      let timer: NodeJS.Timeout | undefined
      const idle = new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new LlmError(`No data from OpenAI for ${Math.round(idleTimeoutMs / 1000)}s`, 'TIMEOUT')),
          idleTimeoutMs,
        )
      })
      let read: Awaited<ReturnType<typeof reader.read>>
      try {
        read = await Promise.race([reader.read(), idle])
      } finally {
        clearTimeout(timer)
      }
      if (read.done) break
      parser.feed(decoder.decode(read.value, { stream: true }))
      if (malformed) throw providerError({ detail: 'malformed stream event', requestId })
      while (pending.length && !translator.done) {
        for (const chunk of translator.handle(pending.shift()!)) yield chunk
      }
    }
  } finally {
    reader.cancel().catch(() => {})
  }
  if (!translator.done) {
    throw new LlmError('The ChatGPT plan stream ended before response.completed', 'TRANSPORT', {
      requestId: requestId as ProviderRequestId | undefined,
    })
  }
}
