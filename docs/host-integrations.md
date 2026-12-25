# Host integrations

OpenMistral is one core with an adapter per agent host. This page is the contract for adding a
host.

## The layers

| Layer | Lives in | Owns |
|---|---|---|
| Bridge | `packages/opencode/src/bridge.py` | Vibe login, model catalog, completion transport |
| Gateway | `packages/gateway` | OpenAI-compatible HTTP over the bridge, for hosts that only take a base URL |
| MCP server | `packages/mcp-server` | Tools (`vibe_chat`, `vibe_models`) for MCP-capable hosts |
| Host package | `packages/<host>` | The host's own manifest, extension entry and install docs |

Prefer the smallest layer the host supports. A host with a native model-provider API gets a native
extension; a host that only takes an OpenAI-compatible endpoint points at the gateway; a host that
only knows MCP gets the MCP server.

## Current hosts

| Host | Package | Integration | Validation |
|---|---|---|---|
| OpenCode | `packages/opencode` | Native provider plugin (`@opencode/plugin`) | Verified: unit tests and the real Vibe bridge |
| OpenChamber | root `package.json` + `packages/openchamber` | Extension with `contributes.opencodePlugin` | Verified: `openchamber-guest-check` |
| Hermes Agent | `packages/hermes` | Model-provider plugin (`vibe-acp` over ACP) | Written against the docs; Hermes is not installed here |
| OpenClaw | `packages/openclaw` | CLI backend plugin for the `vibe` CLI | Written against the docs; OpenClaw is not installed here |
| Pi | `packages/pi` | Extension registering an OpenAI-compatible provider (gateway) | Written against the docs; Pi is not installed here |
| PicoClaw | `packages/picoclaw` | Portable Agent Plugins v1 package: skill + MCP server | Written against the docs; PicoClaw is not installed here |
| MiniMax Code | `packages/minimax` | Plugin package: skill + MCP server | Written against the docs; MiniMax Code is not installed here |
| Xcode | - | Not possible | Xcode has no extension point for model providers; XcodeKit only offers source editor extensions |

Validation levels are part of the deliverable: say which one a package has, and never claim a host
was tested when it was not.

## Adding a host

1. **Read the host's current extension docs.** Find the surface that matches the job: model
   provider, CLI backend, MCP, hooks, or a plain config file. Note the API version and the minimum
   host release.
2. **Pick the layer.** Native provider API → a native package. OpenAI-compatible setting → point
   at the gateway. MCP only → reuse `packages/mcp-server`.
3. **Create `packages/<host>/`** with:
   - the manifest the host requires (for example `openclaw.plugin.json`, `plugin.yaml`,
     `plugin.json`);
   - the entry file with the host's documented registration call;
   - `README.md` with Requirements, Install, Use and Notes, and an honest Validation line;
   - no credentials, no absolute paths of your own machine, no copied Vibe internals.
4. **Name it consistently.** Package name `@openmistral/<host>`, provider id `openmistral` (unless
   the host already reserves it), gateway default `http://127.0.0.1:8787`.
5. **Validate what you can.** Run the host's own validator when it is installed
   (`openclaw plugins inspect`, `picoclaw plugin validate`, `hermes plugins validate`,
   `pi --list-models`, ...), plus syntax checks in CI.
6. **Update this table and the root README**, with the validation level.

## Rules

- Keep Vibe's credential inside the bridge; a host package never reads or stores a Mistral token.
- One host package per folder; do not mix manifests for different hosts in the same folder.
- Do not patch the host at runtime. Documented extension points only.
- If a host cannot support model providers at all, say so here instead of inventing a package.
