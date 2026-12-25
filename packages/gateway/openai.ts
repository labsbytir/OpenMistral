// OpenAI Chat Completions <-> Vibe bridge translation.
//
// The bridge speaks Vibe's own message shape (see packages/opencode/src/messages.ts);
// this module maps the OpenAI wire format onto it and maps Vibe's stream back.

export type OpenAIContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } }

export type OpenAIMessage = {
  role: "system" | "developer" | "user" | "assistant" | "tool"
  content?: string | OpenAIContentPart[] | null
  tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[]
  tool_call_id?: string
  name?: string
  reasoning_content?: string
}

export type OpenAITool = {
  type: "function"
  function: { name: string; description?: string; parameters?: unknown }
}

export type ChatRequest = {
  model: string
  messages: OpenAIMessage[]
  stream?: boolean
  stream_options?: { include_usage?: boolean }
  tools?: OpenAITool[]
  max_tokens?: number
  max_completion_tokens?: number
  temperature?: number
  top_p?: number
  reasoning_effort?: string
}

type Text = { type: "text"; text: string }
type Part =
  | Text
  | { type: "image"; data: string; mimeType: string }
  | { type: "reasoning"; content: Text[] }
  | {
      type: "tool_call"
      id: string
      name: string
      arguments: { type: "json"; raw: string; value: unknown }
    }
type Message = { role: string; content: Part[]; tool_call_id?: string; name?: string; outcome?: string }

export type VibeRequest = {
  type: "generate"
  model: string
  messages: Message[]
  tools: { name: string; description: string; parameters: unknown }[]
  maxTokens?: number
  temperature?: number
  topP?: number
  effort?: string
}

export type VibeResult = {
  parts: (
    | { type: "text"; text: string }
    | { type: "reasoning"; content: { type: string; text?: string }[] }
    | { type: "tool_call"; id: string; name: string; arguments_json: string }
  )[]
  finish_reason: "stop" | "tool_call" | "length" | "content_filter" | "other"
  usage: {
    input_tokens: number
    output_tokens: number
    cached_input_tokens: number
    cache_write_tokens: number
    reasoning_tokens: number
  }
}

export class RequestError extends Error {
  constructor(
    message: string,
    readonly status = 400,
    readonly type = "invalid_request_error",
    readonly code?: string,
  ) {
    super(message)
  }
}

const text = (value: string): Text => ({ type: "text", text: value })

function assistantContent(content: OpenAIMessage["content"]): Part[] {
  if (content == null) return []
  if (typeof content === "string") return content ? [text(content)] : []
  return content.flatMap((part): Part[] => {
    if (part.type === "text") return part.text ? [text(part.text)] : []
    if (part.type === "image_url") return [text("[image omitted: assistant messages cannot carry images]")]
    return []
  })
}

function imageFromUrl(url: string): Part {
  const match = /^data:([^;,]+);base64,(.*)$/s.exec(url)
  if (!match) throw new RequestError("image_url must be a base64 data URL", 400, "invalid_request_error", "unsupported_image")
  return { type: "image", data: match[2]!, mimeType: match[1]! }
}

function userContent(content: OpenAIMessage["content"]): Part[] {
  if (content == null) return []
  if (typeof content === "string") return content ? [text(content)] : []
  return content.flatMap((part): Part[] => {
    if (part.type === "text") return part.text ? [text(part.text)] : []
    if (part.type === "image_url") return [imageFromUrl(part.image_url.url)]
    return []
  })
}

function parseArguments(raw: string): unknown {
  try {
    return JSON.parse(raw)
  } catch {
    return raw
  }
}

