# OpenMistral

Mistral Vibe models in the agent hosts you already use. One core - the `vibe` CLI's own login
(including OIDC), model catalog and completion transport - packaged for each host's extension API.

OpenMistral is a rebrand and continuation of the MIT-licensed community plugin
[itsSivvis/opencode-mistral-vibe](https://github.com/itsSivvis/opencode-mistral-vibe), maintained by
[tir labs](https://github.com/labsbytir). It is not an official Mistral or OpenCode product.

Requires **mistral-vibe 3.x** on the machine running the agent (`uv tool install mistral-vibe`,
then `vibe --setup`).

## Hosts

| Host | Package | How it plugs in | Validation |
|---|---|---|---|
| **OpenCode** | `packages/opencode` | Native provider plugin | Verified: tests + real Vibe bridge |
| **OpenChamber** | root manifest + `packages/openchamber` | Extension shipping an OpenCode plugin | Verified: `openchamber-guest-check` |
| **Hermes Agent** | `packages/hermes` | Model-provider plugin over `vibe-acp` | Written against the docs |
| **OpenClaw** | `packages/openclaw` | CLI backend plugin for `vibe` | Written against the docs |
| **Pi** | `packages/pi` | Provider extension (gateway endpoint) | Written against the docs |
| **PicoClaw** | `packages/picoclaw` | Portable Agent Plugins v1: skill + MCP | Written against the docs |
| **MiniMax Code** | `packages/minimax` | Plugin: skill + MCP | Written against the docs |
| **Xcode** | - | Not possible: no model-provider extension point | - |

"Written against the docs" means the host's own validator has not run here; each package README says
so and names the command to run on a machine with that host.

## Install

### OpenCode

```sh
opencode plugin add github:labsbytir/OpenMistral
```

Or add it to `~/.config/opencode/opencode.jsonc`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "plugins": ["github:labsbytir/OpenMistral"],
}
```

### OpenChamber

Settings → Extensions → add `https://github.com/labsbytir/OpenMistral`, then approve the
**Add a plugin to OpenCode** permission. OpenChamber writes the extension's bundled plugin into the
OpenCode config it manages. Where it does not own that config it offers **Add to global config**.

### Hermes Agent

```sh
mkdir -p ~/.hermes/plugins/model-providers
cp -R packages/hermes ~/.hermes/plugins/model-providers/openmistral
hermes doctor
hermes model --provider openmistral
```

Full guide: [packages/hermes/README.md](packages/hermes/README.md).

### Pi, OpenClaw, PicoClaw, MiniMax Code

Each has its own manifest and install steps in its README:

- [packages/pi](packages/pi/README.md) - provider extension for the OpenMistral gateway
- [packages/openclaw](packages/openclaw/README.md) - CLI backend plugin
- [packages/picoclaw](packages/picoclaw/README.md) - portable Agent Plugins package
- [packages/minimax](packages/minimax/README.md) - MiniMax Code plugin

Endpoint-based hosts point at the [gateway](packages/gateway/README.md):

```sh
OPENCODE_VIBE_PYTHON="$HOME/.local/share/uv/tools/mistral-vibe/bin/python" \
  bun packages/gateway/server.ts --port 8787
```

### OpenCode connection

In OpenCode/OpenChamber: `/connect` → **OpenMistral** → **Use Vibe login**, then pick a model in
`/models`, for example `openmistral/mistral-medium-3.5#high`. Reconnect after changing Vibe's model
configuration; `/reload` reloads plugin configuration.

## Documentation

| Document | Contents |
|---|---|
| [docs/host-integrations.md](docs/host-integrations.md) | Layer model, host table, how to add a host, validation levels |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Setup, style, adding a host |
| [packages/_template](packages/_template/README.md) | Starter for a new host package |
| [packages/gateway/README.md](packages/gateway/README.md) | OpenAI-compatible gateway: endpoints, environment |
| [packages/mcp-server/README.md](packages/mcp-server/README.md) | MCP tools `vibe_chat` and `vibe_models` |

## Repository layout

| Package | Host | What it is |
|---|---|---|
| `packages/opencode` | OpenCode | Provider plugin source (TypeScript), the Python bridge, and its tests |
| `packages/openchamber` | OpenChamber | The dependency-free plugin bundle in `plugin/` and the icon; the extension manifest is in the root `package.json` because OpenChamber installs from the repository root |
| `packages/hermes` | Hermes Agent | Python model-provider plugin that drives `vibe-acp` |
| `packages/openclaw` | OpenClaw | CLI backend plugin for the `vibe` CLI |
| `packages/pi` | Pi | Extension registering an OpenAI-compatible provider |
| `packages/gateway` | any | OpenAI-compatible HTTP server over the bridge |
| `packages/mcp-server` | any MCP host | Stdio MCP server exposing the gateway as tools |
| `packages/picoclaw` | PicoClaw | Portable plugin package |
| `packages/minimax` | MiniMax Code | Plugin package |

## Architecture

OpenMistral registers an external login, a model inventory and a language-model adapter in each
host. Each model request starts a short-lived Python bridge inside the installed Vibe environment,
which uses **Vibe's own Mistral completion adapter**, model configuration and credential resolver.
It is not a wrapper around `vibe -p` in the OpenCode path: there is no second agent loop and no
textual flattening of conversation history.

- The host owns instructions, history, tools, approvals, compaction and subagents.
- Vibe owns model transport and credential resolution (environment, `.env`, keyring or CLI OIDC
  credential).
- Requests carry Vibe's own client user-agent, so Mistral meters them like `vibe` CLI requests.
- Credentials stay inside Python; no host package ever receives a Mistral token.
- Hosts that only accept a base URL or MCP go through `packages/gateway`.

The Python adapter API is internal to Vibe. OpenMistral targets the 3.x series (developed against
3.1.x, verified against 3.2.9); a future major version is refused with a clear message.

## Environment

- `OPENCODE_VIBE_PATH`: path to `vibe` (otherwise PATH, then `~/.local/bin/vibe`).
- `OPENCODE_VIBE_PYTHON`: explicit Python executable with `mistral-vibe` installed.
- `VIBE_HOME`: honored by Vibe for user configuration and authentication.
- `OPENCODE_VIBE_PREWARM`: set to `0` to start the bridge cold for every request.
- `OPENMISTRAL_GATEWAY_URL`: gateway base URL (default `http://127.0.0.1:8787`).
- `OPENMISTRAL_GATEWAY_TOKEN`: bearer token when the gateway requires one.

## Scope and limitations

- Supports text, reasoning, image input, function tools and token/cache usage.
- Structured output and forced tool choice fail explicitly.
- Pricing is reported from Mistral's public API prices; a subscription-backed Vibe account can
  still differ. Blank cost does **not** mean free usage.
- Credential presence is checked locally; a successful paid request still depends on account
  access. No sign-in is performed automatically.

## Development

```sh
bun install
bun run test                                   # OpenCode plugin tests
bun run test:gateway                           # gateway tests
bun run typecheck
bun run build                                  # rebuild the OpenChamber plugin bundle
bun run sync                                   # copy the MCP server into host packages
VIBE_TEST_PYTHON="$HOME/.local/share/uv/tools/mistral-vibe/bin/python" bun run test
```

## License

[MIT](LICENSE). Based on itsSivvis/opencode-mistral-vibe. Vibe is installed separately and remains
subject to its own license and service terms.
