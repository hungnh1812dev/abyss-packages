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

| Command                 | Does                                                       |
| ----------------------- | ---------------------------------------------------------- |
| `pnpm install`          | Installs the workspace                                     |
| `pnpm build`            | Builds every package                                       |
| `pnpm lint`             | Lints every package                                        |
| `pnpm typecheck`        | Type-checks every package                                  |
| `pnpm test`             | Runs every package's tests                                 |
| `pnpm format`           | Formats the repository (run before every commit)           |
| `pnpm format:check`     | Checks formatting                                          |
| `pnpm changeset`        | Creates a changeset                                        |
| `pnpm version-packages` | Applies changesets (release step 2, on `main`)             |
| `pnpm release`          | Creates the release tags locally and prints the next steps |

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
`CHANGELOG.md` by hand; only `pnpm version-packages` changes them.

## Release steps

A release is a version commit on `main`, one tag per package, then one GitHub
release per tag. Only the `Release` workflow (`.github/workflows/release.yml`)
publishes, and only when a GitHub release is published for a tag
`<package>@<version>` (for example `base-config@0.2.0`). Pushing `main` or a tag
publishes nothing. The maintainer creates the tags locally with `pnpm release`,
which never pushes and creates no release.

1. Merge `develop` into `main`.
2. On `main`, run `pnpm version-packages`. It bumps versions and writes
   changelogs from the pending changesets. Check in the diff that each changed
   package got the right major, minor or patch bump and its changelog entry.
3. Commit the result (the version commit). Nothing is pushed or published yet.
4. Run `pnpm release`. It checks `main`, creates one tag `<package>@<version>`
   for each package whose new version has no tag (the tag message holds that
   version's changelog section), and prints the push and release commands. To
   check a tag by hand first, optionally run
   `node scripts/TaggedRelease.mjs <package>@<version> --dry-run`.
5. Push `main`, then the new tags by name in one push (never `--tags`):

   ```sh
   git push origin main
   git push origin base-config@0.2.0 form-commons@0.2.0
   ```

6. Publish one GitHub release per tag, in the printed order: a dependency
   before the packages that depend on it (`base-config` before
   `form-commons`). Wait for a dependency's `Release` run to finish before
   publishing the dependent's release:

   ```sh
   gh release create base-config@0.2.0 --verify-tag --title base-config@0.2.0 --notes-from-tag
   gh release create form-commons@0.2.0 --verify-tag --title form-commons@0.2.0 --notes-from-tag
   ```

   The GitHub release form works too: choose the existing tag, never a new
   one, and leave "Set as a pre-release" off (a prerelease publishes nothing).

7. Each published release starts the `Release` workflow: install with the
   frozen lockfile, `build`, `lint`, `typecheck` and `test`, then the tag
   checks and the publish of that one package. Any failure stops the run.

The workflow uses only the built-in `GITHUB_TOKEN`; no personal token or secret.

### First release

The tags `base-config@0.1.0` and `form-commons@0.1.0` were pushed under the
earlier tag trigger and never published. They stay, and get no GitHub release
(a release on them starts no workflow). The first published versions are
`0.1.1`: on `develop`, add one patch changeset for both packages, then follow
the release steps above.

### After a failed run

- The tagged commit is at fault (the build, lint, type-check, tests or a tag
  check failed): delete that GitHub release, never its tag
  (`gh release delete <tag>`, without `--cleanup-tag`), and never publish a
  release on that tag again. Fix on `develop` with a changeset and ship it
  through the steps above as a new version.
- The cause is outside the tagged commit (a dependent's run that stopped
  because its dependency was not yet published, a registry or network error):
  re-run the failed run from GitHub; it skips a version already in the
  registry.
- Never move, delete and re-push, or reuse a pushed tag.

## Back-merge after a release

After each release, merge `main` into `develop` by hand so `develop` has the new
versions and changelogs. Skipping it makes the next version commit conflict.

```sh
git checkout develop
git pull
git merge origin/main
git push
```

## One-time repository settings

Done by the repository owner on GitHub:

- Create the `main` branch. The maintainer pushes the version commit to `main`
  directly, so any branch protection on `main` must allow the maintainer's
  push.
- Once, if they exist from the previous flow: close an open `Version Packages`
  pull request and delete the `changeset-release/main` branch. The setting that
  lets GitHub Actions create and approve pull requests is no longer needed and
  may be turned off.
- Anyone who can publish a GitHub release can start the `Release` workflow,
  but only on an existing tag. The workflow and `scripts/TaggedRelease.mjs` run
  from the tagged commit, so the tag checks catch mistakes but do not bound a
  hostile tag. The boundary is a repository tag ruleset on `*@*` (in place,
  set up by the owner): only the maintainer may create matching tags (also
  from the release form), and update and delete are blocked, so tags are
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
