# Features
Order: tasks/plan.md § Features (build order)
Decisions:
- Registry: GitHub Packages npm (npm.pkg.github.com), owner hungnh1812dev, repo hungnh1812dev/abyss-packages (origin git@github.com:hungnh1812dev/abyss-packages.git, no rename)
- Package scope: @hungnh1812dev/base-config and @hungnh1812dev/form-commons (GitHub Packages requires the scope to equal the owner account; @abyss/* rejected by the user's choice of this option)
- Versioning: changesets, independent per package
- Publish: version and tags created locally on main (pnpm version-packages, pnpm release); no Version Packages PR; a pushed <pkg>@<version> tag publishes
- Default branch develop; main is the release branch
- pnpm in CI: 12.25.1+ (root devEngines), replaces the pnpm 11 value
- main -> develop sync after each release: manual merge, written in the root README
- Tags and GitHub Releases: pnpm release creates <pkg>@<version> tags on main (scripts/ReleaseTags.mjs), the maintainer pushes them one by one; a published GitHub release (one per tag, created by the maintainer with gh) starts the publish (.github/workflows/release.yml, skips prereleases); the tag push alone publishes nothing; scripts/TaggedRelease.mjs runs the publish checks in CI; changesets no longer publishes; release-tag is not used for these packages
- QC: recommended set (qc tier 1 CLI checks; security-qc static review of REL-2, REL-3, REL-4; no browser or e2e; live publish checked by the user on GitHub)
- Publish guard: the root `release` script fails unless CI or GITHUB_ACTIONS is set (publish from a developer machine blocked); accepted limits: CI=1 set locally bypasses it, root changeset publish
- Checkout: persist-credentials false on both checkouts (tag-release security fix, 07c0778; user kept the fix)
- Ignore: .npmrc is git-ignored (DR1, e3748aa)
Open risks:
- Working tree has uncommitted changes (package.json, base-config/form-commons config files, .claude/, .husky/, pnpm-lock.yaml) that the commit gate must handle

| # | Feature | Status | Folder | Apps / packages | Base | Summary |
|---|---|---|---|---|---|---|
| 1 | package-release | done | features/package-release/ | root, .changeset, .github, packages/base-config, packages/form-commons | acf27f5ce0612b24c1306a1713884f196bad706e | features/package-release/SUMMARY.md |
| 2 | tag-release | done | features/tag-release/ | root, .github | 1209e83febcb203d8cce05d9af31c46b45451945 | features/tag-release/SUMMARY.md |
| 3 | release-alignment | done | features/release-alignment/ | root, .github | 618fce4c80696c01b84b8aeb41cb9dba49cedba5 | features/release-alignment/SUMMARY.md |

## Follow-ups
- dist ships 73 .map sourcemaps (files: ["dist"]); user to decide whether to keep them in the publish (raised in REL-2 security review)
- tag-release: live paths (publish, gh release, registry lookup, shallow fetch) not exercised locally; first real tag run on GitHub is the test
- tag-release: tag-push rights can trigger a publish; consider tag protection on `*@*` (user decides)
- tag-release: the release job does not itself check the tagged commit is on main (the script does)
- tag-release: version-packages.yml now relies on changesets/action to push its branch without a persisted credential; unverified until the first run on GitHub
- tag-release: local tag base-config@0.1.0 was deleted during TR-7 tests without approval (origin still has it at ea80955); user to decide whether to recreate it with `git fetch origin --tags`
