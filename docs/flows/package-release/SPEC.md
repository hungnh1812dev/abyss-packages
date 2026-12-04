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
changesets, one version per package. The maintainer applies the versions and
creates the release tags on `main` from a developer machine; publishing
happens only from GitHub Actions, started by a pushed release tag, never
from a developer machine.

Users of this flow:

- **Maintainer:** adds a changeset with each package change, merges
  `develop` into `main`, runs `changeset version` on `main` and checks the
  bumps, commits them, runs `pnpm release` to create one release tag per
  bumped package, then pushes `main` and the tags.
- **Consumer project:** installs a published package from GitHub Packages.

Out of scope: publishing to npmjs.com, container images (GHCR images), a
pull-request CI workflow for `develop`, a release pull request or any
workflow that versions packages, prereleases (`changeset pre`), snapshot
releases, a workflow that creates or pushes release tags, and automatic
merge of `main` back into `develop` (see D7).

## Branches

- `develop` is the default branch; feature branches merge into it, each with
  its changeset files.
- `main` is the release branch; it receives `develop` and the maintainer's
  version commit (D4). Only the release workflow publishes, and only a
  version whose release tag points at a commit on `main` (D9).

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
the versions now in the manifests (`0.1.0`) without a changeset: on `main`,
`pnpm release` (D10) creates `base-config@0.1.0` and `form-commons@0.1.0`,
and the maintainer pushes them in the order it prints.

**D4 Versioning on main and the release workflow.** Versions are applied on
the maintainer's machine, not in CI (decided by the user, 2026-12-04): after
merging `develop` into `main`, the maintainer runs `pnpm version-packages`
(`changeset version`) on `main`, checks the major, minor or patch bump of
each changed package in the diff, commits the result on `main` (the version
commit) and creates the release tags with `pnpm release` (D10). No workflow
versions packages and there is no release pull request.

One workflow, `.github/workflows/release.yml`, only on a push of a tag
matching `*@*` (no branch push, no `workflow_dispatch`, no other event;
decided by the user, 2026-12-02). It runs the quality gate (D5), then
`scripts/TaggedRelease.mjs` for that tag (D9), which publishes that one
package and creates its GitHub release.

Release tags are per package, `<pkg>@<version>`: `<pkg>` is the package
name without its scope (the folder name under `packages/`, e.g.
`base-config`), `<version>` is `x.y.z` (e.g. `base-config@0.2.0`). Only
`pnpm release` (D10) creates them, on `main`, for versions the version
commit set; no workflow creates or pushes tags, `changeset tag` and
`changeset publish` are not used (their tags carry the scope, which the
`*@*` filter and ruleset do not match), and the repository's `release-tag`
skill does not tag or release these packages: it is built for `v*` repo
tags and app tags through a `scripts/release.sh` that this repository does
not have.

The maintainer pushes `main` first, then each tag with its own `git push`
(GitHub starts no workflow for more than three tags in one push), a
workspace dependency's tag before the tags of the packages that depend on
it, waiting for the dependency's release run to finish (D9 check 6).

