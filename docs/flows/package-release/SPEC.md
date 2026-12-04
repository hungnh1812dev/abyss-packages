---
flow: package-release
summary: Version the workspace packages with changesets and publish each one to the GitHub Packages npm registry from a GitHub Actions workflow started by a pushed release tag
replaces:
---
# Package release

## Objective

Every package under `packages/` (today `base-config` and `form-commons`) is
published to the GitHub Packages npm registry (`npm.pkg.github.com`) of the
repository `hungnh1812dev/abyss-packages`, so other projects install it with
a version range instead of copying the code. Versions are managed with
changesets, one version per package. Publishing happens only from GitHub
Actions, started by a release tag the maintainer pushes, never from a
developer machine.

Users of this flow:

- **Maintainer:** adds a changeset with each package change, merges
  `develop` into `main`, reviews and merges the release pull request, then
  creates and pushes one release tag per package to publish.
- **Consumer project:** installs a published package from GitHub Packages.

Out of scope: publishing to npmjs.com, container images (GHCR images), a
pull-request CI workflow for `develop`, prereleases (`changeset pre`),
snapshot releases, a workflow that creates release tags, and automatic merge
of `main` back into `develop` (see D7).

## Branches

- `develop` is the default branch; feature branches merge into it, each with
  its changeset files.
- `main` is the release branch; it receives `develop` and the release pull
  request. Only the release workflow publishes, and only a version whose
  release tag points at a commit on `main` (D9).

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
the versions now in the manifests (`0.1.0`) without a changeset: the
maintainer pushes the tags `base-config@0.1.0`, then `form-commons@0.1.0`
(D9).

**D4 Workflows and triggers.** Two workflows, neither runs by hand (no
`workflow_dispatch`; decided by the user, 2026-12-02):

- **Version workflow**, `.github/workflows/version-packages.yml`, on every
  push to `main`. It runs `changesets/action` with `version` only (no
  `publish` input), so it never publishes: with pending changeset files on
  `main` it opens or updates the release pull request (branch
  `changeset-release/main`, title `Version Packages`) that runs
  `changeset version`; with none it does nothing. The release pull request
  stays on `main` (decided by the user, 2026-12-02).
- **Release workflow**, `.github/workflows/release.yml`, only on a push of a
  tag matching `*@*` (no branch push, no other event; decided by the user,
  2026-12-02). It runs the quality gate (D5), then the root `release` script
  for that tag (D9), which publishes that one package and creates its GitHub
  release.

Release tags are per package, `<pkg>@<version>`: `<pkg>` is the package
name without its scope (the folder name under `packages/`, e.g.
`base-config`), `<version>` is `x.y.z` (e.g. `base-config@0.2.0`). The
maintainer creates and pushes each tag by hand on `main`, after the release
pull request that set that version is merged (decided by the user,
2026-12-02). Neither changesets nor any workflow creates tags
(`changeset publish` is not used), and the repository's `release-tag` skill
does not tag or release these packages: it is built for `v*` repo tags and
app tags through a `scripts/release.sh` that this repository does not have.

GitHub starts no workflow for tags pushed more than three at a time in one
push, so tags are pushed one per `git push`.

