# OpenMistral for OpenClaw

An OpenClaw **CLI backend plugin** that runs the Mistral Vibe CLI (`vibe`) as a text inference
backend. Model refs look like `openmistral-cli/mistral-5-0-flash`.

OpenClaw owns the agent loop, tools, sessions and compaction. Vibe owns login, model catalog and
transport; OpenClaw runs it headless with `vibe -p {prompt} --output text`.

## Requirements

- OpenClaw `>= 2026.3.24-beta.2`
- `mistral-vibe` 3.x on the gateway host's `PATH`, signed in (`vibe --setup`)

## Install

```sh
openclaw plugins install /path/to/OpenMistral/packages/openclaw
```

Or from the published repository once the plugin is built (`openclaw.runtimeExtensions` points at
the built JavaScript in a published package).

## Use

```json5
{
  agents: {
    defaults: {
      model: {
        primary: "openai/gpt-6-astra",
        fallbacks: ["openmistral-cli/mistral-5-0-flash"],
      },
    },
  },
}
```

Verify discovery and one real run:

```sh
openclaw plugins inspect openmistral --runtime --json
openclaw agent --message "reply exactly: backend ok" --model openmistral-cli/mistral-5-0-flash
```

## Manifest

`openclaw.plugin.json` declares `cliBackends: ["openmistral-cli"]` so OpenClaw auto-loads the
plugin when a model ref or `agentRuntime.id` mentions the backend, and `setup.cliBackends` so
model discovery and onboarding recognize it without loading plugin runtime.
