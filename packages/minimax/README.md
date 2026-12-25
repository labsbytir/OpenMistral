# OpenMistral for MiniMax Code

A MiniMax Code plugin package: one skill and one MCP server that expose Mistral Vibe through the
OpenMistral gateway.

```text
packages/minimax/
├── .minimax-plugin/plugin.json
├── openmistral.mcp.json        # stdio MCP server: bin/openmistral-mcp
├── skills/openmistral/SKILL.md
└── bin/openmistral-mcp         # Python, stdlib only
```

## Requirements

- The [OpenMistral gateway](../gateway) running locally (default `http://127.0.0.1:8787`)
- `mistral-vibe` 3.x signed in (`vibe --setup`)
- MiniMax Code 3.1.18+ for plugins

## Install

Import the folder as a local plugin from MiniMax Code's plugin settings (or hand it to the Agent
with `/extension-creator` for a UI extension instead). Then check it:

```sh
# inside MiniMax Code
/plugins
```

## Notes

- MiniMax Code's third-party intake currently does not accept hook/extension manifests, so this
  package ships only the capabilities it accepts: a skill and an MCP server.
- The MCP server talks to the gateway over HTTP and needs no Vibe Python environment itself.
- `openmistral.mcp.json` uses `${PLUGIN_ROOT}`; replace it with an absolute path if your build does
  not substitute it.
- The exact plugin.json fields MiniMax expects can change; compare against the docs at
  <https://code.minimax.io/docs/code/agents/plugins> if the import is refused.