**D5 Quality gate before publish.** The release job installs with the frozen
lockfile, then runs the root `build`, `lint`, `typecheck` and `test` scripts
on the tagged commit before the `release` script. Any failure stops the run:
nothing is published. The root `test` script runs `turbo run test` (every
package's `test` script). The version workflow runs no gate; the release pull
request is gated when its version is tagged.

**D6 Credentials and permissions.** Both workflows use only the built-in
`GITHUB_TOKEN`; no personal access token, no repository secret. Workflow
level permissions are empty in both. The version job alone gets
`contents: write` (release branch) and `pull-requests: write` (release pull
request); the release job alone gets `contents: write` (GitHub release) and
`packages: write` (publish). The registry token reaches npm only through the
`.npmrc` that `actions/setup-node` writes (`registry-url`, `scope` from D2,
`NODE_AUTH_TOKEN`); the `gh` CLI gets it as `GH_TOKEN`. Every third-party
action is pinned to a full commit SHA, with the version in a comment. Both
jobs run only on the repository `hungnh1812dev/abyss-packages` (never on a
fork). Concurrency: one version run at a time on `main`, and one release run
at a time per tag; no cancel of a running publish.

**D7 Back-merge after a release.** After each release (the release pull
request merged and its tags published), the maintainer merges `main` into
`develop` by hand, so `develop` has the new versions and changelogs before
the next release; skipping it makes the next release pull request conflict.
No workflow automates it (decided by the user, 2026-12-02). The root
`README.md` holds the step.

**D8 Toolchain in CI.** Node comes from `.nvmrc` (`node-version-file`).
pnpm is 12.25.1 or later, taken from `devEngines.packageManager` in the root
`package.json`, the only place the version is set; neither workflow holds a
second version literal for either tool.

**D9 Tagged release.** The root `release` script runs
`scripts/TaggedRelease.mjs <tag> [--dry-run]` (Node built-ins only, no new
dependency), the one owner of "publish the package a tag names". It reads
the tagged commit and its manifests from git (`<tag>^{commit}`), so the tag
must exist in the local clone and the working tree is not used. In order,
each failure exits non-zero with one line naming the check, before anything
is published:

1. CI guard: without `--dry-run`, it refuses unless `CI` or `GITHUB_ACTIONS`
   is set (PR-1).
2. Tag form: `<pkg>@<x.y.z>` as in D4; anything else is refused.
3. Package: exactly one workspace package under `packages/` whose name
   without its scope is `<pkg>`, not `"private": true`.
4. Version: the package's `package.json` version at the tagged commit equals
   the tag's version.
5. On `main`: the tagged commit is an ancestor of `origin/main` (after
   fetching `main`).
6. Workspace dependencies: every `dependencies` or `peerDependencies` entry
   that is another workspace package names a version already in the
   registry; otherwise it asks to tag and publish that package first.
7. Publish: `pnpm publish` of that package only (`--no-git-checks`; pnpm
   turns `workspace:` ranges into versions). A version already in the
   registry is not published again: the step reports it and goes on, so a
   re-run after a failed later step is safe.
8. GitHub release: `gh release create <tag>` titled with the tag, notes from
   the package `CHANGELOG.md` section of that version, or the generated notes
   when the package has no such section (first release). An existing release
   for the tag is left as it is.

`--dry-run` runs checks 2 to 5, skips the registry checks (6, and the lookup
of 7) and steps 7 and 8, and prints the package, version and the release
notes it would use; it needs no token and runs anywhere.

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
5. `.github/workflows/version-packages.yml` runs only on push to `main` and
   `.github/workflows/release.yml` only on push of a `*@*` tag; neither has
   `workflow_dispatch` or another trigger; both follow D4, D5, D6 and D8 and
   pass a workflow lint (`actionlint` when available, else a YAML parse and
   the review of D6).
6. After the user merges it to `main` (manual check on GitHub, outside the
   checklist): a merge with a changeset opens the `Version Packages` pull
   request and publishes nothing; pushing `base-config@0.1.0`, then
   `form-commons@0.1.0` publishes each package to GitHub Packages, linked to
   the repository, with one GitHub release per tag; after a release pull
   request is merged, pushing the tag of a bumped package publishes that
   package only.
7. The root `README.md` explains: adding a changeset, the release steps of
   D4 (release pull request, then one tag per package, one tag per push,
   dependencies first), D7's back-merge, the one-time repository settings
   below, and how a consumer project installs the packages (`.npmrc` scope
   line for the registry and a token with `read:packages`). Each package
   README shows its install command with the D2 name.
8. `pnpm release <tag> --dry-run` (no token, no `CI` needed) passes for the
   tag of each package's current version on a commit of `main`, and fails
   with a one-line message for: a malformed tag, an unknown or private
   package, a version that differs from the manifest, and a commit not on
   `origin/main`. Without `--dry-run` and with `CI` and `GITHUB_ACTIONS`
   unset it exits non-zero before any check or registry call.

## One-time repository settings (user, on GitHub)

- Settings → Actions → General → Workflow permissions: allow GitHub Actions
  to create and approve pull requests (needed for the release pull request).
- A `main` branch exists; branch protection on `main` must let the
  `GITHUB_TOKEN` push the `changeset-release/main` branch.
- Pull requests opened by `GITHUB_TOKEN` do not trigger other workflows; the
  release pull request is checked by the quality gate of D5 when its version
  is tagged, not when it is opened or merged.
- Anyone who can push tags can start the release workflow. The workflow and
  `scripts/TaggedRelease.mjs` run from the tagged commit, so the D9 checks
  catch mistakes but do not bound a hostile tag: a tag on a commit whose
  copy of either file drops the checks still publishes. The boundary is the
  repository tag ruleset on `*@*` (in place, set up by the user): only the
  maintainer may create matching tags, and update and delete are blocked,
  which also enforces PR-9.

## Verification

Tier 1 only (no stack, no e2e): the root commands of criterion 2, `pnpm pack`
inspection, the changesets commands in a scratch copy, the dry runs of
criterion 8 (with throwaway local tags, deleted after), and the workflow lint
and review. qc runs these tier 1 CLI checks; security-qc reviews REL-2,
REL-3, REL-4, TR-1 and TR-2 statically (permissions, pinning, token handling,
the CI guard and tag checks). No browser, e2e or stack check applies.
Criterion 6 is the user's check on GitHub after the merge.
