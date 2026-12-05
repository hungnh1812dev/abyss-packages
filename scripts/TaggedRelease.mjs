#!/usr/bin/env node
// Publishes the one package a release tag names (docs/flows/package-release/SPEC.md D9).
// Usage: node scripts/TaggedRelease.mjs <pkg>@<x.y.z> [--dry-run]
// Also the owner of the release tag rules scripts/ReleaseTags.mjs reuses (D10).
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const PACKAGES_DIR = "packages";
export const MAIN_BRANCH = "main";
export const REMOTE = "origin";
const TAG_PATTERN = /^([a-z0-9][a-z0-9._-]*)@(\d+\.\d+\.\d+)$/;
const DRY_RUN_FLAG = "--dry-run";
const REGISTRY_NOT_FOUND_CODE = "E404";
const NPM_LINE_PREFIX = /^npm (?:error|ERR!) ?/;
const NPM_CODE_LINE = /^npm (?:error|ERR!) code (\S+)/m;
const UNKNOWN_REGISTRY_CODE = "unknown";
const REGISTRY_MESSAGE_MAX_LENGTH = 160;
const PACKAGE_NOT_UNDER_OWNER_PHRASE = "does not exist under owner";
export const DEPENDENCY_FIELDS = ["dependencies", "peerDependencies"];

const MESSAGES = {
  usage: `usage: node scripts/TaggedRelease.mjs <pkg>@<x.y.z> [${DRY_RUN_FLAG}]`,
  ciGuard:
    "ci guard: publishing runs from CI only (set CI or GITHUB_ACTIONS), or use --dry-run",
  tagForm: (tag) => `tag form: "${tag}" is not <pkg>@<x.y.z>`,
  tagMissing: (tag) => `tag: "${tag}" does not exist in the local clone`,
  packageUnknown: (name) =>
    `package: no public workspace package named "${name}" under ${PACKAGES_DIR}/`,
  packageAmbiguous: (name) =>
    `package: more than one workspace package named "${name}"`,
  version: (tagVersion, found) =>
    `version: tag says ${tagVersion}, package.json at the tagged commit says ${found}`,
  notOnMain: (tag) =>
    `on main: the commit of ${tag} is not an ancestor of ${REMOTE}/${MAIN_BRANCH}`,
  checkout: (tag) =>
    `checkout: HEAD is not the commit of ${tag}; check out the tag before publishing`,
  dependency: (dep, version) =>
    `workspace dependency: ${dep}@${version} is not in the registry; tag and publish it first`,
  registryLookup: (name, version, code, message) =>
    `registry: lookup of ${name}@${version} failed (${code}: ${message})`,
};

export class ReleaseCheckError extends Error {}

function fail(message) {
  throw new ReleaseCheckError(message);
}

export function run(
  command,
  args,
  { allowFailure = false, showOutput = false } = {},
) {
  try {
    const stdio = showOutput ? "inherit" : ["ignore", "pipe", "pipe"];
    return {
      ok: true,
      out: execFileSync(command, args, { encoding: "utf8", stdio }) ?? "",
    };
  } catch (error) {
    if (!allowFailure) throw error;
    return { ok: false, out: `${error.stdout ?? ""}${error.stderr ?? ""}` };
  }
}

export function git(...args) {
  return run("git", args).out.trim();
}

function readManifestAt(commit, folder) {
  const result = run(
    "git",
    ["show", `${commit}:${PACKAGES_DIR}/${folder}/package.json`],
    { allowFailure: true },
  );
  return result.ok ? JSON.parse(result.out) : null;
}

export function listWorkspacePackagesAt(commit) {
  const folders = git("ls-tree", "--name-only", `${commit}:${PACKAGES_DIR}`)
    .split("\n")
    .filter(Boolean);
  return folders
    .map((folder) => ({ folder, manifest: readManifestAt(commit, folder) }))
    .filter((entry) => entry.manifest);
}

export function parseTag(tag) {
  const match = TAG_PATTERN.exec(tag ?? "");
  if (!match) fail(MESSAGES.tagForm(tag));
  return { shortName: match[1], version: match[2] };
}

