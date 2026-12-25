---
name: openmistral
description: Use Mistral Vibe models through OpenMistral when a task should run on the user's Vibe account.
---

# OpenMistral

The `openmistral` MCP server exposes two tools:

- `vibe_models` lists the model ids Vibe currently offers.
- `vibe_chat` asks one of them (`prompt`, optional `model`, optional `system`).

Call `vibe_models` when you do not know which ids exist, then `vibe_chat` with the id the user
asked for. Keep the model's answer intact and name the model that produced it.
