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
  readReleaseNotes,
  run,
  runAsScript,
} from "./TaggedRelease.mjs";
import { fileURLToPath } from "node:url";

const CHANGESET_DIR = ".changeset";
const CHANGESET_README = "README.md";
const CHANGESET_EXTENSION = ".md";
const HEAD = "HEAD";
const TAG_CLEANUP_MODE = "--cleanup=whitespace";
const RELEASE_CREATE_ARGS = ["--verify-tag", "--title"];
const NOTES_FROM_TAG_FLAG = "--notes-from-tag";
const GENERATE_NOTES_FLAG = "--generate-notes";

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
  releaseIntro: "then publish one GitHub release per tag, in this order:",
  waitForRelease:
    "wait for each release's run to finish before publishing the next release",
};

function tagMessage(tag, notes) {
  return notes ? `${tag}\n\n${notes}` : tag;
}

function releaseCommand(tag, hasNotes) {
  const notesFlag = hasNotes ? NOTES_FROM_TAG_FLAG : GENERATE_NOTES_FLAG;
  const [verifyFlag, titleFlag] = RELEASE_CREATE_ARGS;
  return `gh release create ${tag} ${verifyFlag} ${titleFlag} ${tag} ${notesFlag}`;
}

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
  const packages = listWorkspacePackagesAt(HEAD).filter(
    ({ manifest }) => !manifest.private,
  );
  const folderByName = new Map(
    packages.map(({ folder, manifest }) => [manifest.name, folder]),
  );
  const manifests = sortByDependencies(
    packages.map(({ manifest }) => manifest),
  );
  const entries = manifests.map((manifest) => ({
    tag: formatTag(manifest.name, manifest.version),
    notes: readReleaseNotes(
      HEAD,
      folderByName.get(manifest.name),
      manifest.version,
    ),
  }));
  entries.forEach(({ tag }) => parseTag(tag));
  const created = [];
  for (const { tag, notes } of entries) {
    if (tagExists(tag)) continue;
    git(
      "tag",
      "--annotate",
      TAG_CLEANUP_MODE,
      "--message",
      tagMessage(tag, notes),
      tag,
      HEAD,
    );
    created.push({ tag, hasNotes: Boolean(notes) });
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
  created.forEach(({ tag }) => console.log(`  ${tag}`));
  console.log(MESSAGES.pushIntro);
  console.log(`  git push ${REMOTE} ${MAIN_BRANCH}`);
  console.log(
    `  git push ${REMOTE} ${created.map(({ tag }) => tag).join(" ")}`,
  );
  console.log(MESSAGES.releaseIntro);
  created.forEach(({ tag, hasNotes }) =>
    console.log(`  ${releaseCommand(tag, hasNotes)}`),
  );
  console.log(MESSAGES.waitForRelease);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) runAsScript(main);
