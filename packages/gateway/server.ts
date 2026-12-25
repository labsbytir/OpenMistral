#!/usr/bin/env bun
// Start the OpenMistral gateway:
//   bun packages/gateway/server.ts [--port 8787] [--host 127.0.0.1]
//
// Environment:
//   OPENMISTRAL_GATEWAY_PORT   default 8787
//   OPENMISTRAL_GATEWAY_HOST   default 127.0.0.1
//   OPENMISTRAL_GATEWAY_TOKEN  optional bearer token every caller must send
//   OPENCODE_VIBE_PYTHON      Python executable with mistral-vibe (see packages/opencode/README)

import { createGateway } from "./gateway.js"

const args = process.argv.slice(2)
const option = (name: string, fallback: string) => {
  const index = args.indexOf(`--${name}`)
  return index >= 0 && args[index + 1] ? args[index + 1]! : fallback
}

const port = Number(option("port", process.env.OPENMISTRAL_GATEWAY_PORT ?? "8787"))
const hostname = option("host", process.env.OPENMISTRAL_GATEWAY_HOST ?? "127.0.0.1")
const token = process.env.OPENMISTRAL_GATEWAY_TOKEN || undefined

const server = Bun.serve({ hostname, port, fetch: createGateway({ token }) })
console.log(`OpenMistral gateway listening on http://${server.hostname}:${server.port}/v1`)
