# abyss-packages

A pnpm and Turborepo workspace of shared packages, published to GitHub Packages
under the `@hungnh1812dev` scope:

| Package                       | Holds                                          |
| ----------------------------- | ---------------------------------------------- |
| `@hungnh1812dev/base-config`  | Shared Prettier, ESLint and Oxlint configs     |
| `@hungnh1812dev/form-commons` | Shared UI kit: shadcn/ui primitives and tokens |

Packages are versioned independently with [changesets](https://github.com/changesets/changesets).
`develop` is the default branch; `main` is the release branch.

## Commands

Run from the repository root.

| Command                 | Does                                                  |
| ----------------------- | ----------------------------------------------------- |
| `pnpm install`          | Installs the workspace                                |
| `pnpm build`            | Builds every package                                  |
| `pnpm lint`             | Lints every package                                   |
| `pnpm typecheck`        | Type-checks every package                             |
| `pnpm test`             | Runs every package's tests                            |
| `pnpm format`           | Formats the repository (run before every commit)      |
| `pnpm format:check`     | Checks formatting                                     |
| `pnpm changeset`        | Creates a changeset                                   |
| `pnpm version-packages` | Applies changesets (run by the release workflow only) |

## Adding a changeset

Every change to what a package ships (sources, exports, styles, dependencies,
peer ranges) needs a changeset for that package. Docs, tests and repo tooling
alone need none.

1. Branch off `develop`.
2. Run `pnpm changeset`, choose the packages and the bump (patch, minor, major)
   and write a short summary.
3. Commit the generated file in `.changeset/` with your change, and merge the
   branch into `develop`.

`pnpm changeset status` lists the pending bumps. Never edit versions or
`CHANGELOG.md` by hand; only the release pull request changes them.

## Release steps

A release is a pull request, then one tag per package. Only the `Release`
workflow (`.github/workflows/release.yml`) publishes, and only when a tag
`<package>@<version>` is pushed (for example `base-config@0.2.0`). A push to
`main` publishes nothing. `pnpm release` refuses to run outside CI, so nothing
publishes from a developer machine.

1. Merge `develop` into `main`.
2. The `Version Packages` workflow (`.github/workflows/version-packages.yml`) opens or
   updates the `Version Packages` pull request (branch
   `changeset-release/main`) when changesets are pending. It bumps versions and
   writes changelogs; nothing is published.
3. Review and merge that pull request. The new versions are now on `main`;
   still nothing is published.
4. On an up-to-date `main`, create one tag per bumped package, with the version
   now in that package's `package.json`. Check each tag locally first:

   ```sh
   git checkout main
   git pull
   git tag base-config@0.2.0
   pnpm release base-config@0.2.0 --dry-run
   ```

5. Push the tags one per `git push`, a dependency before the packages that
   depend on it (`base-config` before `form-commons`):

   ```sh
   git push origin base-config@0.2.0
   git push origin form-commons@0.2.0
   ```

6. Each pushed tag starts the `Release` workflow: install with the frozen
   lockfile, `build`, `lint`, `typecheck` and `test`, then the tag checks, the
   publish of that one package and its GitHub release. Any failure stops the
   run.

The workflow uses only the built-in `GITHUB_TOKEN`; no personal token or secret.

### First release

The first release needs no changeset and no release pull request. On `main`,
tag and push the versions already in the manifests: `base-config@0.1.0`, then
`form-commons@0.1.0`.

### After a failed run

- Failed before the publish: fix on `develop`, ship it through steps 1 to 3
  with a new version, and tag that new version.
- Failed after the publish: re-run the workflow from GitHub; it skips the
  version already in the registry.
- Never move, delete and re-push, or reuse a pushed tag.

## Back-merge after a release

After each release, merge `main` into `develop` by hand so `develop` has the new
versions and changelogs. Skipping it makes the next release pull request
conflict.

```sh
git checkout develop
git pull
git merge origin/main
git push
```

## One-time repository settings

Done by the repository owner on GitHub:

- Settings, Actions, General, Workflow permissions: allow GitHub Actions to
  create and approve pull requests (needed for the release pull request).
- Create the `main` branch. Branch protection on `main` must let the
  `GITHUB_TOKEN` push the `changeset-release/main` branch. Tags are pushed by
  the maintainer, never by `GITHUB_TOKEN`.
- Pull requests opened by `GITHUB_TOKEN` do not trigger other workflows, so the
  release pull request is checked by the quality gate when its version is
  tagged, not when it is opened or merged.
- Anyone who can push tags can start the `Release` workflow. The workflow and
  `scripts/TaggedRelease.mjs` run from the tagged commit, so the tag checks
  catch mistakes but do not bound a hostile tag. The boundary is a repository
  tag ruleset on `*@*` (in place, set up by the owner): only the maintainer
  may create matching tags, and update and delete are blocked, so tags are
  never moved or deleted.

## Installing the packages in another project

1. Create a GitHub personal access token (classic) with the `read:packages`
   scope.
2. Point the scope at GitHub Packages in the project's `.npmrc`:

   ```ini
   @hungnh1812dev:registry=https://npm.pkg.github.com
   //npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
   ```

   Keep the token in the environment variable; never commit it.

3. Install:

   ```sh
   pnpm add @hungnh1812dev/base-config
   pnpm add @hungnh1812dev/form-commons
   ```
