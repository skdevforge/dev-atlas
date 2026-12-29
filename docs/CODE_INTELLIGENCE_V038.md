# DevAtlas v0.3.8 candidate — code intelligence and first impression

## What changed
- Local MCP scanner parses JS/JSX/TS/TSX with the WASM Tree-sitter runtime and language grammars. It extracts declarations, multiline literal imports and named import/export references without executing source. Unsupported languages and failed parses continue using existing heuristic adapters. The browser's live-import analyzer is still heuristic; public example metadata is generated with the local scanner.
- New read-only MCP tool `find_dead_code` accepts optional `entry_files` (up to 100 indexed JS/TS paths) and `limit` (1–500, default 100). It reports entry-root reachability, unused named exports and unreferenced top-level functions with file/line evidence and parser coverage. No code is removed. This is an independent implementation inspired by [Knip's entry-based reachability analysis](https://knip.dev/explanations/how-knip-works); it does not embed Knip or claim its framework coverage.
- The entry convention and manifest scan are conservative; package main/module/types/bin/exports, typical entry/config/test/route files and explicit entries are protected. Unknown aliases, runtime dispatch, framework discovery, unsupported languages and truncated scans can produce false positives or missed candidates. Review results manually.
- Public examples are pinned local scans of open repositories plus an original source fixture. All assets contain file/line/graph metadata, not copied source bodies, API tokens, databases or runtime results. Reproduce by cloning each target at the indicated commit and running `node scripts/generate-public-examples.mjs <parent-directory>`.

| Repository | Pinned commit |
|---|---|
| [Express](https://github.com/expressjs/express/tree/2b40687138943154feb41dbf378b3c795db54c72) | 2b406871 |
| [Flask](https://github.com/pallets/flask/tree/49943b5a94413a530761350f04e896f76e8d620e) | 49943b5a |
| [Supabase JS](https://github.com/supabase/supabase-js/tree/1da566e46d0b8ce442c17ae16b88c1afbb805cfb) | 1da566e4 |
| [TakeNote](https://github.com/taniarascia/takenote/tree/e0eddbb9a21ae4cf4c4c7c183f29cfd666e08331) | e0eddbb9 |
| Original walkthrough | `examples/full-stack` (illustrative static API → SQL path; not a runnable app) |

The backend analyzer only supports documented JS/TS/Dart/SQL patterns; Flask's Python architecture is not fully traced. Missing matches remain unresolved. Public example candidate counts are not definitive defects in the upstream repositories.

## One-command MCP setup
After installing the **v0.3.8 or newer** CLI with Node.js 22+ and npm, open the project folder in a terminal. If registry publication is pending, the Pages preview has the same 28 tools and setup command. Install from the checksum-verified [preview archive](https://skdevforge.github.io/dev-atlas/downloads/devatlas-cli-0.3.8-preview.tgz) while it is offered on the landing page:

```sh
npm install -g https://skdevforge.github.io/dev-atlas/downloads/devatlas-cli-0.3.8-preview.tgz
```

Once published to npm:

```sh
npm install -g @skdevforge/devatlas-cli@0.3.8
devatlas setup --client all
```

Use `devatlas setup --client cursor`, `vscode`, `claude-code`, or `codex` for a single client. `--repo <folder>` chooses a different local project; `--dry-run` previews without creating files. `--force` replaces only an existing DevAtlas JSON entry (Codex TOML conflicts require manual editing). All other existing entries are preserved; invalid JSON/JSONC or TOML, symlinks and conflicts are rejected rather than overwritten. Codex requires a trusted project. Review/approve the server and reload the client. Do not commit machine-specific configurations containing absolute paths. Install globally rather than from an ephemeral npx cache; the generated entry uses the installed Node and CLI paths.

| Client | Project config |
|---|---|
| Cursor | `.cursor/mcp.json` |
| VS Code | `.vscode/mcp.json` (local/legacy config); `.mcp.json` for compatible Copilot clients |
| Claude Code | `.mcp.json` |
| Codex CLI / IDE | `.codex/config.toml` |

For Claude Desktop and other stdio MCP clients, use the manual Connections → MCP generator and merge its `mcpServers` entry into the client's documented local config. Client-specific approval and actual launch must still be verified on the user's machine. Never share a server that gives an agent access to private source unless its privacy settings are appropriate.

## Release order
0.3.8 is a candidate until published. The current public 0.3.7 CLI still has 27 tools and does not implement setup. Merge only after CI review, run the **Stage DevAtlas CLI on npm** workflow, approve its staged package with owner 2FA, verify registry version 0.3.8, then rerun Pages deployment and MCP Registry workflows. Pages deploys the independently built website even if npm publication is pending, serves a separately named preview package only after packaged CLI smoke tests, and keeps the immutable stable registry archive. When the registry version becomes public, rerun Pages to switch to the verified published archive. The Windows download remains on the previous release until a new asset exists. Windows release CI builds the separate installer. Do not overwrite v0.3.7 artifacts.