**D5 Quality gate before publish.** The release job installs with the frozen
lockfile, then runs the root `build`, `lint`, `typecheck` and `test` scripts
on the tagged commit before the `release` script. Any failure stops the run:
nothing is published. The root `test` script runs `turbo run test` (every
package's `test` script). The version commit is gated when its versions are
tagged; nothing gates it before.

**D6 Credentials and permissions.** The release workflow uses only the
built-in `GITHUB_TOKEN`; no personal access token, no repository secret.
Workflow level permissions are empty; the release job alone gets
`contents: write` (GitHub release) and `packages: write` (publish). The
registry token reaches npm only through the `.npmrc` that
`actions/setup-node` writes (`registry-url`, `scope` from D2,
`NODE_AUTH_TOKEN`); the `gh` CLI gets it as `GH_TOKEN`. Every third-party
action is pinned to a full commit SHA, with the version in a comment. The
job runs only on the repository `hungnh1812dev/abyss-packages` (never on a
fork). Concurrency: one release run at a time per tag; no cancel of a
running publish.

**D7 Back-merge after a release.** After each release (the version commit
pushed to `main` and its tags published), the maintainer merges `main` into
`develop` by hand, so `develop` has the new versions and changelogs before
the next release; skipping it makes the next merge of `develop` into `main`
conflict on the manifests and changelogs. No workflow automates it (decided
by the user, 2026-12-02). The root `README.md` holds the step.

**D8 Toolchain in CI.** Node comes from `.nvmrc` (`node-version-file`).
pnpm is 12.25.1 or later, taken from `devEngines.packageManager` in the root
`package.json`, the only place the version is set; the workflow holds no
second version literal for either tool.

**D9 Tagged release.** `scripts/TaggedRelease.mjs <tag> [--dry-run]` (Node
built-ins only, no new dependency), run by the release workflow with `node`
directly, is the one owner of "publish the package a tag names" and of the
release tag rules (tag form, package lookup, manifest at a commit) that D10
reuses. It reads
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
notes it would use; it needs no token and runs anywhere
(`node scripts/TaggedRelease.mjs <tag> --dry-run`).

**D10 Release tags.** The root `release` script runs
`scripts/ReleaseTags.mjs` (Node built-ins only, no new dependency; takes no
argument), the one owner of "create the release tags of the new versions on
`main`". It builds each tag and finds each package through the D9 rules,
never a second copy of them. In order, each failure exits non-zero with one
line naming the check, before any tag is created:

1. Branch: the current branch is `main`.
2. Clean: no staged, unstaged or untracked change (`git status --porcelain`
   prints nothing).
3. Versions applied: `.changeset/` holds no pending changeset file (a `.md`
   file other than `README.md`); otherwise it asks to run
   `pnpm version-packages` and commit first.
4. Up to date: after fetching `main` and the tags from `origin`,
   `origin/main` is an ancestor of `HEAD` (local `main` is neither behind
   nor diverged).

Then, for each public workspace package at `HEAD`, it takes the tag
`<pkg>@<version>` of its manifest version and skips it when that tag already
exists; it creates each remaining tag as an annotated tag on `HEAD`. It
prints the tags created, then the push commands in order: `git push origin
main`, then one `git push origin <tag>` per tag, a workspace dependency's tag
before the tags that depend on it, with a line to wait for that release run
first. It pushes nothing. With no tag to create it says so and exits 0.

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
5. `.github/workflows/release.yml` is the only workflow; it runs only on
   push of a `*@*` tag, has no `workflow_dispatch` or other trigger, follows
   D4, D5, D6 and D8 and passes a workflow lint (`actionlint` when
   available, else a YAML parse and the review of D6).
6. After the user merges it to `main` (manual check on GitHub, outside the
   checklist): a push to `main` starts no workflow; pushing
   `base-config@0.1.0`, then `form-commons@0.1.0` publishes each package to
   GitHub Packages, linked to the repository, with one GitHub release per
   tag; after a version commit, pushing the tag of a bumped package
   publishes that package only.
7. The root `README.md` explains: adding a changeset, the release steps of
   D4 and D10 (merge `develop` into `main`, `pnpm version-packages` and the
   bump check, the version commit, `pnpm release`, push `main`, then one tag
   per push, dependencies first), D7's back-merge, the one-time repository
   settings below, and how a consumer project installs the packages
   (`.npmrc` scope line for the registry and a token with `read:packages`).
   Each package README shows its install command with the D2 name.
8. `node scripts/TaggedRelease.mjs <tag> --dry-run` (no token, no `CI`
   needed) passes for the tag of each package's current version on a commit
   of `main`, and fails with a one-line message for: a malformed tag, an
   unknown or private package, a version that differs from the manifest,
   and a commit not on `origin/main`. Without `--dry-run` and with `CI` and
   `GITHUB_ACTIONS` unset it exits non-zero before any check or registry
   call.
9. `pnpm release` on an up-to-date, clean `main` with no pending changeset
   creates one annotated tag on `HEAD` per public package whose manifest
   version has no tag yet (both `0.1.0` tags on the first run), skips
   packages already tagged, pushes nothing, and prints the push commands
   with `base-config`'s tag before `form-commons`'s; a second run creates
   nothing. It fails with one line and creates no tag: on a branch other
   than `main`, with a dirty working tree, with a pending changeset file,
   and when `main` is behind or diverged from `origin/main`.

## One-time repository settings (user, on GitHub)

- A `main` branch exists; the maintainer can push the version commit to
  `main` directly (branch protection, if any, allows the maintainer's
  push).
- The setting that lets GitHub Actions create and approve pull requests is
  no longer needed by this flow and may be turned off.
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
criterion 8 (with throwaway local tags, deleted after), the `pnpm release`
runs of criterion 9 (in a scratch clone with a local bare repository as
`origin`, never the real remote), and the workflow lint and review. qc runs
these tier 1 CLI checks; security-qc reviews REL-2, REL-3, REL-4, TR-1, TR-2,
TR-4 and TR-5 statically (permissions, pinning, token handling, the CI guard
and tag checks). No browser, e2e or stack check applies.
Criterion 6 is the user's check on GitHub after the merge.
