# OpenMistral

Mistral Vibe models in **OpenCode** and **OpenChamber**: the `vibe` CLI's own login (including OIDC), model catalog and completion transport exposed as an OpenCode provider plugin.

OpenMistral is a rebrand and continuation of the MIT-licensed community plugin
[itsSivvis/opencode-mistral-vibe](https://github.com/itsSivvis/opencode-mistral-vibe), maintained by
[tir labs](https://github.com/labsbytir). It is not an official Mistral or OpenCode product.

It adds **OpenMistral** to `/connect` and the account's model catalog to `/models`.
Requires OpenCode 2.2.5+ and **mistral-vibe 3.x** on the OpenCode server host.

## Install

On the machine running the OpenCode server:

```sh
uv tool install mistral-vibe
vibe --setup
```

Then install the plugin in one of the two hosts.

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
OpenCode config it manages, so the provider appears without editing any config by hand.
Where OpenChamber does not own that config it offers **Add to global config** instead.

### Hermes Agent

Copy `packages/hermes` into your Hermes home as a model-provider plugin:

```sh
mkdir -p ~/.hermes/plugins/model-providers
cp -R packages/hermes ~/.hermes/plugins/model-providers/openmistral
```

Hermes talks to Vibe's ACP server (`vibe-acp`), so the same Vibe login serves it. See
[packages/hermes/README.md](packages/hermes/README.md).

Then `/connect` → **OpenMistral** → **Use Vibe login**, and pick a model in `/models`, for example
`openmistral/mistral-medium-3.5#high`. Reconnect to refresh the inventory after changing Vibe's
user model configuration. `/reload` reloads the plugin configuration.

## Repository layout

| Package | Host | What it is |
|---|---|---|
| `packages/opencode` | OpenCode | The provider plugin source (TypeScript) and the Python bridge, with its tests |
| `packages/openchamber` | OpenChamber | The dependency-free plugin bundle in `plugin/` and the provider icon; the extension manifest is in the root `package.json` because OpenChamber installs from the repository root |
| `packages/hermes` | Hermes Agent | A Python model-provider plugin that drives `vibe-acp` |


## Architecture

OpenMistral registers an external login, a model inventory and an AI SDK language-model adapter.
Each model request starts a short-lived Python bridge inside the installed Vibe environment. It uses
**Vibe's own Mistral completion adapter**, model configuration and credential resolver. It is not a
wrapper around `vibe -p`: there is no second agent loop and no textual flattening of conversation
history.

- OpenCode owns instructions, history, tools, approvals, compaction and subagents.
- Vibe owns model transport and credential resolution (environment, its `.env`, keyring or CLI
  OIDC credential, as supported by Vibe).
- Model requests carry Vibe's own client user-agent (`Mistral-Vibe/<version>`), so Mistral meters
  them like `vibe` CLI requests.
- Text and reasoning stream live; tool calls return to OpenCode for execution.
- Credentials stay inside Python. The bridge never sends tokens to OpenCode.

The Python adapter API is internal to Vibe. OpenMistral targets the 3.x series (developed against
3.1.x, verified against 3.2.9); a future major version is refused with a clear message.

## Paths

- `OPENCODE_VIBE_PATH`: path to `vibe` (otherwise PATH, then `~/.local/bin/vibe`).
- `OPENCODE_VIBE_PYTHON`: explicit Python executable with `mistral-vibe` installed.
- `VIBE_HOME`: honored by Vibe for user configuration and authentication.
- `OPENCODE_VIBE_PREWARM`: set to `0` to start the Python bridge cold for every request.

Set these in the **server's environment**, not just the terminal client.

## Scope and limitations

- Supports text, reasoning, image input, function tools and token/cache usage.
- Uses OpenCode's system prompt rather than Vibe's product prompt.
- Structured output and forced tool choice fail explicitly.
- Pricing is reported from Mistral's public API prices; a subscription-backed Vibe account can
  still differ. Blank cost in OpenCode does **not** mean free usage.
- Credential presence is checked locally; a successful paid model request still depends on account
  access. No sign-in is performed automatically.

## Development

```sh
bun install
bun run test
bun run typecheck
bun run build   # bundles packages/openchamber/plugin/index.js for the OpenChamber extension
VIBE_TEST_PYTHON="$HOME/.local/share/uv/tools/mistral-vibe/bin/python" bun run test
```

`packages/openchamber/plugin/` is the dependency-free bundle the OpenChamber extension hands to
OpenCode; rebuild it with `bun run build` after changing the source. The Hermes plugin is plain
Python: `python3 -m py_compile packages/hermes/__init__.py` checks it.

## License

[MIT](LICENSE). Based on itsSivvis/opencode-mistral-vibe. Vibe is installed separately and remains
subject to its own license and service terms.
