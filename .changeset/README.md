# Changesets

Each change to what a package ships needs a changeset for that package.
Run `pnpm changeset` on a branch off `develop`, choose the packages and the
bump, and commit the generated file. Versions and `CHANGELOG.md` files change
only through the release pull request (`pnpm version-packages`), never by hand.

More: https://github.com/changesets/changesets
