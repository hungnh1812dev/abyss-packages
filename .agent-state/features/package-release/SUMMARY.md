# Summary - package-release

## Overview
Makes the two packages (`@hungnh1812dev/base-config`, `@hungnh1812dev/form-commons`) publishable to GitHub Packages with independent versions via changesets, and adds a release workflow on `main`. Publishing is blocked outside CI.

## Sub-features
- Package renames to the `@hungnh1812dev` scope, root test script (REL-1)
- Publish fields on both manifests (REL-2)
- Changesets for independent package versions (REL-3)
- Release workflow and CI-only root `release` script (REL-4)
- Root README and package install docs (REL-5)
- `.npmrc` git-ignored (DR1)

## Structure
- `.changeset/`, `.github/workflows/`: release config and workflow
- `packages/base-config/`, `packages/form-commons/`: manifests, tests, READMEs
- `docs/flows/package-release/`, `docs/modules/packages/`: release docs
- root: `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `README.md`, `.gitignore`

## Commits
Base: acf27f5ce0612b24c1306a1713884f196bad706e
Head: 91c7bea

- 30e2e2f REL-1 rename packages, root test script
- 1799273 REL-2 publish fields
- ce80c65 REL-B-1 lockfile sync
- 6857e7b REL-3 changesets
- 5fccbdd REL-4 release workflow
- 6063857 REL-5 release docs
- e3748aa DR1 ignore .npmrc
- 91c7bea lockfile sync with pnpm packageManager

## Resolved issues
None (major issues).

## Follow-ups
- dist ships 73 `.map` sourcemaps (`files: ["dist"]`); user to decide whether to keep them in the publish (see `features.md` Follow-ups).
