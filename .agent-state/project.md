# Project Profile
Tasks: tasks/todo.md (task ID, title, files, acceptance, verify, deps)
Phases: tasks/plan.md (features in build order, phase goals and checkpoints)
Spec: SPEC.md (index) -> docs/flows/package-release/ (SPEC, FLOW, RULES)
Scopes:
- core-builder: GitHub Actions workflows, changesets config, package.json publish fields, scripts (exact paths set by planner)
- ui-builder: none
- qc: none yet (no e2e surface for CI publishing; confirm at planning)
High-risk paths: .github/workflows/ (publish token and permissions), .changeset/ config (release gate), package.json "publishConfig" and "repository" fields
Stack: pnpm 12.25.1+ workspace, turbo 2, changesets (to be added), GitHub Actions, GitHub Packages npm registry (npm.pkg.github.com)
Owner and scope: GitHub repo hungnh1812dev/abyss-packages (origin git@github.com:hungnh1812dev/abyss-packages.git); npm scope @hungnh1812dev (packages @hungnh1812dev/base-config, @hungnh1812dev/form-commons; the repo's current names @abyss-packages/* and @abyss/* are replaced)
QC: recommended set, see features.md Decisions
Release flow: develop is the default branch; main is the release branch; on main the maintainer runs pnpm version-packages and pnpm release (creates the per-package tags locally), pushes main and all new tags in one push, then creates one GitHub release per tag with gh release create <tag> --verify-tag, dependencies first; a published GitHub release starts the publish (a pushed tag alone publishes nothing)
Versioning: changesets, independent per package
Commands:
- install / build / type-check / unit test / integration test / format / dependency audit / run app: install `pnpm install`; build `pnpm build`; type-check `pnpm typecheck`; lint `pnpm lint`; format check `pnpm format:check`; unit test `pnpm test` (root script added by REL-1); dependency audit `pnpm audit --prod --audit-level high`; run app n/a
- dev stack (tier 2, `test-tiers`): n/a
- full stack (tier 3): n/a
- e2e single spec: n/a
Tier 3 also when: none
E2E tests: none
Docs to keep current: packages/*/README.md, root README (to create if missing), .nvmrc
Security rules: none yet (planner to propose; user to confirm)
