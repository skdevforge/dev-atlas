# DevAtlas 0.3.8 — quick setup and dead-code candidates

The next DevAtlas CLI release requires Node.js 22+ and npm. After the 0.3.8 package is published, install once:

```sh
npm install -g @skdevforge/devatlas-cli@0.3.8
cd /path/to/your/repository
devatlas setup all
```

Or, before publication, clone this branch, run `npm ci` and use `node /absolute/path/to/dev-atlas/cli/devatlas.mjs setup all --repo .` from the target project. Keep that checkout in a stable location.

| Client | One command | Workspace config |
|---|---|---|
| Cursor | `devatlas setup cursor` | .cursor/mcp.json |
| VS Code | `devatlas setup vscode` | .vscode/mcp.json |
| Claude Code | `devatlas setup claude` | .mcp.json |
| Gemini CLI | `devatlas setup gemini` | .gemini/settings.json |
| All four | `devatlas setup all` | all four files |

Use `--repo "/absolute/path with spaces"` from another directory, `--dry-run` to preview, and `--replace` only to replace an existing DevAtlas entry. The writer merges strict JSON, keeps unrelated entries, backs up existing configs, refuses symlinks/invalid JSON, and never adds tokens. Do not commit machine-specific configs or backups. Reload the editor, review the local process and approve it through the client's normal trust prompt. A stable installed CLI is required; an ephemeral npx cache is intentionally not written to configuration.

For Codex CLI, register the installed command using its native MCP command (from the project directory; use an absolute repository path):

```sh
codex mcp add devatlas -- devatlas mcp /absolute/path/to/repository
```

On Windows, if resolving the npm command shim fails, use the installed Node executable and absolute `cli/devatlas.mjs` path as displayed in DevAtlas's manual configuration generator. For Claude Desktop and Windsurf, copy the stdio configuration from the UI and merge it into the client's own configuration. These clients were not automatically written by setup.

## find_dead_code

Call the read-only MCP tool:

```json
{"entry_points":["src/main.ts"],"limit":100}
```

Or omit both arguments for conventional and manifest entry discovery. Tree-sitter WASM parses JavaScript, TypeScript, JSX and TSX into syntax trees; no repository code executes. The parser adapter also supports several other grammar types, but the dead-code analysis is deliberately JS/TS only. Reports include candidate paths, line numbers, reasons, parser coverage, partial analysis flags and blockers.

- Unused file: no static path from discovered/supplied roots.
- Unused function: non-exported top-level declaration with no other same-name syntax identifier.
- Unused export: named declaration in a private package with no other indexed identifier occurrence, when reachability analysis is not blocked.

A conservative original implementation inspired by [Knip's entry-based reachability approach](https://knip.dev/explanations/how-knip-works), not a Knip port or replacement. Frameworks, aliases, reflection, dynamic imports, generated code, unusual entry points and unindexed languages can hide usage. Detected blockers suppress file/export findings. Review every result manually; DevAtlas never deletes files. Refresh the repository index after edits.

## Quick public showcase

DevAtlas Instant provides six public repository shortcuts, a local sample and a backend trace summary with source paths, line numbers, and inferred/verified evidence. Each click analyzes one public snapshot using bounded browser-side analysis; results are not precomputed or guaranteed comprehensive. GitHub rate limits and partial scans are visible. No backend provider connection or deployment validation is implied. Tree-sitter currently runs in the local CLI/MCP, not the public browser scanner.
