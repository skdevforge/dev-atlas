# DevAtlas Instant

Instant is a public-repository preview on the existing GitHub Pages landing page. The advanced workspace and MCP server remain unchanged.

## Usage

1. Visit [DevAtlas Instant](https://skdevforge.github.io/dev-atlas/#instant).
2. Enter an HTTPS GitHub repository URL (or `owner/repo`) and select **Generate graph**.
3. Explore the module overview, all imported files, and file focus. Arrows represent statically resolved imports; layer colors are source-evidence classifications.
4. Export the complete imported module overview as a PNG or copy the public snapshot link or its README Markdown form.

The bundled task-app example runs the same analyzer on seven local example files without a GitHub request. It is not a real hosted repository, and sharing by public commit is disabled for the example. The example can be exported as a labeled PNG.

## Scope and reliability

Instant resolves the public repository's default branch to a commit, reads the corresponding Git tree, then requests supported raw public files by immutable commit SHA. It verifies the Git blob SHA and size before analysis. The browser worker is terminated on cancel, navigation, or timeout (120 seconds). It does not execute repository code.

Limits: 200 supported files including manifests, 512 KiB per source file, 10 MiB of source per scan, and the existing graph snapshot caps. Ignored/generated folders, symlinks, credential-like filenames and unsupported extensions aren't imported. Truncated trees, skipped supported files, and analyzer caps are marked partial. There is no assertion that a complete graph captures runtime behavior. Use the workspace's local folder import for larger repositories or rate-limit recovery. GitHub's unauthenticated API, network access, and availability of the public commit can affect reproducibility. No GitHub authentication is requested by Instant.

Sharing the public link sends no data to a DevAtlas backend. It contains the public owner/repo and commit hash and prefills the form; recipients explicitly run a new scan. It embeds no graph/source, token, or private repo information. The generated PNG includes repository identity, commit, imported module labels and counts. Only share images whose contents you intend to disclose. No graph is stored automatically by Instant. Private repositories stay within the existing explicitly authorized workspace flow; this feature does not change account or provider access policies.

## Tests

- `node --test tests/publicInstantGraph.test.mjs`: parsing, share pin, public-only read, blob validation, partial scan, rate limit, cancellation, computed example.
- `npm run build && node scripts/smoke-instant.mjs`: production-bundle browser smoke test with intercepted public GitHub API/RAW responses. GitHub CI runs this alongside existing workspace tests. To use a local installed Chromium, set `CHROMIUM_EXECUTABLE` to its executable path.

Live unauthenticated GitHub access and UI on actual mobile/Windows hardware are manual checks, not proven by mocked tests. This feature uses the existing static hosting; no database, new hosting or credentials are required.
