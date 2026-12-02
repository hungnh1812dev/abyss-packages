# Features
Order: tasks/plan.md § Features (build order)
Decisions:
- Registry: GitHub Packages npm (npm.pkg.github.com), owner hungnh1812dev, repo hungnh1812dev/abyss-packages (origin git@github.com:hungnh1812dev/abyss-packages.git, no rename)
- Package scope: @hungnh1812dev/base-config and @hungnh1812dev/form-commons (GitHub Packages requires the scope to equal the owner account; @abyss/* rejected by the user's choice of this option)
- Versioning: changesets, independent per package
- Publish: changesets release PR on main; merging it publishes
- Default branch develop; main is the release branch
- pnpm in CI: 12.25.1+ (root devEngines), replaces the pnpm 11 value
- main -> develop sync after each release: manual merge, written in the root README
- Tags and GitHub Releases: changesets owns <package>@<version> tags and per-package releases; release-tag is not used for these packages
- QC: recommended set (qc tier 1 CLI checks; security-qc static review of REL-2, REL-3, REL-4; no browser or e2e; live publish checked by the user on GitHub)
- Publish guard: the root `release` script fails unless CI or GITHUB_ACTIONS is set (publish from a developer machine blocked); accepted limits: CI=1 set locally bypasses it, root changeset publish
- Checkout: accepted the actions/checkout default persist-credentials
- Ignore: .npmrc is git-ignored (DR1, e3748aa)
Open risks:
- Working tree has uncommitted changes (package.json, base-config/form-commons config files, .claude/, .husky/, pnpm-lock.yaml) that the commit gate must handle

| # | Feature | Status | Folder | Apps / packages | Base | Summary |
|---|---|---|---|---|---|---|
| 1 | package-release | done | features/package-release/ | root, .changeset, .github, packages/base-config, packages/form-commons | acf27f5ce0612b24c1306a1713884f196bad706e | features/package-release/SUMMARY.md |

## Follow-ups
- dist ships 73 .map sourcemaps (files: ["dist"]); user to decide whether to keep them in the publish (raised in REL-2 security review)
