// The HTTP surface: OpenAI-compatible /v1/models and /v1/chat/completions over
// the Vibe bridge. createGateway takes the bridge runner, so tests can drive it
// without Python.

import { run } from "../opencode/src/process.js"
import { effective } from "../opencode/src/efforts.js"
import type { Event } from "../opencode/src/protocol.js"
import {
  RequestError,
  completionBody,
  finishReason,
  openAIUsage,
  resultReasoning,
  resultText,
  resultToolCalls,
  toVibeRequest,
  type ChatRequest,
  type VibeResult,
} from "./openai.js"

export type Execute = typeof run

type GatewayOptions = {
  execute?: Execute
  token?: string
  /** How long /v1/models keeps a probe result, in milliseconds. */
  modelsCacheMs?: number
}

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, content-type",
  "access-control-allow-methods": "GET, POST, OPTIONS",
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...cors } })

const failure = (status: number, message: string, type = "invalid_request_error", code?: string) =>
  json({ error: { message, type, ...(code ? { code } : {}) } }, status)

const authorized = (request: Request, token: string) => {
  const header = request.headers.get("authorization") ?? ""
  const match = /^Bearer\s+(.+)$/i.exec(header)
  return match?.[1] === token
}

export function createGateway({ execute = run, token, modelsCacheMs = 60_000 }: GatewayOptions = {}) {
  let cache: { at: number; models: unknown[] } | undefined

  const probe = async (signal: AbortSignal) => {
    let catalog: Extract<Event, { type: "catalog" }> | undefined
    await execute({ type: "probe" }, (event) => {
      if (event.type === "catalog") catalog = event
    }, signal)
    if (!catalog) throw new Error("Vibe returned no model catalog")
    return catalog
  }

  const models = async (request: Request) => {
    if (!cache || Date.now() - cache.at > modelsCacheMs) {
      const catalog = await probe(AbortSignal.any([request.signal, AbortSignal.timeout(30_000)]))
      cache = {
        at: Date.now(),
        models: catalog.models.map((model) => ({
          id: model.id,
          object: "model",
          owned_by: "openmistral",
          name: model.name,
          context_length: model.context,
          max_output_tokens: model.output,
          capabilities: { vision: model.images, reasoning: model.efforts.length > 0 },
        })),
      }
    }
    return json({ object: "list", data: cache.models })
  }

  const chat = async (request: Request) => {
    let body: ChatRequest
    try {
      body = (await request.json()) as ChatRequest
    } catch {
      return failure(400, "Body must be valid JSON")
    }
    let vibe
    try {
      vibe = toVibeRequest(body, effective)
    } catch (error) {
      if (error instanceof RequestError) return failure(error.status, error.message, error.type, error.code)
      throw error
    }
    const id = `chatcmpl-${crypto.randomUUID()}`
    const created = Math.floor(Date.now() / 1000)
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(10 * 60_000)])
    if (body.stream === true) return stream(id, created, body.model, vibe, execute, signal, body.stream_options?.include_usage === true)
    try {
      const result = await collect(vibe, execute, signal)
      return json(completionBody({ id, model: body.model, created, result }))
    } catch (error) {
      const message = error instanceof Error ? error.message : "OpenMistral failed"
      return failure(502, message, "api_error")
    }
  }

  return async function handle(request: Request): Promise<Response> {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors })
    const path = new URL(request.url).pathname
    if (path === "/health") return json({ ok: true })
    if (token && !authorized(request, token)) return failure(401, "Invalid API key", "invalid_request_error", "invalid_api_key")
    try {
      if (path === "/v1/models" && request.method === "GET") return await models(request)
      if (path === "/v1/chat/completions" && request.method === "POST") return await chat(request)
      return failure(404, `Unknown route: ${request.method} ${path}`)
    } catch (error) {
      const message = error instanceof Error ? error.message : "OpenMistral failed"
      return failure(502, message, "api_error")
    }
  }
}

async function collect(request: object, execute: Execute, signal: AbortSignal): Promise<VibeResult> {
  let result: VibeResult | undefined
  await execute(request, (event) => {
    if (event.type === "result") result = event as VibeResult
  }, signal)
  if (!result) throw new Error("Vibe returned no model result")
  return result
}

function stream(
  id: string,
  created: number,
  model: string,
  request: object,
  execute: Execute,
  signal: AbortSignal,
  includeUsage: boolean,
): Response {
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false
      const send = (payload: object) => {
        if (closed) return
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`))
      }
      const chunk = (delta: object, finish?: string) => ({
        id,
        object: "chat.completion.chunk",
        created,
        model,
        choices: [{ index: 0, delta, finish_reason: finish ?? null }],
      })
      send(chunk({ role: "assistant" }))
      let sawText = false
      let sawReasoning = false
      execute(
        request,
        (event) => {
          if (event.type === "text" && event.text) {
            sawText = true
            send(chunk({ content: event.text }))
          }
          if (event.type === "reasoning" && event.text) {
            sawReasoning = true
            send(chunk({ reasoning_content: event.text }))
          }
          if (event.type === "result") {
            const result = event as VibeResult
            if (!sawText && resultText(result)) send(chunk({ content: resultText(result) }))
            if (!sawReasoning && resultReasoning(result)) send(chunk({ reasoning_content: resultReasoning(result) }))
            const calls = resultToolCalls(result)
            calls.forEach((call, index) =>
              send(
                chunk({
                  tool_calls: [
                    { index, id: call.id, type: "function", function: { name: call.name, arguments: call.arguments_json } },
                  ],
                }),
              ),
            )
            send(chunk({}, finishReason(result.finish_reason)))
            if (includeUsage)
              send({
                id,
                object: "chat.completion.chunk",
                created,
                model,
                choices: [],
                usage: openAIUsage(result.usage),
              })
            closed = true
            controller.enqueue(encoder.encode("data: [DONE]\n\n"))
            controller.close()
          }
        },
        signal,
      ).catch((error) => {
        if (closed) return
        closed = true
        const message = error instanceof Error ? error.message : "OpenMistral failed"
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: { message, type: "api_error" } })}\n\n`))
        controller.enqueue(encoder.encode("data: [DONE]\n\n"))
        controller.close()
      })
    },
  })
  return new Response(body, {
    headers: { "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive", ...cors },
  })
}
