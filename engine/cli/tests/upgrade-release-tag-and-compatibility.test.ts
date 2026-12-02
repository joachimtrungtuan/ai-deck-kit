import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { upgradeCommand } from "../commands/upgrade.ts";
import { installSpec, latestVersion, releaseTags, resolveEngineSpec } from "../lib/engine-fetch.ts";
import { writeEngineIntegrityManifest } from "../lib/engine-integrity.ts";
import { upgradeBlockers } from "../lib/upgrade-compatibility.ts";
import type { Workspace } from "../lib/types.ts";

const REPOSITORY_ENV = "AIDECK_" + "GITHUB_REPOSITORY";
const PACKAGE_SPEC_ENV = "AIDECK_" + "PACKAGE_SPEC";

function taggedRepository(tags: string[]): string {
  const repo = mkdtempSync(join(tmpdir(), "aideck-tags-"));
  const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-C", repo, ...args], { stdio: "ignore" });
  git("init", "-q");
  git("commit", "-q", "--allow-empty", "-m", "init");
  tags.forEach((tag) => git("tag", tag));
  return repo;
}

function withoutRepositoryOverride<T>(run: () => T): T {
  const saved = [REPOSITORY_ENV, PACKAGE_SPEC_ENV].map((name) => [name, process.env[name]] as const);
  saved.forEach(([name]) => delete process.env[name]);
  try {
    return run();
  } finally {
    saved.forEach(([name, value]) => {
      if (value !== undefined) process.env[name] = value;
    });
  }
}

function writeEngine(root: string, version: Record<string, unknown>): void {
  mkdirSync(root, { recursive: true });
  writeFileSync(join(root, "engine.version.json"), `${JSON.stringify({ contentSchemaVersion: "3.2.0", supportedContentSchemaMajors: [1, 2, 3], supportedSlideTypeCatalogs: ["v1", "v2"], shippedTemplates: [], ...version })}\n`);
}

function workspaceWithDeck(deck: Record<string, unknown> = {}): Workspace {
  const root = mkdtempSync(join(tmpdir(), "aideck-upgrade-gate-"));
  const workspace: Workspace = {
    root,
    engineRoot: join(root, "engine"),
    decksRoot: join(root, "decks"),
    pointerPath: join(root, "ai-deck-kit.json"),
    pointer: { engineRoot: "./engine", decksRoot: "./decks", engineVersion: "1.5.0" },
  };
  writeEngine(workspace.engineRoot, { engineVersion: "1.5.0" });
  writeFileSync(workspace.pointerPath, `${JSON.stringify(workspace.pointer)}\n`);
  const deckRoot = join(workspace.decksRoot, "talk.deck");
  mkdirSync(deckRoot, { recursive: true });
  writeFileSync(join(deckRoot, "deck.json"), `${JSON.stringify({ slug: "talk", contentSchemaVersion: "3.0.0", slideTypeCatalog: "v2", template: { set: "linear-dark", version: "1.0.0" }, ...deck })}\n`);
  return workspace;
}

function incomingEngine(version: Record<string, unknown> = {}): string {
  const root = join(mkdtempSync(join(tmpdir(), "aideck-incoming-")), "engine");
  writeEngine(root, { engineVersion: "1.6.0", ...version });
  return root;
}

test("release tags are read from the remote and the highest semver wins", () => {
  const repo = taggedRepository(["v1.2.0", "v1.10.0", "v1.9.3", "nightly", "v2.0.0-rc.1"]);
  const tags = releaseTags(repo);
  assert.deepEqual(tags?.sort(), ["1.10.0", "1.2.0", "1.9.3"]);
  assert.equal(latestVersion(tags!), "1.10.0");
  assert.equal(releaseTags(join(repo, "missing")), undefined);
});

test("a bare fetch resolves a git source to its latest release tag", () => {
  const repo = taggedRepository(["v1.4.0", "v1.5.2"]);
  withoutRepositoryOverride(() => {
    assert.deepEqual(resolveEngineSpec(undefined, `git+file://${repo}`), { spec: `git+file://${repo}#v1.5.2`, version: "1.5.2" });
    assert.deepEqual(resolveEngineSpec("1.4.0", `git+file://${repo}`), { spec: `git+file://${repo}#v1.4.0`, version: "1.4.0" });
    assert.deepEqual(resolveEngineSpec("1.4.0", "ai-deck-kit"), { spec: "ai-deck-kit@1.4.0", version: "1.4.0" });
  });
});

