# Package release spec changes

Changes to this flow's SPEC.md, FLOW.md and RULES.md, newest first.

## 2026-12-04 - Version and tag locally on main

Asked by the user (tag-release reopened): a simpler release flow; versions
and tags made on the maintainer's machine, GitHub Actions releases each
package from its tag.

- D4 rewritten: no version workflow and no release pull request; the
  maintainer runs `changeset version` on `main`, commits the version commit
  and creates the tags with `pnpm release`; push order (`main`, then one tag
  per push, dependencies first) moved here.
- D10 added: `scripts/ReleaseTags.mjs`, run by the root `release` script,
  creates the missing tags of the versions at `HEAD` after branch, clean
  tree, pending-changeset and up-to-date checks; it pushes nothing.
- D9: run by the workflow with `node` directly (the root `release` script
  now runs D10); it owns the tag rules D10 reuses. Checks unchanged
  (main-ancestry check 5 kept), as is the `*@*` tag ruleset.
- Objective, out of scope, Branches, D3 (first release), D5, D6 (one
  workflow), D7, D8, criteria 5 to 8, new criterion 9, one-time settings
  (no Actions pull-request setting; maintainer pushes `main`) and
  Verification follow.
- FLOW steps 2 to 5, first release, failed-run recovery and the tooling
  table; RULES PR-5 and PR-9 amended.

## 2026-12-04 - Tag ruleset is the publish boundary

Asked by the user (TR-A-security#1): name the `*@*` tag ruleset.

- One-time settings: the tag-push line no longer says D9 limits what a tag
  can publish; it states that D9 catches mistakes only and names the `*@*`
  tag ruleset (maintainer-only create, update and delete blocked, backing
  PR-9) as the boundary.

## 2026-12-02 - Release on a pushed tag

Asked by the user: "github action only run when have tag push".

- D4 rewritten: the release workflow runs only on a pushed `<pkg>@<version>`
  tag and publishes that one package; a new version workflow on push to
  `main` keeps the `Version Packages` pull request and never publishes;
  `workflow_dispatch` removed; tags are created by hand by the maintainer,
  not by changesets (`changeset publish` dropped) nor by the `release-tag`
  skill.
- D9 added: the tag checks and publish steps of the root `release` script
  (`scripts/TaggedRelease.mjs`).
- D3 (first release), D5 (gate on the tagged commit), D6 (permissions per
  workflow, `GH_TOKEN`), criteria 5, 6, 7, new criterion 8, the one-time
  settings and Verification follow.
- FLOW steps 3 to 6 and the tooling table; RULES PR-1 amended, PR-9 and
  PR-10 added.
