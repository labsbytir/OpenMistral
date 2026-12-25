# OpenMistral for PicoClaw

A portable **Agent Plugins v1.0.0** package for PicoClaw: one skill and one stdio MCP server that
expose Mistral Vibe through the OpenMistral gateway.

```text
packages/picoclaw/
├── plugin.json                 # portable manifest
├── mcp.json                    # stdio MCP server: bin/openmistral-mcp
├── skills/openmistral/SKILL.md
└── bin/openmistral-mcp         # Python, stdlib only
```

## Requirements

- The [OpenMistral gateway](../gateway) running locally (default `http://127.0.0.1:8787`)
- `mistral-vibe` 3.x signed in (`vibe --setup`)
- PicoClaw built with plugin support (not the `no_mcp` build)

## Install

Copy this folder under a PicoClaw plugin directory, then enable it:

```sh
cp -R packages/picoclaw ~/.picoclaw/plugins/openmistral
picoclaw plugin validate ~/.picoclaw/plugins/openmistral
picoclaw plugin add openmistral --enable
picoclaw plugin test openmistral
```

Both `plugins.enabled` and the entry's own `enabled` must be true. Restart the gateway afterwards.

## Notes

- `mcp.json` uses `${PLUGIN_ROOT}` for the server path; if your PicoClaw build does not substitute
  it, replace it with the absolute path to `bin/openmistral-mcp`.
- The MCP server talks to the gateway over HTTP, so it needs no Vibe Python environment of its own.
- `picoclaw plugin validate` is the authority on this package's shape; the manifest follows the
  published Agent Plugins 1.0.0 specification.
