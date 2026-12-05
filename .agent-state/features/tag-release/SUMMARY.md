# Summary: tag-release

Base: 1209e83febcb203d8cce05d9af31c46b45451945
Commits: 618fce4 (head). Commits in range: 9ddfcce, c857ad0, 07c0778, d416014, ffbf290, 7e08a31, c5be33b, 21faa10, 30ce4ef, 618fce4.

## Overview
- Releases are tag-triggered. `pnpm release` (local, on `main`) creates one annotated `<pkg>@<version>` tag per package after its checks, and pushes nothing. Pushing a tag runs `release.yml`, which publishes that one package and creates its GitHub release.
- The Version Packages workflow and its release pull request are removed. The version commit is made locally on `develop`, then `main` is fast-forwarded, and both are pushed by hand.
- A registry lookup that fails for any reason other than "version not found" now stops the release with one `registry:` line carrying npm's error code and first message line, so a failed tag run is readable from the step log.
- All three phases are built and their checkpoints passed; the feature checks passed.

## Structure
- `.github/workflows/`: `release.yml` (the only workflow)
- `scripts/`: `ReleaseTags.mjs` (new), `TaggedRelease.mjs`
- `docs/flows/package-release/`: `FLOW.md`, `SPEC.md`, `CHANGELOG.md`
- Root: `package.json` (`release` script), `README.md`

## Files changed
- .github/workflows/release.yml
- README.md
- docs/flows/package-release/CHANGELOG.md
- docs/flows/package-release/FLOW.md
- docs/flows/package-release/SPEC.md
- package.json
- scripts/ReleaseTags.mjs
- scripts/TaggedRelease.mjs

## Sub-features
- Publish the package a release tag names (TR-1)
- Split version and tag-release workflows (TR-2)
- README tag release steps (TR-3, TR-6)
- Local tag creation with `pnpm release` (TR-4)
- Version workflow removed (TR-5)
- Registry lookup errors reported with npm's code and message (TR-7)

## Major issues
None.
