# Contributing

Thanks for helping OpenMistral reach more agents. This project is one core (the Vibe bridge) with
an adapter per host.

## Setup

```sh
bun install
bun run test        # unit tests and the bridge integration test when Vibe is installed
bun run typecheck
bun run build       # rebuild the OpenChamber plugin bundle
VIBE_TEST_PYTHON="$HOME/.local/share/uv/tools/mistral-vibe/bin/python" bun run test
```

`mistral-vibe` 3.x is needed for the bridge tests (`uv tool install mistral-vibe`,
`vibe --setup`). Without it those tests skip.

## Adding a host

Read [docs/host-integrations.md](docs/host-integrations.md): it has the layer model, the current
host table, the checklist and the validation-level rule. The short version:

1. Research the host's documented extension API.
2. Choose native extension, gateway endpoint, or MCP.
3. Add `packages/<host>/` with its manifest, entry, README and no secrets.
4. Validate with the host's own tool when available; otherwise say "written against the docs".
5. Update the host table in the docs and the README.

## Style

- TypeScript with `bun`; Python standard library unless a host requires otherwise.
- Prettier settings live in the root `package.json` (no semicolons, 120 columns).
- Commit messages: Conventional Commits (`feat:`, `fix:`, `docs:`, ...).
- Never commit credentials, tokens, `.env` files or machine-specific absolute paths.
- Keep host packages independent: one folder, one host, its own README.
