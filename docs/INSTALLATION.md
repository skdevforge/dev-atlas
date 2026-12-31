# Install DevAtlas

DevAtlas is hosted on GitHub Pages; no separate DevAtlas hosting or account is required for local core features.

## Browser

Open https://skdevforge.github.io/dev-atlas/ and choose **Try in browser**. Projects and imported source stay in the browser's local workspace. The optional waitlist and optional provider connections remain separate.

## Windows desktop (x64)

Download [DevAtlas.Setup.0.3.8.exe](https://github.com/skdevforge/dev-atlas/releases/download/v0.3.7/DevAtlas.Setup.0.3.8.exe) from [GitHub Releases](https://github.com/skdevforge/dev-atlas/releases/tag/v0.3.8). Download the accompanying [SHA256SUMS.txt](https://github.com/skdevforge/dev-atlas/releases/download/v0.3.8/SHA256SUMS.txt) and verify the downloaded file:

```powershell
Get-FileHash .\DevAtlas.Setup.0.3.8.exe -Algorithm SHA256
```

The Windows installer is currently unsigned. SmartScreen can warn when a publisher is unknown. A matching checksum confirms integrity relative to the published checksum but does not establish publisher reputation, signing or safety. Keep Windows security enabled; if your OS or organization blocks the installer, use the browser or Node.js option instead. See [code signing readiness and independent release verification](CODE_SIGNING.md).

## Terminal — Node.js 22 or newer

The terminal distribution provides the **local web workspace and MCP server**, not Electron or native desktop-only provider flows. As of 2026-12-31, public npm is v0.3.7. Install the v0.3.8 preview below for Tree-sitter, `find_dead_code`, all 28 tools and automatic setup.

```sh
npm install -g https://skdevforge.github.io/dev-atlas/downloads/devatlas-cli-0.3.8-preview.tgz
devatlas --version
devatlas web
```

In a terminal opened inside your target project, run `devatlas setup --client all`. It generates scoped configurations for Cursor, VS Code, Claude Code and Codex. Review, approve and reload the MCP client. You can preview via `--dry-run` or choose just one client with `--client cursor`. See [client setup and capabilities](CODE_INTELLIGENCE_V038.md). For direct stdio, run `devatlas mcp "D:/YourProject"` with the absolute path.

The web server binds only to loopback (127.0.0.1:4173) and serves bundled static assets. If the port is occupied, use `devatlas web --port 4180`. Stop with Ctrl+C. MCP uses stdio and requires an explicit absolute local repository path; optional local Git history requires owner-controlled DEVATLAS_GIT_HISTORY=1. See the [MCP reference](MCP_AGENT_INTEGRATION.md).

For the older public v0.3.7 package, run with npm exec (no global installation; no new setup/dead-code tool):

```sh
npx --yes --package=@skdevforge/devatlas-cli devatlas web
```

Verify the [v0.3.8 preview archive](https://skdevforge.github.io/dev-atlas/downloads/devatlas-cli-0.3.8-preview.tgz) using its [SHA-256 checksum](https://skdevforge.github.io/dev-atlas/downloads/devatlas-cli-0.3.8-preview.tgz.sha256) before installing a downloaded copy. The [published v0.3.7 archive](https://skdevforge.github.io/dev-atlas/downloads/devatlas-cli-0.3.7.tgz) remains available for the previous CLI. Review source and dependencies before installation. Once v0.3.8 is approved and published, use `npm install -g @skdevforge/devatlas-cli@0.3.8` instead. The Windows installer and terminal distribution are separate.

## From source

```sh
git clone https://github.com/skdevforge/dev-atlas.git
cd dev-atlas
npm install
npm run dev
```

Maintainers can build the terminal archive with `npm run build` then `node scripts/package-cli.mjs` (Linux CI). The Pages workflow mirrors the exact published archive when available or serves a separately named smoke-tested preview and checksum while publication is pending. Web-only updates do not replace the contents of a published CLI version. Bump the terminal distribution version when changing its published content. Registry v0.3.7 is published; v0.3.8 needs owner-approved staging and publication. See [npm publishing](NPM_PUBLISHING.md).

### Connect a provider

In the workspace, choose **Connections** (or the Overview connection shortcut). Select **Authorize GitHub**, **Authorize Supabase**, or **Authorize Firebase**. Use a registered GitHub App device flow on Windows or a narrowly scoped, short-lived token where supported. Explicitly consent to the one-repository or one-project read. Explicit selected-repository/project authorization generates a bounded local metadata graph. The shared web graph-tools session is cleared when leaving those tools; Windows can optionally retain encrypted GitHub authorization and metadata-only graph snapshots. Supabase can show OpenAPI-exposed objects and columns, while Firebase only exposes project ID and state in this release. No shared OAuth clients, service-role keys, or automatic access to project data. Browser provider requests may need the Windows fallback if blocked by CORS.

## Account authorization

Primary account OAuth is available after the owner enables the registered providers. Manual credentials live in Advanced. See [OAuth owner setup](OAUTH_SETUP.md) for the current activation gates.
