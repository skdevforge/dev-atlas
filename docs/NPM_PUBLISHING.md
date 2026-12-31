# Public npm registry publishing
The public [@skdevforge/devatlas-cli](https://www.npmjs.com/package/@skdevforge/devatlas-cli) package is live. The registry latest-version response confirmed v0.3.7 on 2026-12-25 following [successful staging](https://github.com/skdevforge/dev-atlas/actions/runs/51787379477) and owner approval. The versioned GitHub Pages archive remains an alternative. The v0.3.9 source uses owner-approved staging. The installation page detects the public version and offers a separate verified preview until approval.

## First package
1. The account owner creates a free npm account, enables 2FA, and confirms that they control the `skdevforge` scope. The planned package is `@skdevforge/devatlas-cli`. If that scope is unavailable, change the package name before staging and update these instructions.
2. In npm account settings, create a granular access token limited to the owned scope, with package read/write **stage only** access, a short expiry and no 2FA bypass. Never share the token in chat or commit it.
3. In the DevAtlas repository's Actions secrets, add `NPM_STAGE_TOKEN`. A stable version change on main triggers **Stage DevAtlas CLI on npm**; the owner can also run it manually. Already published versions are skipped. It installs dependencies, tests, builds, packages, runs the real CLI/MCP smoke test, performs a dry run and stages the exact archive.
4. In npm's Staged Packages, review the package and approve using 2FA. Verify the new version and install from a clean environment.
5. Only after confirmation, advertise the registry installation command:
   ```sh
   npm install -g @skdevforge/devatlas-cli
   devatlas web
   ```

The workflow automatically stages new stable main versions but never approves or publishes them itself; staging does not make the package contents public before owner approval. After first publication, consider configuring an npm trusted publisher for this repository and workflow instead of using a token. See the official [staged publishing](https://docs.npmjs.com/staged-publishing/) and [trusted publishing](https://docs.npmjs.com/trusted-publishers/) guides.

The web/CLI v0.3.9 preview and Windows v0.3.9 installer are separate distributions. Pages mirrors the exact published npm package when available, or serves a separately named verified preview before owner approval. No Windows release is created by this workflow. After approving v0.3.9, verify it directly from npm, then rerun Pages and MCP Registry. See [current implementation](IMPLEMENTATION.md).