test("an unreadable remote falls back to the default branch", () => {
  withoutRepositoryOverride(() => {
    const missing = `git+file://${join(tmpdir(), "aideck-no-such-repo")}`;
    assert.deepEqual(resolveEngineSpec(undefined, missing), { spec: missing });
  });
});

test("the repository override replaces the configured source everywhere a slug is built", () => {
  const saved = process.env[REPOSITORY_ENV];
  process.env[REPOSITORY_ENV] = "someone/fork";
  try {
    assert.equal(resolveEngineSpec("1.5.2", "github:joachimtrungtuan/ai-deck-kit").spec, "github:someone/fork#v1.5.2");
    assert.equal(installSpec("github:joachimtrungtuan/ai-deck-kit", "1.5.2"), "github:someone/fork#v1.5.2");
  } finally {
    if (saved === undefined) delete process.env[REPOSITORY_ENV];
    else process.env[REPOSITORY_ENV] = saved;
  }
});

test("a compatible incoming engine has no blockers", () => {
  assert.deepEqual(upgradeBlockers(workspaceWithDeck(), incomingEngine()), []);
  // A catalog profile scoped to the deck's own template is accepted.
  assert.deepEqual(upgradeBlockers(workspaceWithDeck({ slideTypeCatalog: "linear-dark-v1" }), incomingEngine()), []);
});

test("downgrades and unreadable decks are named as blockers", () => {
  assert.match(upgradeBlockers(workspaceWithDeck(), incomingEngine({ engineVersion: "1.4.9" })).join("\n"), /older than the installed 1\.5\.0/);
  assert.match(upgradeBlockers(workspaceWithDeck({ contentSchemaVersion: "4.0.0" }), incomingEngine()).join("\n"), /deck talk\.deck: content schema 4\.0\.0 is not supported/);
  assert.match(upgradeBlockers(workspaceWithDeck({ contentSchemaVersion: "3.9.0" }), incomingEngine()).join("\n"), /deck talk\.deck: content schema 3\.9\.0 is newer/);
  assert.match(upgradeBlockers(workspaceWithDeck({ slideTypeCatalog: "v9" }), incomingEngine()).join("\n"), /slide-type catalog v9 is not supported/);
});

test("upgrade refuses an incompatible engine before touching anything", async () => {
  const workspace = workspaceWithDeck({ contentSchemaVersion: "3.9.0" });
  await assert.rejects(upgradeCommand(workspace, ["--source", incomingEngine()], () => {}), /Refusing upgrade: the incoming engine is not compatible[\s\S]*talk\.deck/);
  assert.equal(JSON.parse(readFileSync(join(workspace.engineRoot, "engine.version.json"), "utf8")).engineVersion, "1.5.0");
});

test("upgrade refuses an edited engine and names the files", async () => {
  const workspace = workspaceWithDeck();
  writeFileSync(join(workspace.engineRoot, "notes.md"), "original\n");
  writeEngineIntegrityManifest(workspace.engineRoot);
  writeFileSync(join(workspace.engineRoot, "notes.md"), "edited\n");
  await assert.rejects(upgradeCommand(workspace, ["--source", incomingEngine()], () => {}), /has been edited[\s\S]*notes\.md[\s\S]*init/);
  assert.equal(readFileSync(join(workspace.engineRoot, "notes.md"), "utf8"), "edited\n");
});

test("a deck whose deck.json cannot be read is named as a blocker", () => {
  const workspace = workspaceWithDeck();
  writeFileSync(join(workspace.decksRoot, "talk.deck", "deck.json"), "{ not json");
  assert.match(upgradeBlockers(workspace, incomingEngine()).join("\n"), /deck talk\.deck: deck\.json is missing or unreadable/);
});

test("a refused upgrade leaves templates authored inside the old engine where they are", async () => {
  const workspace = workspaceWithDeck({ contentSchemaVersion: "3.9.0" });
  const legacy = join(workspace.engineRoot, "templates", "mine.template");
  mkdirSync(legacy, { recursive: true });
  writeFileSync(join(legacy, "template-manifest.json"), `${JSON.stringify({ name: "mine" })}\n`);
  await assert.rejects(upgradeCommand(workspace, ["--source", incomingEngine({ shippedTemplates: ["linear-dark"] })], () => {}), /Refusing upgrade/);
  assert.equal(existsSync(join(legacy, "template-manifest.json")), true);
  assert.equal(existsSync(join(workspace.root, "templates", "mine.template")), false);
});
