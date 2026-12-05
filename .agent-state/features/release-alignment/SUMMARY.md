# Summary: release-alignment

## Overview
Pushing `main` and the tags starts nothing. Publishing the GitHub release of a `<pkg>@<version>` tag gates and publishes that one package. `pnpm release` writes the release notes into the tag and prints the push and `gh release` commands.

## Sub-features
- RA-1: Publish when a GitHub release is published. The release workflow runs only on a published, non-prerelease release. `TaggedRelease.mjs` no longer creates releases.
- RA-2: Release notes in the tag and the release commands. `pnpm release` writes each version's CHANGELOG section into its tag and prints the main push, tag push and `gh release` commands.

## Structure
- Root: `.github/workflows/release.yml`, `scripts/ReleaseTags.mjs`, `scripts/TaggedRelease.mjs`, `README.md`, `SPEC.md`, `docs/flows/package-release/` (`SPEC.md`, `FLOW.md`, `RULES.md`, `CHANGELOG.md`)

## Commits
- f58c2c4 (RA-1)
- 6fbb56e (RA-2), head of the feature

## Issues
None (major issues).
