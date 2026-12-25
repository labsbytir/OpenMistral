"""OpenMistral for Hermes Agent: Mistral Vibe as an external-process provider.

Vibe ships an ACP server (``vibe-acp``), so Hermes talks to it over the same
ACP transport it uses for every command-line provider. The user signs in once
with ``vibe --setup`` (or ``vibe-acp --setup``); Vibe owns the credential and
Hermes never sees a token.
"""

from providers import ExternalProcess, ModelProvider

openmistral = ModelProvider(
    name="openmistral",
    transport=ExternalProcess(
        command="vibe-acp",
        login_args=("--setup",),
    ),
)

openmistral.register()
