# Package release rules

Rules every change in this flow keeps. Decisions they rest on: [SPEC.md](SPEC.md).

## Publishing

- PR-1: Packages are published only by the release workflow on `main`
  (D4). No `npm publish`, `pnpm publish` or `changeset publish` from a
  developer machine; no publish step in any other workflow.
- PR-2: Each published package keeps `publishConfig.registry`
  `https://npm.pkg.github.com` (D1); the root `package.json` keeps
  `"private": true`. A new package under `packages/` gets the same fields
  (criterion 1) before its first release.
- PR-3: The `files` field of a package lists only what consumers need
  (`dist`); every `exports` target is built into it (criterion 3).

## Versioning

- PR-4: Every change to what a package ships (sources, exports, styles,
  dependencies, peer ranges) comes with a changeset for that package. Docs,
  tests and repo tooling alone need none.
- PR-5: Versions and package `CHANGELOG.md` files change only through
  `changeset version` (the release pull request), never by hand.

## Workflow security

- PR-6: Only the built-in `GITHUB_TOKEN`; no personal access token or added
  secret. Workflow-level `permissions: {}`; each job asks for the fewest
  scopes it needs (D6).
- PR-7: Every action is pinned to a full commit SHA with its version in a
  comment; no `@main` or tag-only references.
- PR-8: No token or `.npmrc` content is printed to the log; no
  `pull_request_target` trigger and no step that runs code from a fork with
  write permissions.
