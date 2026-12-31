# Historical DevAtlas experimental lab — v0.3.9-lab.2

> Archived provenance: the experimental source was prepared for promotion to stable v0.3.9. The instructions and release restrictions below describe the former lab state; for current installation and capabilities use [implementation](IMPLEMENTATION.md) and [installation](INSTALLATION.md).

Branch: `feat/advanced-intelligence-lab`. Base: main commit `6feb058014fee8d381ebbf392529c3b60e52bd57` (released v0.3.8 and current documentation). **Do not merge, tag, deploy Pages or publish this lab.** Existing public Windows v0.3.8 remains unsigned; public npm version remains independent of this lab. Experimental artifacts use a distinct prerelease version; the landing page continues linking to the existing public artifacts and labels the lab explicitly.

## Implemented in the lab

- WASM Tree-sitter declaration indexing for 16 language families: JavaScript, TypeScript, Python, Dart, Java, Go, Rust, C, C++, C#, Kotlin, Swift, PHP, Ruby, Lua and Bash. Local MCP isolates each grammar in a child process; browser Code Atlas uses a lazy, grammar-specific worker. Existing languages retain lexical fallback; new-language syntax failures retain file metadata without inventing symbols. Import support is compiler-independent: JS/TS literal AST imports, original lexical adapters, and narrow explicit local path include/require/source evidence for C/C++, PHP, Ruby and Bash. Other new languages provide declaration and file indexing, not complete namespace/package resolution.
- Cache successful syntax metadata by repository path, content SHA-256 and grammar between refreshes in the same process. Changed/deleted files invalidate or disappear; no persistent source cache and no stale file-size/mtime shortcut.
- `get_code_health` (29th local MCP tool): bounded strongly connected groups of **verified indexed import** edges, parser coverage per language, and potential unobserved direct npm dependencies. Dependency review only supports a single root package with complete JS/TS syntax coverage, no dynamic imports or workspaces. Optional/peer/bundled/dev dependencies are not reported as unused. It cannot prove a dependency is unused or a cycle causes runtime breakage. No automatic edits or uninstalls.
- Existing `find_dead_code` continues to analyze only JS/TS. Other language declarations do not create false dead-code candidates.
- Local MCP cross-layer graph recognizes direct top-level Flask/FastAPI constructor assignments and literal decorators; exact client method/path matches link to route and handler candidates. Duplicate paths remain unresolved. Dynamic URLs, path parameters, aliases, route mounting, Python services/ORM/database paths and historical commit tracing are not implemented by this addition. Public repository imports in Code Atlas use the browser AST; authorized GitHub snapshots still use their bounded lexical graph scanner. Browser local Full-stack Atlas also recognizes direct Flask/FastAPI literal routes through the WASM worker.
- Release checks reject malformed artifacts and incorrect hashes, unexpected package identity/entries, lab versions in production staging, unsigned installers at a required-signature gate, and mismatched publisher identities.

- Local raster GitHub, Supabase and Firebase marks (from [Simple Icons](https://github.com/simple-icons/simple-icons), CC0 icon collection; trademarks belong to their owners), original Code Atlas/Full-stack Atlas icons, visually identified providers and language list. Local account sessions already persist/refresh via Supabase SDK; restoration status is visible. Navigate across workspace tools without dropping an open GitHub authorization or graph. Desktop GitHub remembered authorization remains optional and OS-encrypted. Backend OAuth tokens can be reused for another authorized project until expiry while the pane remains mounted; manual tokens are discarded. Explicit disconnect, sign-out and provider expiry/revocation continue to work. No provider refresh tokens are stored in browser localStorage. Choose guest at any time; core analysis needs no account.

## Try the source or packaged CLI

Node.js 22+ and npm. From this branch:

```sh
npm ci
npm test
npm run build
node scripts/package-cli.mjs
node scripts/check-npm-release.mjs dist/downloads/devatlas-cli-0.3.9-lab.2.tgz 0.3.9-lab.2 lab
```

The successful Build workflow retains the experimental CLI archive and SHA-256 manifest. Verify its checksum, then install from the downloaded archive if desired (not npm registry):

```sh
npm install -g ./devatlas-cli-0.3.9-lab.2.tgz
devatlas --version
devatlas setup --client all
```

Run setup in a disposable test repository; reload/approve in your MCP client. The CLI replaces any prior globally installed DevAtlas CLI, so use a dedicated npm prefix if keeping both. Use `--dry-run` to preview editor configuration. Ask the agent for `get_code_health`, `get_repository_summary`, `find_dead_code` and `get_api_backend_mapping` results. Check evidence and run tests before modifying code. No DevAtlas sign-in needed.

## Windows signing lab (requires authorized, trusted signing identity)

The ordinary Windows PR build packages and smoke-tests an **unsigned lab installer** and confirms it cannot pass the strict signature gate. No public release is published from this branch. The existing Windows Desktop Release workflow on the lab ref has a manual `sign_lab` option that calls the signing-only workflow. If branch-specific inputs are not available in the GitHub UI, the maintainer must use the existing workflow dispatch with the branch ref; the separately called workflow is not a public release workflow.

Only an eligible authorized maintainer with a genuine approved code-signing identity may enable the protected `devatlas-windows-signing-lab` environment. Configure environment branch restrictions and required reviewers before providing any credentials. The lab supports the installed electron-builder version's standard `WIN_CSC_LINK` / `WIN_CSC_KEY_PASSWORD` signing credential path if the signing provider permits it; a hardware-backed/cloud-only provider requires a separate compatible approved integration. Keep keys entirely out of source, logs, commits, public artifacts and chat. The environment variable `DEVATLAS_EXPECTED_PUBLISHER` must contain the independently confirmed exact certificate subject. No test certificate is installed as trusted.

The signed workflow sets forceCodeSigning, verifies both installer and installed executable signatures, exact publisher and trusted timestamp, computes checksum **after** signing, smoke-tests the signed bytes, then retains a lab artifact only. It fails closed if credentials or the expected signature are missing. Real signing and Windows reputation are not established until this runs with a trusted identity. Do not disable SmartScreen or trust an arbitrary root.

## Official npm v0.3.8 publication (separate, owner approval)

The user's requested stable v0.3.8 publication is **not** the experimental package. The stable package must come from the existing reviewed main branch, not this lab. The [existing main-only staging workflow](https://github.com/skdevforge/dev-atlas/actions/workflows/npm-stage.yml) builds, checks and stages the intended version for eligible authorized npm owner approval. The owner must review and approve via npm's official staged-package/2FA process; no token or OTP belongs in chat. Then verify the published registry version and exact archive before syncing the Pages and MCP registries. This lab only adds a non-uploading npm dry-run and stricter preflight to its own branch; it does not implicitly stage or approve the stable package. Published versions remain immutable. See [official npm staging documentation](https://docs.npmjs.com/staged-publishing/).

## Remaining work

Real editor launches, trusted-provider signing, official npm publication and live OAuth/provider tests are external/manual gates. Full framework-aware dead-code/dependency analysis, compiler-grade symbol resolution, Python DB tracing and continuous Git/runtime analysis remain future work. Keep all lab changes isolated until review.