export function shortNameOf(packageName) {
  return packageName.replace(/^@[^/]+\//, "");
}

export function formatTag(packageName, version) {
  return `${shortNameOf(packageName)}@${version}`;
}

function resolveTaggedCommit(tag) {
  const result = run(
    "git",
    ["rev-parse", "--verify", `refs/tags/${tag}^{commit}`],
    { allowFailure: true },
  );
  if (!result.ok) fail(MESSAGES.tagMissing(tag));
  return result.out.trim();
}

function findPackage(commit, shortName) {
  const matches = listWorkspacePackagesAt(commit).filter(
    ({ manifest }) =>
      !manifest.private && shortNameOf(manifest.name) === shortName,
  );
  if (matches.length === 0) fail(MESSAGES.packageUnknown(shortName));
  if (matches.length > 1) fail(MESSAGES.packageAmbiguous(shortName));
  return matches[0];
}

function assertOnMain(commit, tag) {
  const isShallow = git("rev-parse", "--is-shallow-repository") === "true";
  const fetchArgs = [
    "fetch",
    "--no-tags",
    REMOTE,
    `+refs/heads/${MAIN_BRANCH}:refs/remotes/${REMOTE}/${MAIN_BRANCH}`,
  ];
  run("git", isShallow ? [...fetchArgs, "--unshallow"] : fetchArgs);
  const result = run(
    "git",
    ["merge-base", "--is-ancestor", commit, `${REMOTE}/${MAIN_BRANCH}`],
    {
      allowFailure: true,
    },
  );
  if (!result.ok) fail(MESSAGES.notOnMain(tag));
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// GitHub Packages answers a never-published package with a JSON body, not an npm code.
function isPackageMissingUnderOwner(name, output) {
  const owner = name.startsWith("@") ? name.slice(1).split("/")[0] : "";
  const quoted = (value) => `\\\\?"${escapeRegExp(value)}\\\\?"`;
  const pattern = new RegExp(
    `npm package ${quoted(shortNameOf(name))} ${escapeRegExp(PACKAGE_NOT_UNDER_OWNER_PHRASE)} ${quoted(owner)}`,
  );
  return pattern.test(output);
}

function describeLookupFailure(output) {
  const code = output.match(NPM_CODE_LINE)?.[1] ?? UNKNOWN_REGISTRY_CODE;
  const messageLine =
    output
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !NPM_CODE_LINE.test(line))
      .map((line) => line.replace(NPM_LINE_PREFIX, "").trim())
      .find(Boolean) ?? "no message";
  return { code, message: messageLine.slice(0, REGISTRY_MESSAGE_MAX_LENGTH) };
}

export function isVersionInRegistry(name, version, registry) {
  const result = run(
    "npm",
    ["view", `${name}@${version}`, "version", "--registry", registry],
    { allowFailure: true },
  );
  if (result.ok) return result.out.trim() === version;
  const { code, message } = describeLookupFailure(result.out);
  if (code === REGISTRY_NOT_FOUND_CODE) return false;
  if (isPackageMissingUnderOwner(name, result.out)) return false;
  return fail(MESSAGES.registryLookup(name, version, code, message));
}

function assertWorkspaceDependenciesPublished(
  manifest,
  workspaceVersions,
  registry,
) {
  for (const field of DEPENDENCY_FIELDS) {
    for (const dependency of Object.keys(manifest[field] ?? {})) {
      const version = workspaceVersions.get(dependency);
      if (!version) continue;
      if (!isVersionInRegistry(dependency, version, registry))
        fail(MESSAGES.dependency(dependency, version));
    }
  }
}

function readReleaseNotes(commit, folder, version) {
  const changelog = run(
    "git",
    ["show", `${commit}:${PACKAGES_DIR}/${folder}/CHANGELOG.md`],
    {
      allowFailure: true,
    },
  );
  if (!changelog.ok) return null;
  const lines = changelog.out.split("\n");
  const start = lines.findIndex((line) => line.trim() === `## ${version}`);
  if (start === -1) return null;
  const end = lines.findIndex(
    (line, index) => index > start && line.startsWith("## "),
  );
  const section = lines
    .slice(start + 1, end === -1 ? undefined : end)
    .join("\n")
    .trim();
  return section || null;
}

function releaseExists(tag) {
  return run("gh", ["release", "view", tag], { allowFailure: true }).ok;
}

function main() {
  const args = process.argv.slice(2);
  const isDryRun = args.includes(DRY_RUN_FLAG);
  const [tag, ...extra] = args.filter((arg) => arg !== DRY_RUN_FLAG);
  if (!tag || extra.length > 0) fail(MESSAGES.usage);

  if (!isDryRun && !process.env.CI && !process.env.GITHUB_ACTIONS)
    fail(MESSAGES.ciGuard);
  const { shortName, version } = parseTag(tag);
  const commit = resolveTaggedCommit(tag);
  const { folder, manifest } = findPackage(commit, shortName);
  if (manifest.version !== version)
    fail(MESSAGES.version(version, manifest.version));
  assertOnMain(commit, tag);

  const notes = readReleaseNotes(commit, folder, version);
  if (isDryRun) {
    console.log(
      `dry run: package ${manifest.name}, version ${version}, commit ${commit}`,
    );
    console.log(
      notes
        ? `release notes (CHANGELOG):\n${notes}`
        : "release notes: generated by GitHub",
    );
    return;
  }

  if (git("rev-parse", "HEAD") !== commit) fail(MESSAGES.checkout(tag));
  const workspaceVersions = new Map(
    listWorkspacePackagesAt(commit).map(({ manifest: entry }) => [
      entry.name,
      entry.version,
    ]),
  );
  const registry = manifest.publishConfig.registry;
  assertWorkspaceDependenciesPublished(manifest, workspaceVersions, registry);

  if (isVersionInRegistry(manifest.name, version, registry)) {
    console.log(
      `publish: ${manifest.name}@${version} is already in the registry, skipped`,
    );
  } else {
    run("pnpm", ["--filter", manifest.name, "publish", "--no-git-checks"], {
      showOutput: true,
    });
    console.log(`publish: ${manifest.name}@${version} published`);
  }

  if (releaseExists(tag)) {
    console.log(`github release: ${tag} already exists, left as it is`);
    return;
  }
  const notesArgs = notes ? ["--notes", notes] : ["--generate-notes"];
  run("gh", [
    "release",
    "create",
    tag,
    "--title",
    tag,
    "--verify-tag",
    ...notesArgs,
  ]);
  console.log(`github release: ${tag} created`);
}

export function runAsScript(entry) {
  try {
    entry();
  } catch (error) {
    console.error(
      error instanceof ReleaseCheckError
        ? error.message
        : `release failed: ${error.message}`,
    );
    process.exit(1);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) runAsScript(main);
