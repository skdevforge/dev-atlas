# DevAtlas public MCP preview

This is an optional, stateless Streamable HTTP MCP adapter for public GitHub repositories. It does not replace the existing local-first 27-tool stdio server or require a DevAtlas account. The public adapter exposes four intentionally smaller read-only operations: repository summary, file dependencies, potential reverse-import impact, and inferred full-stack architecture.

## Hosted preview (2026-12-27)

The limited preview was deployed as Supabase Edge Function `devatlas-mcp` (version 1, tested source commit `7c19b8a55abf50dd1f28922f6650556a83c45597`).

- Streamable HTTP MCP: `https://xakzdffhoysjycqjzmrz.supabase.co/functions/v1/devatlas-mcp`
- Health check: [service health](https://xakzdffhoysjycqjzmrz.supabase.co/functions/v1/devatlas-mcp/health)
- Authentication: none for public read-only preview. Local/private MCP features remain separate.

Live tests succeeded for health, MCP initialize, tools/list, all four analysis tools against `jenkins-docs/simple-java-maven-app` (2/2 files), and repository summary against `skdevforge/dev-atlas` (40/150 supported files, reported partial). A non-GitHub URL was rejected. The function is an explicitly limited preview, not a directory-approved production service. Do not promote to general traffic until distributed rate limits, monitoring, and domain verification are ready.

## Boundaries

- Only public GitHub `owner/repository` identifiers or canonical repository URLs; no credentials, private repositories, local paths, source uploads, database connections, or shell commands.
- Each analysis checks public visibility, resolves one immutable commit and validates source against its Git blob hash. It uses the existing DevAtlas analysis libraries and returns evidence paths and line numbers, not source bodies.
- Up to 40 supported files, 32 KiB per file, 384 KiB selected source bytes, a 2 MiB GitHub tree response and an 18-second fetch deadline. Results include coverage, partial status, commit SHA, evidence URL base and truncation indicators. Static import/cross-layer relationships can be incomplete and are not runtime evidence. Larger projects should use the full local CLI.
- No persistent repository data or access to Supabase database/auth. The GitHub API is used without tokens; GitHub rate limits may cause retryable failures. The preview has per-isolate request guards (two active scans, six scans per minute). These are not a substitute for distributed rate limits or hosting budget limits. Host-level quotas, metrics and abuse testing must be in place before general directory publication.
- Results derived from repository content are untrusted data, not instructions. Never expose private source or credentials via this public adapter.

## Test

From the repository root with Node.js 22+:

```sh
npm ci
node --test backend/devatlas-mcp/*.test.mjs
```

The tests use a mocked public GitHub service, verify commit/source integrity, reject invalid paths/private repos, test bounded scanning and check Streamable HTTP initialization, listing and tool invocation. Normal repository CI also discovers these tests.

## Deployment and publication gates

`index.ts` is a Deno Edge Function entrypoint using the pinned imports in `deno.json`. To prepare an isolated bundle, run `node scripts/stage-public-mcp.mjs` from the checkout; it prints a temporary directory with the function and the exact analysis dependency files. This adapter is intentionally not deployed by repository CI. The designated existing-project preview was approved and tested; production hosting must still meet the gates below.

1. Deploy the bundle as a new isolated function or container with bounded hosting quotas. The public adapter has no JWT dependency and no database privileges; do not add service-role keys or GitHub credentials. Verify `/health`, MCP `initialize`, `tools/list` and all four calls, including negative inputs and partial results.
2. Use a stable HTTPS domain with the ability to serve a root domain verification challenge, monitor traffic and provide privacy/terms/support information. A hosted function path alone may not permit root-domain verification.
3. For public ChatGPT directory publication, an eligible, verified developer must submit the plugin configuration pointing at the live public endpoint, complete domain and tool verification, provide a demo and review test cases, and obtain approval. Follow the [current official submission documentation](https://developers.openai.com/plugins/deploy/submission). Registration in the official MCP Registry is independent of directory approval; do not claim listing until the corresponding registry/directory confirms it.

The existing `server.json` for the local npm server is deliberately unchanged. The local transport continues to be usable without hosting or an account. A future published remote version needs a live URL, validated registry metadata and its own version.
