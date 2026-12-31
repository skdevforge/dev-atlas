# DevAtlas — current implementation (v0.3.8)

**Status reviewed: 2026-12-31.** This guide describes shipped capabilities and known limitations, not future promises. See the [roadmap](ROADMAP.md) for planned work.

## Start here

| Interface | Distribution | Status |
|---|---|---|
| Web | [GitHub Pages](https://skdevforge.github.io/dev-atlas/) | v0.3.8 features deployed |
| Windows | [v0.3.8 x64 installer](https://github.com/skdevforge/dev-atlas/releases/tag/v0.3.8) | Release published; unsigned |
| Terminal / MCP | [v0.3.8 preview archive](https://skdevforge.github.io/dev-atlas/downloads/devatlas-cli-0.3.8-preview.tgz) | 28 tools and project-scoped setup |
| npm registry | [@skdevforge/devatlas-cli](https://www.npmjs.com/package/@skdevforge/devatlas-cli) | v0.3.7; v0.3.8 publication pending owner approval |

Use the [installation guide](INSTALLATION.md) for the correct distribution. Node.js 22+ is required for the terminal package. The terminal package does not install Electron. Use the [code signing guide](CODE_SIGNING.md) to verify the official Windows release without executing it.

## Core product

| Capability | Current implementation | Boundaries |
|---|---|---|
| Project and repository import | Local folders / files, public GitHub; optional separately authorized private repository selection | Browser/local/authorized scan bounds differ; unsupported files and unresolved imports remain visible |
| Code Atlas | Progressive module → folder → file navigation; separate all-files, file focus, incoming/outgoing dependency and symbol views; external manifest inventory | Explicit, resolved internal imports are verified; package declarations and unresolved imports are distinct |
| Function intelligence | Separate function/method call graph and potential caller impact | Heuristic static-name candidates; no claim of runtime dispatch |
| Full-stack Atlas | Literal JS/TS HTTP requests, Express-style routing, simple handlers/services, literal SQL objects and selected Dart/Supabase SDK references | Inferred relationships, not runtime or deployment proof; dynamic/framework wiring may be missed |
| Tree-sitter | WASM grammars for JS, JSX, TS and TSX in the local MCP index | Other adapters and browser live import remain heuristic; parser fallback is reported |
| Dead-code review | `find_dead_code` reports candidate unreachable JS/TS files, unused named exports and unreferenced top-level functions, with entry/coverage evidence | Advisory only; no source writes, no definitive safe-deletion claim, no full Knip parity |
| AI code intelligence | 28 registered read-only MCP tools; stdio; project-scoped automatic setup for four clients | Each actual host must approve/reload; separate manual client launch validation remains |
| Git intelligence | Opt-in local commit metadata, changed paths, commit comparison, architecture context and manual pre-push dry-run | Local observations, not all remote pushes; no hooks, blocking or source rewrite |
| Provider connections | Optional GitHub repository discovery and selected import; optional Supabase API-exposed schema metadata and Firebase project identity/state | Explicit read authorization, scoped metadata, no data rows, no automatic live binding; real-account tests still needed |
| Local workspace | Project Hub, notes, technology tracker, timeline, backup/restore, storage health, light/dark/auto theme | Browser/desktop data stays local; account login does not sync graphs |
| Windows persistence | Encrypted remembered GitHub authorization (opt-in) and bounded metadata-only saved graphs | Explicit export for MCP is separate; no raw source saved in those graph snapshots |

### Language coverage

The shared browser/MCP language adapters cover Dart, Python, JavaScript, TypeScript, Java, Go and Rust; JSX/TSX are included in JS/TS coverage. Supported manifests include npm, Python, Dart, Go, Cargo, Maven and Gradle. The newer local Tree-sitter and dead-code implementation is **JS/JSX/TS/TSX only**. Cross-layer analysis is limited to the specific patterns above. A supported language does not imply every framework, dependency mechanism, or runtime behavior is understood.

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

The original fixture has four inferred backend links for an illustrative API-to-SQL walkthrough. Candidate counts in upstream examples are not confirmed defects; Flask is not fully traced by the current cross-layer analyzer.

## Connect your AI coding agent

After installing the v0.3.8 CLI, open the target repository directory and run:

```sh
devatlas setup --client all
```

This prepares scoped config entries for Cursor, VS Code, Claude Code and Codex, preserving unrelated existing entries. Review and approve the server in your IDE; use `--dry-run` to preview changes. Claude Desktop and other stdio clients can use manual configuration. Local MCP is independent of the browser's index, so refresh after changes.

Typical workflows:
- Start with `get_repository_summary`, then `search_code` and `get_file`.
- Before changing a file, query `get_dependencies` and `analyze_impact`.
- Trace a request with `trace_frontend_to_database` and inspect its evidence.
- Ask `find_dead_code` for review candidates; provide known entry files, inspect framework conventions and run project tests before removing code.

[All 28 tools, parameters, limits and opt-in Git settings](MCP_AGENT_INTEGRATION.md).

## Access and evidence policy

Core local analysis, public demos, browser/desktop workspace and local MCP do not require a DevAtlas account. An optional web identity flow supports configured Google, GitHub and email/password providers, with guest access preserved. Repository authorization and backend authorization are separate; no implicit access, write permissions or private-source upload to a DevAtlas service. MCP clients may independently send tool results to their configured AI provider, so select trusted clients/projects.

Verified resolved imports, inferred static relationships and unresolved references remain separate. No runtime tracing is implemented. Test/compile/run your own code before relying on findings.

## Verification and distribution

- [Feature PR #46](https://github.com/skdevforge/dev-atlas/pull/46): 214/214 tests, type check, production build, packaged CLI stdio handshake and browser snapshot smoke checks.
- [Windows release workflow](https://github.com/skdevforge/dev-atlas/actions/runs/52531323075): tests, installer packaging, isolated Windows install and smoke test, checksum and publication succeeded. Its [build log](https://github.com/skdevforge/dev-atlas/actions/runs/52531323075/job/162525347259) explicitly reports signing skipped for the installer because no code signing certificate is configured.
- [Successful Pages deploy](https://github.com/skdevforge/dev-atlas/actions/runs/52532425912): build and deployment succeeded. Public npm registry remains v0.3.7 as of 2026-12-31.
- Actual IDE host launches, real-account OAuth/provider consent/revocation and broader real-device accessibility/performance testing remain manually unverified.

For deeper technical history, see [project status (historical records)](../PROJECT_STATUS.md) and [development roadmap](ROADMAP.md).
