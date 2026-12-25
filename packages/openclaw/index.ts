// OpenClaw CLI backend plugin: the Mistral Vibe CLI as an inference backend.
//
// Model refs look like `openmistral-cli/mistral-5-0-flash`. Vibe owns the login
// (`vibe --setup`), the model catalog and the transport; OpenClaw owns the agent
// loop, tools and sessions, and runs Vibe headless (`vibe -p`).

import { definePluginEntry, type OpenClawPluginApi } from "openclaw/plugin-sdk/plugin-entry"

function buildVibeBackend(): Parameters<OpenClawPluginApi["registerCliBackend"]>[0] {
  return {
    id: "openmistral-cli",
    modelProvider: "openmistral-cli",
    liveTest: {
      defaultModelRef: "openmistral-cli/mistral-5-0-flash",
      defaultImageProbe: false,
      defaultMcpProbe: false,
    },
    config: {
      command: "vibe",
      args: ["-p", "{prompt}", "--output", "text"],
      output: "text",
      input: "arg",
      maxPromptArgChars: 100_000,
      modelArg: "--model",
      sessionMode: "none",
      serialize: true,
    },
  }
}

export default definePluginEntry({
  id: "openmistral",
  name: "OpenMistral",
  description: "Run the Mistral Vibe CLI as an OpenClaw text inference backend",
  register(api) {
    api.registerCliBackend(buildVibeBackend())
  },
})
