---
flow: package-release
summary: Version the workspace packages with changesets and publish them to the GitHub Packages npm registry from a GitHub Actions release workflow
replaces:
---
# Package release

## Objective

Every package under `packages/` (today `base-config` and `form-commons`) is
published to the GitHub Packages npm registry (`npm.pkg.github.com`) of the
repository `hungnh1812dev/abyss-packages`, so other projects install it with
a version range instead of copying the code. Versions are managed with
changesets, one version per package. Publishing happens only from GitHub
Actions, never from a developer machine.

Users of this flow:

- **Maintainer:** adds a changeset with each package change, merges
  `develop` into `main`, reviews and merges the release pull request.
- **Consumer project:** installs a published package from GitHub Packages.

Out of scope: publishing to npmjs.com, container images (GHCR images), a
pull-request CI workflow for `develop`, prereleases (`changeset pre`),
snapshot releases, and automatic merge of `main` back into `develop` (see
D7).

## Branches

- `develop` is the default branch; feature branches merge into it, each with
  its changeset files.
- `main` is the release branch; it receives `develop` and the release pull
  request. Only the release workflow publishes, and only from `main`.

## Decisions

**D1 Registry.** Packages are published to the GitHub Packages npm registry
`https://npm.pkg.github.com` and linked to the repository
`hungnh1812dev/abyss-packages` through each package's `repository` field
(URL of that repository, `directory` set to the package folder). The
registry is set per package in `publishConfig.registry`, so a publish can
never reach npmjs.com.

**D2 Package scope.** The packages are published as
`@hungnh1812dev/base-config` and `@hungnh1812dev/form-commons` (decided by the
user, 2026-12-02). GitHub Packages accepts an npm package only when its scope
is the name of the account that owns the repository, here `hungnh1812dev`.
No other scope names these packages anywhere in the repository.

**D3 Versioning.** `@changesets/cli` manages versions, each package on its
own version (no `fixed` or `linked` groups). `.changeset/config.json`:
`baseBranch` `develop` (where changesets are added), `access` `restricted`
(the GitHub package follows the repository's visibility), `changelog`
`@changesets/cli/changelog` (no extra dependency, no token), the root
workspace package never versioned or published. Each package keeps its
`CHANGELOG.md`, written by `changeset version`. The first release publishes
the versions now in the manifests (`0.1.0`) without a changeset, because
`changeset publish` publishes every version not yet in the registry.

**D4 Release workflow.** One workflow, `.github/workflows/release.yml`,
runs on every push to `main` (and by hand, `workflow_dispatch`, on `main`
only). It uses `changesets/action`:

- pending changeset files on `main` → it opens or updates the release pull
  request (branch `changeset-release/main`, title `Version Packages`) that
  runs `changeset version`;
- no pending changeset (the release pull request was just merged, or on the
  first run) → it runs the root `release` script: `changeset publish` behind a
  CI-only guard (exits non-zero unless `CI` or `GITHUB_ACTIONS` is set, so a
  developer machine cannot publish), which publishes every package whose version is not in the registry and creates
  the git tags `<package name>@<version>`, and the action creates one GitHub
  release per published package.

These tags and GitHub releases are the only release tags of the packages;
the repository's `release-tag` skill does not tag or release them (decided
by the user, 2026-12-02).

**D5 Quality gate before publish.** The release job installs with the frozen
lockfile, then runs the root `build`, `lint`, `typecheck` and `test` scripts
before the changesets step. Any failure stops the run: nothing is versioned
or published. The root `test` script runs `turbo run test` (every package's
`test` script).

**D6 Credentials and permissions.** The workflow uses only the built-in
`GITHUB_TOKEN`; no personal access token, no repository secret. Workflow
level permissions are empty; the release job alone gets `contents: write`
(tags, release branch, GitHub releases), `pull-requests: write` (release
pull request) and `packages: write` (publish). The registry token reaches
npm only through the `.npmrc` that `actions/setup-node` writes
(`registry-url`, `scope` from D2, `NODE_AUTH_TOKEN`). Every third-party
action is pinned to a full commit SHA, with the version in a comment. One
release run at a time per branch (`concurrency`, no cancel of a running
publish).

**D7 Back-merge after a release.** After each release (the release pull
request merged and published), the maintainer merges `main` into `develop`
by hand, so `develop` has the new versions and changelogs before the next
release; skipping it makes the next release pull request conflict. No
workflow automates it (decided by the user, 2026-12-02). The root `README.md`
holds the step.

**D8 Toolchain in CI.** Node comes from `.nvmrc` (`node-version-file`).
pnpm is 12.25.1 or later, taken from `devEngines.packageManager` in the root
`package.json`, the only place the version is set; the workflow holds no
second version literal for either tool.

## Acceptance criteria

1. Each published package's `package.json` has the D2 scope in its name, no
   `"private": true`, `publishConfig.registry`
   `https://npm.pkg.github.com`, the `repository` field of D1, and
   `license` `AGPL-3.0-only` (the root `LICENSE`). The root `package.json`
   stays `"private": true`.
2. No file in the repository (manifests, configs, sources, READMEs, scripts,
   lockfile) names these packages with any scope other
   than D2 (no `@abyss/` or `@abyss-packages/` left); `pnpm install`, `pnpm build`, `pnpm lint`,
   `pnpm typecheck`, `pnpm test` and `pnpm format:check` pass.
3. `pnpm pack` of each package holds `package.json`, `README.md` and the
   built `dist/` only (plus `CHANGELOG.md` once written); every `exports`
   target is inside the tarball; the packed `package.json` shows the D1
   registry and no `workspace:` range.
4. `pnpm changeset` creates a changeset that names the packages chosen;
   `pnpm changeset status` lists the pending bumps; `pnpm changeset version`
   bumps only the packages named, each on its own version, and writes their
   `CHANGELOG.md` (checked in a scratch copy, not committed).
5. `.github/workflows/release.yml` runs on push to `main` and on
   `workflow_dispatch` limited to `main`, follows D4, D5, D6 and D8, and
   passes a workflow lint (`actionlint` when available, else a YAML parse and
   the review of D6).
6. After the user merges it to `main` (manual check on GitHub, outside the
   checklist): the first run publishes `0.1.0` of each package to GitHub
   Packages, linked to the repository; a later merge with a changeset opens
   the `Version Packages` pull request; merging that pull request publishes
   the bumped packages and creates their tags and GitHub releases.
7. The root `README.md` (new) explains: adding a changeset, the release
   steps of D4, D7's back-merge, the one-time repository settings below, and
   how a consumer project installs the packages (`.npmrc` scope line for the
   registry and a token with `read:packages`). Each package README shows its
   install command with the D2 name.

## One-time repository settings (user, on GitHub)

- Settings → Actions → General → Workflow permissions: allow GitHub Actions
  to create and approve pull requests (needed for the release pull request).
- A `main` branch exists; branch protection on `main` must let the
  `GITHUB_TOKEN` push the `changeset-release/main` branch and tags.
- Pull requests opened by `GITHUB_TOKEN` do not trigger other workflows; the
  release pull request is checked by the quality gate of D5 when it is
  merged, not when it is opened.

## Verification

Tier 1 only (no stack, no e2e): the root commands of criterion 2, `pnpm pack`
inspection, the changesets commands in a scratch copy, and the workflow lint
and review. qc runs these tier 1 CLI checks; security-qc reviews REL-2, REL-3 and
REL-4 statically (permissions, pinning, token handling). No browser, e2e or
stack check applies. Criterion 6 is the user's check on GitHub after the
merge.
