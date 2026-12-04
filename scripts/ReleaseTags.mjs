#!/usr/bin/env node
// Creates the release tags of the new versions on main, locally (docs/flows/package-release/SPEC.md D10).
// Usage: pnpm release   (pushes nothing; prints the push commands)
import { readdirSync } from "node:fs";
import {
  DEPENDENCY_FIELDS,
  MAIN_BRANCH,
  REMOTE,
  ReleaseCheckError,
  formatTag,
  git,
  listWorkspacePackagesAt,
  parseTag,
  run,
  runAsScript,
} from "./TaggedRelease.mjs";
import { fileURLToPath } from "node:url";

const CHANGESET_DIR = ".changeset";
const CHANGESET_README = "README.md";
const CHANGESET_EXTENSION = ".md";
const HEAD = "HEAD";

const MESSAGES = {
  branch: (current) =>
    `branch: on "${current}", release tags are created on ${MAIN_BRANCH}`,
  dirty: "clean: the working tree has staged, unstaged or untracked changes",
  pendingChangeset: (file) =>
    `versions applied: pending changeset ${CHANGESET_DIR}/${file}; run pnpm version-packages and commit first`,
  notUpToDate: `up to date: ${REMOTE}/${MAIN_BRANCH} is not an ancestor of ${MAIN_BRANCH}; pull or rebase first`,
  nothingToTag:
    "nothing to tag: every public package version already has its tag",
  created: "tags created:",
  pushIntro: "push commands, in this order:",
  waitForRelease:
    "wait for that tag's release run to finish before pushing the next tag",
};

function assertOnMain() {
  const current = git("rev-parse", "--abbrev-ref", HEAD);
  if (current !== MAIN_BRANCH)
    throw new ReleaseCheckError(MESSAGES.branch(current));
}

function assertCleanTree() {
  if (git("status", "--porcelain")) throw new ReleaseCheckError(MESSAGES.dirty);
}

function assertNoPendingChangeset() {
  const pending = readdirSync(CHANGESET_DIR).find(
    (file) => file.endsWith(CHANGESET_EXTENSION) && file !== CHANGESET_README,
  );
  if (pending) throw new ReleaseCheckError(MESSAGES.pendingChangeset(pending));
}

function assertUpToDate() {
  run("git", [
    "fetch",
    "--tags",
    REMOTE,
    `+refs/heads/${MAIN_BRANCH}:refs/remotes/${REMOTE}/${MAIN_BRANCH}`,
  ]);
  const result = run(
    "git",
    ["merge-base", "--is-ancestor", `${REMOTE}/${MAIN_BRANCH}`, HEAD],
    { allowFailure: true },
  );
  if (!result.ok) throw new ReleaseCheckError(MESSAGES.notUpToDate);
}

function tagExists(tag) {
  return run("git", ["rev-parse", "--verify", "--quiet", `refs/tags/${tag}`], {
    allowFailure: true,
  }).ok;
}

// Dependencies first, so a dependency's release run starts before its dependents'.
function sortByDependencies(manifests) {
  const byName = new Map(
    manifests.map((manifest) => [manifest.name, manifest]),
  );
  const sorted = [];
  const visited = new Set();
  const visit = (manifest) => {
    if (visited.has(manifest.name)) return;
    visited.add(manifest.name);
    for (const field of DEPENDENCY_FIELDS)
      for (const dependency of Object.keys(manifest[field] ?? {}))
        if (byName.has(dependency)) visit(byName.get(dependency));
    sorted.push(manifest);
  };
  manifests.forEach(visit);
  return sorted;
}

function createMissingTags() {
  const manifests = listWorkspacePackagesAt(HEAD)
    .map(({ manifest }) => manifest)
    .filter((manifest) => !manifest.private);
  const tags = sortByDependencies(manifests).map((manifest) =>
    formatTag(manifest.name, manifest.version),
  );
  tags.forEach(parseTag);
  const created = [];
  for (const tag of tags) {
    if (tagExists(tag)) continue;
    git("tag", "--annotate", "--message", tag, tag, HEAD);
    created.push(tag);
  }
  return created;
}

function main() {
  assertOnMain();
  assertCleanTree();
  assertNoPendingChangeset();
  assertUpToDate();

  const created = createMissingTags();
  if (created.length === 0) {
    console.log(MESSAGES.nothingToTag);
    return;
  }
  console.log(MESSAGES.created);
  created.forEach((tag) => console.log(`  ${tag}`));
  console.log(MESSAGES.pushIntro);
  console.log(`  git push ${REMOTE} ${MAIN_BRANCH}`);
  created.forEach((tag) => console.log(`  git push ${REMOTE} ${tag}`));
  console.log(MESSAGES.waitForRelease);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) runAsScript(main);
