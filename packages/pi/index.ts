// Pi extension: OpenMistral as an OpenAI-compatible provider.
//
// Pi loads extensions as `export default function (pi: ExtensionAPI)`.
// The provider points at the local OpenMistral gateway (packages/gateway),
// which speaks OpenAI Chat Completions on top of the Vibe bridge.
//
// The model list below mirrors the Vibe catalog this project was developed
// against. A gateway with a different account catalog can be listed with
// `curl http://127.0.0.1:8787/v1/models` and the entries pasted here.

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent"

const gateway = process.env.OPENMISTRAL_GATEWAY_URL ?? "http://127.0.0.1:8787"

const model = (id: string, name: string, options: { contextWindow: number; maxTokens?: number; input?: ("text" | "image")[]; reasoning?: boolean }) => ({
  type: "chat" as const,
  id,
  name,
  reasoning: options.reasoning ?? true,
  input: options.input ?? ["text"],
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  contextWindow: options.contextWindow,
  maxTokens: options.maxTokens ?? 8192,
})

export default function (pi: ExtensionAPI) {
  pi.registerProvider("openmistral", {
    name: "OpenMistral",
    baseUrl: `${gateway}/v1`,
    apiKey: "$OPENMISTRAL_API_KEY",
    api: "openai-completions",
    models: [
      model("mistral-large-4-0", "Mistral Large 4", { contextWindow: 1048576, input: ["text", "image"] }),
      model("mistral-5-0-flash", "Mistral 5 Flash (Preview)", { contextWindow: 1048576, input: ["text", "image"] }),
      model("mistral-5-0-nano", "Mistral 5 Nano (Preview)", { contextWindow: 1048576, input: ["text", "image"] }),
      model("mistral-medium-latest", "Mistral Medium 3.5", { contextWindow: 262144, input: ["text", "image"] }),
      model("zai-glm-5-3", "GLM 5.3 (Mistral Hosted)", { contextWindow: 1048576 }),
      model("zai-glm-5-3-flash", "GLM 5.3 Flash (Mistral Hosted)", { contextWindow: 1048576, input: ["text", "image"] }),
      model("deepseek-v4-1-flash-1017", "DeepSeek V4.1 Flash (Mistral Hosted)", {
        contextWindow: 1048576,
        input: ["text", "image"],
      }),
    ],
  })
}
