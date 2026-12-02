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

Only the `Release` workflow (`.github/workflows/release.yml`) publishes. It runs
on every push to `main`, and by hand on `main`. `pnpm release` refuses to run
outside CI, so nothing publishes from a developer machine.

1. Merge `develop` into `main`.
2. The workflow installs with the frozen lockfile and runs `build`, `lint`,
   `typecheck` and `test`. Any failure stops the run.
3. With pending changesets, it opens or updates the `Version Packages` pull
   request (branch `changeset-release/main`) that bumps versions and writes
   changelogs.
4. Merge that pull request. The workflow publishes every package whose version
   is not yet in the registry, creates the `<package>@<version>` tags and one
   GitHub release per published package.

The workflow uses only the built-in `GITHUB_TOKEN`; no personal token or secret.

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
  `GITHUB_TOKEN` push the `changeset-release/main` branch and tags.
- Pull requests opened by `GITHUB_TOKEN` do not trigger other workflows, so the
  release pull request is checked by the quality gate when it is merged, not
  when it is opened.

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
