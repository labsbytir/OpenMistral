import { expect, test } from "bun:test"
import { createGateway, type Execute } from "../gateway.js"
import type { Event } from "../../opencode/src/protocol.js"

const result: Extract<Event, { type: "result" }> = {
  type: "result",
  parts: [{ type: "text", text: "Hello" }],
  finish_reason: "stop",
  usage: { input_tokens: 10, output_tokens: 2, cached_input_tokens: 4, cache_write_tokens: 0, reasoning_tokens: 0 },
}

const requests: unknown[] = []

const fake = (async (request: object, emit: (event: Event) => void) => {
  requests.push(request)
  if ((request as { type?: string }).type === "probe") {
    emit({
      type: "catalog",
      version: "3.2.9",
      source: "remote",
      models: [
        { id: "m1", name: "Model One", context: 4096, output: 512, images: true, efforts: ["low", "high"], authenticated: true },
      ],
    })
    return
  }
  emit({ type: "text", text: "Hel" })
  emit({ type: "text", text: "lo" })
  emit(result)
}) as unknown as Execute

const create = (options: { token?: string } = {}) => createGateway({ execute: fake, modelsCacheMs: 0, ...options })
const call = (gateway: ReturnType<typeof create>, path: string, init?: RequestInit) =>
  gateway(new Request(`http://local${path}`, init))

test("lists the Vibe catalog as OpenAI models", async () => {
  const response = await call(create(), "/v1/models")
  expect(response.status).toBe(200)
  const body = (await response.json()) as { object: string; data: { id: string; owned_by: string }[] }
  expect(body.object).toBe("list")
  expect(body.data[0]).toMatchObject({ id: "m1", owned_by: "openmistral" })
})

test("answers a chat completion with text and usage", async () => {
  const response = await call(create(), "/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: "m1", messages: [{ role: "user", content: "Hi" }] }),
  })
  expect(response.status).toBe(200)
  const body = (await response.json()) as {
    object: string
    choices: { message: { content: string }; finish_reason: string }[]
    usage: { prompt_tokens: number; completion_tokens: number; total_tokens: number }
  }
  expect(body.object).toBe("chat.completion")
  expect(body.choices[0]?.message.content).toBe("Hello")
  expect(body.choices[0]?.finish_reason).toBe("stop")
  expect(body.usage).toMatchObject({ prompt_tokens: 10, completion_tokens: 2, total_tokens: 12 })
})

test("streams SSE chunks and ends with [DONE]", async () => {
  const response = await call(create(), "/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: "m1", stream: true, messages: [{ role: "user", content: "Hi" }] }),
  })
  expect(response.headers.get("content-type")).toContain("text/event-stream")
  const text = await response.text()
  expect(text).toContain('"content":"Hel"')
  expect(text).toContain('"content":"lo"')
  expect(text).toContain('"finish_reason":"stop"')
  expect(text.trimEnd().endsWith("data: [DONE]")).toBe(true)
})

test("maps messages, tools and reasoning effort into the bridge request", async () => {
  requests.length = 0
  await call(create(), "/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: "m1",
      reasoning_effort: "high",
      messages: [
        { role: "system", content: "Be brief" },
        { role: "user", content: [{ type: "text", text: "Hi" }] },
        {
          role: "assistant",
          tool_calls: [{ id: "call1", type: "function", function: { name: "read", arguments: '{"path":"a"}' } }],
        },
        { role: "tool", tool_call_id: "call1", content: "contents" },
      ],
      tools: [{ type: "function", function: { name: "read", parameters: { type: "object" } } }],
    }),
  })
  const request = requests.at(-1) as {
    type: string
    model: string
    effort?: string
    messages: { role: string; tool_call_id?: string; name?: string; content: { type: string }[] }[]
    tools: { name: string }[]
  }
  expect(request.type).toBe("generate")
  expect(request.model).toBe("m1")
  expect(request.effort).toBe("high")
  expect(request.messages.map((message) => message.role)).toEqual(["system", "user", "assistant", "tool"])
  expect(request.messages[3]).toMatchObject({ tool_call_id: "call1", name: "read" })
  expect(request.messages[2]?.content[0]?.type).toBe("tool_call")
  expect(request.tools[0]?.name).toBe("read")
})

test("rejects a wrong bearer token", async () => {
  const response = await call(create({ token: "secret" }), "/v1/models")
  expect(response.status).toBe(401)
})

test("assistant image_url becomes a text placeholder, never an image part", async () => {
  requests.length = 0
  await call(create(), "/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: "m1",
      messages: [
        { role: "assistant", content: [{ type: "image_url", image_url: { url: "data:image/png;base64,AQID" } }, { type: "text", text: "chart" }] },
        { role: "user", content: "what is this?" },
      ],
    }),
  })
  const request = requests.at(-1) as { messages: { role: string; content: { type: string }[] }[] }
  const assistant = request.messages[0]
  expect(assistant.role).toBe("assistant")
  expect(assistant.content.every((part) => part.type === "text")).toBe(true)
})

test("rejects non-data image URLs before reaching Vibe", async () => {
  const response = await call(create(), "/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: "m1",
      messages: [{ role: "user", content: [{ type: "image_url", image_url: { url: "https://example.com/a.png" } }] }],
    }),
  })
  expect(response.status).toBe(400)
})
