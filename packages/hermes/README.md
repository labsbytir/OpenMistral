# OpenMistral for Hermes Agent

A Hermes model-provider plugin that registers **OpenMistral** (`openmistral`), backed by Mistral Vibe.

Vibe ships an ACP server, `vibe-acp`, so the plugin registers an external-process provider and Hermes
speaks ACP to it. Vibe keeps the login (OIDC or API key), model catalog and transport; Hermes keeps
the agent loop, tools and approvals. No token ever leaves Vibe.

## Requirements

- Hermes Agent with the plugin system
- `mistral-vibe` 3.x installed on the same machine, with `vibe` and `vibe-acp` on `PATH`
  (`uv tool install mistral-vibe`)
- A Vibe login: `vibe --setup`

## Install

Copy this folder into your Hermes home as a model-provider plugin:

```sh
mkdir -p ~/.hermes/plugins/model-providers
cp -R packages/hermes ~/.hermes/plugins/model-providers/openmistral
```

Or install the repository through Hermes (the manifest declares `kind: model-provider`):

```sh
hermes plugins install labsbytir/OpenMistral
```

Then verify and pick a model:

```sh
hermes doctor
hermes model --provider openmistral
```

## Notes

- `plugin.yaml` declares `kind: model-provider`, which is what routes this package to provider
  discovery instead of the general plugin manager.
- Sign-in is delegated to Vibe: the plugin passes `--setup` as the CLI's login argument, and
  `hermes auth` hints point at `vibe-acp --setup`.
- Model ids are Vibe's own (for example `mistral-medium-3.5`, `mistral-large-4-0`,
  `mistral-5-0-flash`). List them with `vibe --help` / the Vibe model picker, or query them from
  Vibe directly.
