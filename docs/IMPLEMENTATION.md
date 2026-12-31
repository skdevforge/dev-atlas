# DevAtlas — current implementation (v0.3.9)

**Status reviewed: 2026-12-31.** This guide describes shipped capabilities and known limitations, not future promises. See the [roadmap](ROADMAP.md) for planned work.

## Start here

| Interface | Distribution | Status |
|---|---|---|
| Web | [GitHub Pages](https://skdevforge.github.io/dev-atlas/) | Stable source; deployment status follows Pages workflow |
| Windows | [v0.3.9 x64 installer](https://github.com/skdevforge/dev-atlas/releases/tag/v0.3.9) | Release workflow builds and verifies unsigned installer |
| Terminal / MCP | [versioned CLI installer](https://skdevforge.github.io/dev-atlas/#install) | 29 tools and project-scoped setup |
| npm registry | [@skdevforge/devatlas-cli](https://www.npmjs.com/package/@skdevforge/devatlas-cli) | Public registry version may lag; v0.3.9 requires owner approval |

Use the [installation guide](INSTALLATION.md) for the correct distribution. Node.js 22+ is required for the terminal package. The terminal package does not install Electron. Use the [code signing guide](CODE_SIGNING.md) to verify the official Windows release without executing it.

## Core product

| Capability | Current implementation | Boundaries |
|---|---|---|
| Project and repository import | Local folders / files, public GitHub; optional separately authorized private repository selection | Browser/local/authorized scan bounds differ; unsupported files and unresolved imports remain visible |
| Code Atlas | Progressive module → folder → file navigation; separate all-files, file focus, incoming/outgoing dependency and symbol views; external manifest inventory | Explicit, resolved internal imports are verified; package declarations and unresolved imports are distinct |
| Function intelligence | Separate function/method call graph and potential caller impact | Heuristic static-name candidates; no claim of runtime dispatch |
| Full-stack Atlas | Literal JS/TS HTTP requests, Express-style routing, simple handlers/services, literal SQL objects, selected Dart/Supabase SDK references, direct Flask/FastAPI literal routes | Inferred relationships, not runtime or deployment proof; dynamic/framework wiring may be missed |
| Tree-sitter | WASM grammar-specific workers for 16 language families in local MCP and browser folder/public import | Authorized GitHub graph remains bounded lexical scanner; fallback and unavailable syntax coverage are reported |
| Dead-code review | `find_dead_code` reports candidate unreachable JS/TS files, unused named exports and unreferenced top-level functions, with entry/coverage evidence | Advisory only; no source writes, no definitive safe-deletion claim, no full Knip parity |
| Code health | `get_code_health`: verified import cycles, per-language parser coverage and possible unobserved direct npm dependencies | Single-root JS/TS npm dependency scope with complete syntax coverage; no automatic deletion or uninstall |
| AI code intelligence | 29 registered read-only MCP tools; stdio; project-scoped automatic setup for four clients | Each actual host must approve/reload; separate manual client launch validation remains |
| Git intelligence | Opt-in local commit metadata, changed paths, commit comparison, architecture context and manual pre-push dry-run | Local observations, not all remote pushes; no hooks, blocking or source rewrite |
| Provider connections | Optional GitHub repository discovery and selected import; optional Supabase API-exposed schema metadata and Firebase project identity/state | Explicit read authorization, scoped metadata, no data rows, no automatic live binding; real-account tests still needed |
| Local workspace | Project Hub, notes, technology tracker, timeline, backup/restore, storage health, light/dark/auto theme | Browser/desktop data stays local; account login does not sync graphs |
| Windows persistence | Encrypted remembered GitHub authorization (opt-in) and bounded metadata-only saved graphs | Explicit export for MCP is separate; no raw source saved in those graph snapshots |

### Language coverage

Tree-sitter declaration indexing covers JavaScript, TypeScript (including JSX/TSX), Python, Dart, Java, Go, Rust, C, C++, C#, Kotlin, Swift, PHP, Ruby, Lua and Bash. Import resolution varies by language; new languages primarily provide declarations, not compiler-grade namespace resolution. Supported manifests include npm, Python, Dart, Go, Cargo, Maven and Gradle. Dead-code analysis remains **JS/JSX/TS/TSX only**. Cross-layer analysis is limited to the specific patterns above. A supported language does not imply every framework, dependency mechanism, or runtime behavior is understood.

Typical scan caps: local MCP up to 20,000 indexed source/manifest files, 2 MiB per source file, 100 MiB source text and 50,000 symbols; browser folder/public imports up to 5,000 files and 10,000 persisted symbols; authorized graph imports are separately bounded (up to 200 supported files). Read coverage/truncation in each result.

## Try real examples

[Explore example repos](https://skdevforge.github.io/dev-atlas/#examples) without logging in or downloading a repository. These are pinned metadata snapshots, not live rescans of the latest upstream HEAD. See [pinned commits and reproduction](CODE_INTELLIGENCE_V038.md).

| Example | Indexed source files |
|---|---:|
| Express | 148 |
| Flask | 85 |
| Supabase JS | 390 |
| TakeNote | 119 |
| Original full-stack fixture | 6 |

The original fixture has four inferred backend links for an illustrative API-to-SQL walkthrough. Candidate counts in upstream examples are not confirmed defects; Direct literal Flask/FastAPI routes are recognized, not full Python database tracing.

## Connect your AI coding agent

After installing the v0.3.9 CLI, open the target repository directory and run:

```sh
devatlas setup --client all
```

This prepares scoped config entries for Cursor, VS Code, Claude Code and Codex, preserving unrelated existing entries. Review and approve the server in your IDE; use `--dry-run` to preview changes. Claude Desktop and other stdio clients can use manual configuration. Local MCP is independent of the browser's index, so refresh after changes.

Typical workflows:
- Start with `get_repository_summary`, then `search_code` and `get_file`.
- Before changing a file, query `get_dependencies` and `analyze_impact`.
- Trace a request with `trace_frontend_to_database` and inspect its evidence.
- Ask `get_code_health` for bounded cycle groups and dependency review.
- Ask `find_dead_code` for review candidates; provide known entry files, inspect framework conventions and run project tests before removing code.

[All 29 tools, parameters, limits and opt-in Git settings](MCP_AGENT_INTEGRATION.md).

## Access and evidence policy

Core local analysis, public demos, browser/desktop workspace and local MCP do not require a DevAtlas account. An optional web identity flow supports configured Google, GitHub and email/password providers, with guest access preserved. Repository authorization and backend authorization are separate; no implicit access, write permissions or private-source upload to a DevAtlas service. MCP clients may independently send tool results to their configured AI provider, so select trusted clients/projects.

Verified resolved imports, inferred static relationships and unresolved references remain separate. No runtime tracing is implemented. Test/compile/run your own code before relying on findings.

## Verification and distribution

- [Release PR #50](https://github.com/skdevforge/dev-atlas/pull/50) includes the reviewed advanced-intelligence source and automated checks. Its experimental predecessor passed 224 tests, browser smoke, packaged CLI/MCP smoke and Windows isolated installation.
- [Build and deployment runs](https://github.com/skdevforge/dev-atlas/actions) and [Windows releases](https://github.com/skdevforge/dev-atlas/releases) show actual distribution results. A release candidate is not a published artifact until its workflow succeeds.
- Official npm publication requires the account owner's staged package approval. MCP Registry metadata must match a verified published npm version; no unapproved entry is advertised.
- The ordinary Windows release is unsigned; trusted signing is a separate protected gate. No real-account OAuth/provider consent/revocation or actual editor-host launches are claimed verified.

For historical scope, see [experimental lab provenance](EXPERIMENTAL_LAB.md), [project status](../PROJECT_STATUS.md) and [development roadmap](ROADMAP.md).
