#!/usr/bin/env python3
"""MCP stdio server exposing the OpenMistral gateway as tools.

Standard library only: hosts that speak MCP (PicoClaw, MiniMax Code, ...) can run
this file directly. It talks to the local OpenMistral gateway over HTTP, so it
never needs Vibe's Python environment itself.

Environment:
  OPENMISTRAL_GATEWAY_URL    default http://127.0.0.1:8787
  OPENMISTRAL_GATEWAY_TOKEN  bearer token, when the gateway requires one
  OPENMISTRAL_API_KEY        alias for the same token
"""

import json
import os
import sys
import urllib.error
import urllib.request

GATEWAY = os.environ.get("OPENMISTRAL_GATEWAY_URL", "http://127.0.0.1:8787").rstrip("/")
TOKEN = os.environ.get("OPENMISTRAL_GATEWAY_TOKEN") or os.environ.get("OPENMISTRAL_API_KEY")

TOOLS = [
    {
        "name": "vibe_chat",
        "description": "Ask a Mistral Vibe model through OpenMistral. Use for questions, drafting or reasoning that should run on the user's Vibe account.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "prompt": {"type": "string", "description": "The user message to send."},
                "model": {"type": "string", "description": "Vibe model id, e.g. mistral-5-0-flash. Defaults to the first model in the catalog."},
                "system": {"type": "string", "description": "Optional system instruction."},
            },
            "required": ["prompt"],
        },
    },
    {
        "name": "vibe_models",
        "description": "List the Mistral Vibe models OpenMistral currently offers.",
        "inputSchema": {"type": "object", "properties": {}},
    },
]


def http(path, payload=None):
    headers = {"content-type": "application/json"}
    if TOKEN:
        headers["authorization"] = f"Bearer {TOKEN}"
    request = urllib.request.Request(
        GATEWAY + path,
        data=None if payload is None else json.dumps(payload).encode(),
        headers=headers,
    )
    try:
        with urllib.request.urlopen(request, timeout=600) as response:
            return json.loads(response.read().decode())
    except urllib.error.HTTPError as error:
        body = error.read().decode(errors="replace")
        try:
            message = json.loads(body)["error"]["message"]
        except (ValueError, KeyError, TypeError):
            message = f"HTTP {error.code}"
        raise RuntimeError(message) from None


def call(name, arguments):
    if name == "vibe_models":
        data = http("/v1/models")
        return "\n".join(f'{entry["id"]}\t{entry.get("name", "")}' for entry in data["data"])
    if name == "vibe_chat":
        prompt = arguments.get("prompt")
        if not prompt:
            raise RuntimeError("prompt is required")
        model = arguments.get("model")
        if not model:
            model = http("/v1/models")["data"][0]["id"]
        messages = []
        if arguments.get("system"):
            messages.append({"role": "system", "content": arguments["system"]})
        messages.append({"role": "user", "content": prompt})
        data = http("/v1/chat/completions", {"model": model, "messages": messages})
        return data["choices"][0]["message"].get("content") or ""
    raise RuntimeError(f"Unknown tool: {name}")


def answer(request_id, result=None, error=None):
    message = {"jsonrpc": "2.0", "id": request_id}
    if error is not None:
        message["error"] = error
    else:
        message["result"] = result
    print(json.dumps(message), flush=True)


def main():
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            message = json.loads(line)
        except ValueError:
            continue
        method = message.get("method")
        request_id = message.get("id")
        params = message.get("params") or {}
        if method == "initialize":
            answer(
                request_id,
                {
                    "protocolVersion": params.get("protocolVersion") or "2024-11-05",
                    "capabilities": {"tools": {}},
                    "serverInfo": {"name": "openmistral", "version": "0.1.0"},
                },
            )
        elif request_id is None:
            continue  # Notification, e.g. notifications/initialized.
        elif method == "ping":
            answer(request_id, {})
        elif method == "tools/list":
            answer(request_id, {"tools": TOOLS})
        elif method == "tools/call":
            try:
                text = call(params.get("name"), params.get("arguments") or {})
                answer(request_id, {"content": [{"type": "text", "text": text}], "isError": False})
            except Exception as error:  # noqa: BLE001 - report every failure as a tool error
                answer(request_id, {"content": [{"type": "text", "text": str(error)}], "isError": True})
        else:
            answer(request_id, error={"code": -32601, "message": f"Method not found: {method}"})


if __name__ == "__main__":
    main()