/** Convert an OpenAI chat request into the NDJSON request the Python bridge reads. */
export function toVibeRequest(body: ChatRequest, effort?: (model: string, level: string | undefined) => string | undefined): VibeRequest {
  if (!body || typeof body !== "object") throw new RequestError("Body must be a JSON object")
  if (typeof body.model !== "string" || !body.model) throw new RequestError("model is required")
  if (!Array.isArray(body.messages) || body.messages.length === 0) throw new RequestError("messages is required")
  const toolNames = new Map<string, string>()
  const messages = body.messages.flatMap((message): Message[] => {
    if (!message || typeof message.role !== "string") throw new RequestError("Each message needs a role")
    if (message.role === "system" || message.role === "developer") {
      const content = userContent(message.content)
      return content.length ? [{ role: "system", content }] : []
    }
    if (message.role === "user") {
      const content = userContent(message.content)
      return content.length ? [{ role: "user", content }] : []
    }
    if (message.role === "assistant") {
      const content: Part[] = []
      if (message.reasoning_content) content.push({ type: "reasoning", content: [text(message.reasoning_content)] })
      // Assistant messages may only carry text, reasoning and tool calls on the wire.
      content.push(...assistantContent(message.content))
      for (const call of message.tool_calls ?? []) {
        if (!call?.id || !call.function?.name) throw new RequestError("tool_calls need an id and a function name")
        toolNames.set(call.id, call.function.name)
        content.push({
          type: "tool_call",
          id: call.id,
          name: call.function.name,
          arguments: { type: "json", raw: call.function.arguments ?? "{}", value: parseArguments(call.function.arguments ?? "{}") },
        })
      }
      return content.length ? [{ role: "assistant", content }] : []
    }
    if (message.role === "tool") {
      if (!message.tool_call_id) throw new RequestError("tool messages need tool_call_id")
      const content = userContent(message.content)
      return [
        {
          role: "tool",
          tool_call_id: message.tool_call_id,
          name: toolNames.get(message.tool_call_id),
          outcome: "success",
          content: content.length ? content : [text("")],
        },
      ]
    }
    throw new RequestError(`Unsupported message role: ${String(message.role)}`)
  })
  const tools = (body.tools ?? [])
    .filter((tool) => tool?.type === "function" && tool.function?.name)
    .map((tool) => ({
      name: tool.function.name,
      description: tool.function.description ?? "",
      parameters: tool.function.parameters ?? { type: "object", properties: {} },
    }))
  return {
    type: "generate",
    model: body.model,
    messages,
    tools,
    maxTokens: body.max_completion_tokens ?? body.max_tokens,
    temperature: body.temperature,
    topP: body.top_p,
    effort: effort ? effort(body.model, body.reasoning_effort) : body.reasoning_effort,
  }
}

export const finishReason = (reason: VibeResult["finish_reason"]) =>
  reason === "tool_call"
    ? "tool_calls"
    : reason === "length"
      ? "length"
      : reason === "content_filter"
        ? "content_filter"
        : "stop"

export const openAIUsage = (usage: VibeResult["usage"]) => ({
  prompt_tokens: usage.input_tokens,
  completion_tokens: usage.output_tokens,
  total_tokens: usage.input_tokens + usage.output_tokens,
  prompt_tokens_details: { cached_tokens: usage.cached_input_tokens },
  completion_tokens_details: { reasoning_tokens: usage.reasoning_tokens },
})

export const resultText = (result: VibeResult) =>
  result.parts.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("")

export const resultReasoning = (result: VibeResult) =>
  result.parts.flatMap((part) => (part.type === "reasoning" ? part.content.map((item) => item.text ?? "") : [])).join("")

export const resultToolCalls = (result: VibeResult) =>
  result.parts.flatMap((part) => (part.type === "tool_call" ? [part] : []))

export function completionBody(options: {
  id: string
  model: string
  created: number
  result: VibeResult
}): object {
  const calls = resultToolCalls(options.result)
  return {
    id: options.id,
    object: "chat.completion",
    created: options.created,
    model: options.model,
    choices: [
      {
        index: 0,
        message: {
          role: "assistant",
          content: resultText(options.result) || null,
          ...(resultReasoning(options.result) ? { reasoning_content: resultReasoning(options.result) } : {}),
          ...(calls.length
            ? {
                tool_calls: calls.map((call) => ({
                  id: call.id,
                  type: "function",
                  function: { name: call.name, arguments: call.arguments_json },
                })),
              }
            : {}),
        },
        finish_reason: finishReason(options.result.finish_reason),
      },
    ],
    usage: openAIUsage(options.result.usage),
  }
}
