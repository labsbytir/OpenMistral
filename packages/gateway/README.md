# OpenMistral gateway

An OpenAI-compatible HTTP server over the Mistral Vibe bridge. It is the shared adapter for hosts
that can only point at a custom base URL, and it keeps the Vibe runtime in one place.

```text
agent (host) ──OpenAI HTTP──▶ gateway ──NDJSON──▶ bridge.py ──Vibe API──▶ Mistral
```

## Run

```sh
OPENCODE_VIBE_PYTHON="$HOME/.local/share/uv/tools/mistral-vibe/bin/python" \
  bun packages/gateway/server.ts --port 8787
```

| Variable | Default | Meaning |
|---|---|---|
| `OPENCODE_VIBE_PYTHON` | discovered | Python executable with `mistral-vibe` installed |
| `OPENCODE_VIBE_PATH` | `vibe` on PATH | Vibe CLI to discover the environment from |
| `OPENMISTRAL_GATEWAY_HOST` | `127.0.0.1` | Bind address |
| `OPENMISTRAL_GATEWAY_PORT` | `8787` | Port |
| `OPENMISTRAL_GATEWAY_TOKEN` | unset | Require `Authorization: Bearer <token>` |

## Endpoints

| Route | What it does |
|---|---|
| `GET /v1/models` | Vibe's model catalog in OpenAI list shape (cached 60 s) |
| `POST /v1/chat/completions` | Chat Completions, streaming and non-streaming, with tools |
| `GET /health` | `{ "ok": true }` |

```sh
curl http://127.0.0.1:8787/v1/models
curl http://127.0.0.1:8787/v1/chat/completions \
  -H 'content-type: application/json' \
  -d '{"model":"mistral-5-0-flash","messages":[{"role":"user","content":"Reply with exactly: OK"}]}'
```

## What it supports

Text, reasoning (`reasoning_content`), image input as base64 data URLs, function tools and tool
results, and token/cache/reasoning usage. Structured output and forced tool choice are refused with
an error, as in the OpenCode plugin.

Credentials stay inside the Python bridge: the gateway never sees a Mistral token. Pricing and
account access are Vibe's, so a `402` from Mistral comes back as a clean API error.

## Test

```sh
cd packages/gateway && bun test
```
