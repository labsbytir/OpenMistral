# OpenMistral MCP server

`server.py` is a small MCP stdio server (Python standard library only) that exposes the OpenMistral
gateway as MCP tools, so any MCP-capable agent can use Mistral Vibe without its own Vibe integration.

Tools:

| Tool | Input | Output |
|---|---|---|
| `vibe_chat` | `prompt`, optional `model`, optional `system` | The model's answer |
| `vibe_models` | none | One `id<TAB>name` line per model |

It talks to the gateway over HTTP (`OPENMISTRAL_GATEWAY_URL`, default `http://127.0.0.1:8787`) and
accepts `OPENMISTRAL_GATEWAY_TOKEN` / `OPENMISTRAL_API_KEY` when the gateway requires a token.

```sh
OPENMISTRAL_GATEWAY_URL=http://127.0.0.1:8787 python3 server.py
```

The same file is copied into `packages/picoclaw/bin/openmistral-mcp` and
`packages/minimax/bin/openmistral-mcp`; edit it here and run `bun run sync` at the repository root.
