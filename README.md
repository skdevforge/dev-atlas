# DevAtlas

**Understand your codebase before you change it.**

DevAtlas turns complex repositories into interactive visual maps. Explore dependencies, trace supported frontend-to-database paths, identify potentially unused code, and give AI coding agents structured codebase context.

[**Explore live examples**](https://skdevforge.github.io/dev-atlas/#examples) · [**Open workspace**](https://skdevforge.github.io/dev-atlas/#workspace) · [**Download for Windows**](https://github.com/skdevforge/dev-atlas/releases/latest)

[![DevAtlas interactive workspace demo](public/demo/devatlas-ui-demo.gif)](https://skdevforge.github.io/dev-atlas/#examples)

*Try indexed examples of Express, Flask, Supabase JS and TakeNote, plus an illustrative full-stack walkthrough. No account or installation needed.*

## What you can do today

- **Explore code visually:** module, file and function views; dependency evidence and potential change impact across 16 language families in browser and MCP.
- **Trace the stack:** follow supported API calls, handlers, services, Edge Functions and SQL relationships.
- **Review dead code:** Tree-sitter-powered JS/JSX/TS/TSX candidates via a read-only MCP tool.
- **Connect an AI coding agent:** 29 local MCP tools with project-scoped setup for Cursor, VS Code, Claude Code and Codex.
- **Connect your own repositories:** local folders, public GitHub, or optionally authorize private GitHub and supported backend metadata.

[**Connect your AI agent**](https://skdevforge.github.io/dev-atlas/#install) · [MCP on Glama](https://glama.ai/mcp/servers/skdevforge/dev-atlas)

- **Code health:** review verified import cycles, parser coverage and potential unobserved direct npm dependencies with `get_code_health`.

## Get started

**v0.3.9:** [Windows release](https://github.com/skdevforge/dev-atlas/releases/latest) · [CLI install / verified archive](https://skdevforge.github.io/dev-atlas/#install) · [npm package](https://www.npmjs.com/package/@skdevforge/devatlas-cli) (new versions require npm owner approval).

After installing the v0.3.9 CLI (Node.js 22+), run `devatlas setup --client all` in your project and approve the server in your editor. See the installation guide for details.

## Documentation & roadmap

[**Current implementation**](docs/IMPLEMENTATION.md) · [Installation](docs/INSTALLATION.md) · [MCP tools](docs/MCP_AGENT_INTEGRATION.md) · [Connections](docs/REPOSITORY_CONNECTION_FLOW.md) · [Future roadmap](docs/ROADMAP.md) · [Windows signing & verification](docs/CODE_SIGNING.md)

Backend traces and dead-code findings are static candidates, not runtime proof. The current Windows installer is unsigned; verify the official checksum and keep OS security enabled.

**Local-first. No mandatory sign-in. Open source.**

[Report an issue](https://github.com/skdevforge/dev-atlas/issues) · [MIT License](LICENSE)
