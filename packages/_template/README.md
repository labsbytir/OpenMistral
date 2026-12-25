# Host package template

Copy this folder to `packages/<host>/` and fill it in. Read
[docs/host-integrations.md](../../docs/host-integrations.md) first.

```
packages/<host>/
├── README.md          # Requirements, Install, Use, Notes, Validation
├── <manifest>         # the file the host requires (openclaw.plugin.json, plugin.yaml, plugin.json, ...)
└── <entry>            # the host's documented registration call
```

## README template

```markdown
# OpenMistral for <Host>

<One sentence: what this package registers and how the host talks to Vibe.>

## Requirements

- <Host and minimum version>
- mistral-vibe 3.x signed in (`vibe --setup`), or the OpenMistral gateway for endpoint-based hosts

## Install

<Exact commands, no placeholders you have not explained.>

## Use

<How to select OpenMistral, example model refs or tool names.>

## Validation

<"Verified on <host> <version>: <command>", or "Written against <doc URL>; <host> is not installed
here.">
```

## Checklist

- [ ] Manifest validates with the host's own validator.
- [ ] Provider/tool id is `openmistral` unless the host reserves it.
- [ ] No tokens, `.env` files, or absolute paths from your machine.
- [ ] No runtime patching of host internals.
- [ ] Host table updated in `docs/host-integrations.md` and `README.md`.
