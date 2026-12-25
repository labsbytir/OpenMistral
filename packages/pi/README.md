# OpenMistral for Pi

A Pi extension that registers **OpenMistral** as an OpenAI-compatible provider.

Pi owns the agent loop; the local [OpenMistral gateway](../../packages/gateway) owns the Vibe
transport (login, catalog, completion), so the extension is only a provider declaration.

## Requirements

- The [OpenMistral gateway](../gateway) running on the same machine (default `http://127.0.0.1:8787`)
- `mistral-vibe` 3.x installed and signed in (`vibe --setup`)

## Install

Copy `index.ts` into your Pi extensions directory, or add this package to Pi's package
configuration if you install extensions as packages:

```sh
mkdir -p ~/.pi/agent/extensions
cp index.ts ~/.pi/agent/extensions/openmistral.ts
```

Start the gateway first:

```sh
OPENCODE_VIBE_PYTHON="$HOME/.local/share/uv/tools/mistral-vibe/bin/python" \
  bun packages/gateway/server.ts
```

Then pick an `openmistral` model in Pi's model picker.

## Configuration

| Variable | Meaning |
|---|---|
| `OPENMISTRAL_GATEWAY_URL` | Gateway base URL (default `http://127.0.0.1:8787`) |
| `OPENMISTRAL_API_KEY` | Bearer token, only when the gateway runs with `OPENMISTRAL_GATEWAY_TOKEN` |

The model entries in `index.ts` mirror the Vibe catalog this project was developed against. Refresh
them from `curl http://127.0.0.1:8787/v1/models` when your account's catalog differs.
