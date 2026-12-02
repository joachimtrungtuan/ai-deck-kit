// The boundary block is written where agents actually read it: the project's root governance
// files, not the kit folder. These tests pin the walk-up rule, the marker contract, the
// old-marker migration, and the stale-copy cleanup an upgrade offers.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import {
  ensureProjectAgentRules,
  findStaleProjectAgentRules,
  offerProjectAgentRules,
  removeProjectAgentRules,
} from "../lib/project-agent-rules.ts";

const LEGACY_START = "<!-- BEGIN AI Deck Kit boundary -->";
const LEGACY_END = "<!-- END AI Deck Kit boundary -->";
const MARKER_START = "<!-- BEGIN ai-deck-kit -->";
const MARKER_END = "<!-- END ai-deck-kit -->";

test("a kit in a subfolder writes the block into the governance files above it, with prefixed paths", () => {
  const root = gitRepo();
  writeFileSync(join(root, "AGENTS.md"), "# Project rules\n\nUser text lives here.\n");
  const kit = join(root, "slides");
  mkdirSync(kit);

  const results = ensureProjectAgentRules(kit, "engine", true);

  assert.equal(results["AGENTS.md"], "updated");
  assert.equal(results["CLAUDE.md"], "created");
  assert.equal("GEMINI.md" in results, false);
  const agents = readFileSync(join(root, "AGENTS.md"), "utf8");
  assert.match(agents, /# Project rules\n\nUser text lives here\./);
  assert.match(agents, new RegExp(`${escapeRegExp(MARKER_START)}`));
  assert.match(agents, /slides\/engine\/CONSTITUTION\.md/);
  assert.match(agents, /[Rr]ead the constitution before any AI Deck Kit action/);
  assert.equal(existsSync(join(kit, "AGENTS.md")), false);
  assert.equal(existsSync(join(kit, "CLAUDE.md")), false);
});

test("a kit at the project root gets unprefixed paths and identical blocks in every file", () => {
  const root = gitRepo();

  ensureProjectAgentRules(root, "engine", true);

  const agents = readFileSync(join(root, "AGENTS.md"), "utf8");
  const claude = readFileSync(join(root, "CLAUDE.md"), "utf8");
  assert.match(agents, /engine\/CONSTITUTION\.md/);
  assert.match(agents, /[Rr]ead the constitution before any AI Deck Kit action/);
  assert.equal(blockOf(agents), blockOf(claude));
  assert.doesNotMatch(agents, /slides\//);
});

test("without a git repository the walk stops at the workspace, even when a parent holds rules files", () => {
  const root = mkdtempSync(join(tmpdir(), "aideck-agent-rules-"));
  writeFileSync(join(root, "AGENTS.md"), "# Parent rules — not this project's\n");
  const kit = join(root, "slides");
  mkdirSync(kit);

  assert.deepEqual(ensureProjectAgentRules(kit, "engine", false), { "AGENTS.md": "skipped", "CLAUDE.md": "skipped" });
  assert.equal(readFileSync(join(root, "AGENTS.md"), "utf8"), "# Parent rules — not this project's\n");

  ensureProjectAgentRules(kit, "engine", true);
  assert.match(readFileSync(join(kit, "AGENTS.md"), "utf8"), new RegExp(escapeRegExp(MARKER_START)));
  assert.equal(readFileSync(join(root, "AGENTS.md"), "utf8"), "# Parent rules — not this project's\n");
});

test("a block under the old markers is migrated in place, keeping the user's words around it", () => {
  const root = gitRepo();
  writeFileSync(
    join(root, "AGENTS.md"),
    `# Rules\n\nBefore the block.\n\n${LEGACY_START}\n## AI Deck Kit — old wording\n${LEGACY_END}\n\nAfter the block.\n`,
  );

  ensureProjectAgentRules(join(root, "slides"), "engine", true);

  const agents = readFileSync(join(root, "AGENTS.md"), "utf8");
  assert.match(agents, /Before the block\./);
  assert.match(agents, /After the block\./);
  assert.match(agents, new RegExp(escapeRegExp(MARKER_START)));
  assert.equal(agents.includes(LEGACY_START), false);
  assert.equal(agents.includes(LEGACY_END), false);
  assert.equal(countOf(agents, MARKER_START), 1);
});

test("a rerun leaves every rules file byte-identical", () => {
  const root = gitRepo();
  ensureProjectAgentRules(root, "engine", true);
  const before = [readFileSync(join(root, "AGENTS.md"), "utf8"), readFileSync(join(root, "CLAUDE.md"), "utf8")];

  const results = ensureProjectAgentRules(root, "engine", true);

  assert.deepEqual(results, { "AGENTS.md": "unchanged", "CLAUDE.md": "unchanged" });
  assert.deepEqual([readFileSync(join(root, "AGENTS.md"), "utf8"), readFileSync(join(root, "CLAUDE.md"), "utf8")], before);
});

test("an existing GEMINI.md receives the block; a missing one is never created", () => {
  const withGemini = gitRepo();
  writeFileSync(join(withGemini, "GEMINI.md"), "# Gemini guidance\n");
  ensureProjectAgentRules(withGemini, "engine", true);
  assert.match(readFileSync(join(withGemini, "GEMINI.md"), "utf8"), new RegExp(escapeRegExp(MARKER_START)));

  const withoutGemini = gitRepo();
  ensureProjectAgentRules(withoutGemini, "engine", true);
  assert.equal(existsSync(join(withoutGemini, "GEMINI.md")), false);
});

test("an upgrade finds a stale block left in the kit folder, reports it without a TTY, and removes it on request", () => {
  const root = gitRepo();
  writeFileSync(join(root, "AGENTS.md"), "# Governance\n");
  const kit = join(root, "slides");
  mkdirSync(kit);
  writeFileSync(join(kit, "AGENTS.md"), `# Kit notes\n\n${LEGACY_START}\nold block\n${LEGACY_END}\n`);
  writeFileSync(join(kit, "GEMINI.md"), `# Gemini\n\n${LEGACY_START}\nold block\n${LEGACY_END}\n`);

  // The kit GEMINI.md is a refresh target, never a stale copy.
  assert.deepEqual(findStaleProjectAgentRules(kit), ["AGENTS.md"]);

  // Non-interactive: report only, nothing is removed.
  offerProjectAgentRules(kit, "engine", false);
  assert.match(readFileSync(join(kit, "AGENTS.md"), "utf8"), /old block/);
  assert.match(readFileSync(join(root, "AGENTS.md"), "utf8"), new RegExp(escapeRegExp(MARKER_START)));

  const removed = removeProjectAgentRules(kit);
  assert.deepEqual(removed, ["../AGENTS.md", "AGENTS.md", "GEMINI.md"]);
  assert.match(readFileSync(join(root, "AGENTS.md"), "utf8"), /^# Governance\n$/);
  assert.match(readFileSync(join(kit, "AGENTS.md"), "utf8"), /^# Kit notes\n$/);
  assert.match(readFileSync(join(kit, "GEMINI.md"), "utf8"), /^# Gemini\n$/);
});

test("removeProjectAgentRules strips the current markers too", () => {
  const root = gitRepo();
  ensureProjectAgentRules(root, "engine", true);

  assert.deepEqual(removeProjectAgentRules(root), ["AGENTS.md", "CLAUDE.md"]);
  assert.equal(readFileSync(join(root, "AGENTS.md"), "utf8"), "# AI agent guidance\n");
  assert.equal(readFileSync(join(root, "CLAUDE.md"), "utf8"), "# Claude Code guidance\n");
});

test("the nearest ancestor with rules files wins over the git root", () => {
  const root = gitRepo();
  const kit = join(root, "apps", "site");
  mkdirSync(kit, { recursive: true });
  writeFileSync(join(root, "AGENTS.md"), "# Repo root rules\n");
  writeFileSync(join(root, "apps", "AGENTS.md"), "# App-level rules\n");

  ensureProjectAgentRules(kit, "engine", true);

  // Paths are relative to the governance root, where the block is read: from apps/, the kit is site/.
  assert.match(readFileSync(join(root, "apps", "AGENTS.md"), "utf8"), /site\/engine\/CONSTITUTION\.md/);
  assert.doesNotMatch(readFileSync(join(root, "apps", "AGENTS.md"), "utf8"), /apps\/site\//);
  assert.equal(readFileSync(join(root, "AGENTS.md"), "utf8"), "# Repo root rules\n");
});

test("a .git file (a linked worktree) bounds the walk just like a .git directory", () => {
  const root = mkdtempSync(join(tmpdir(), "aideck-agent-rules-"));
  writeFileSync(join(root, ".git"), "gitdir: /somewhere/else/worktrees/site\n");
  const kit = join(root, "slides");
  mkdirSync(kit);

  // No rules file anywhere, so the git root itself is the governance root — one level up, not higher.
  ensureProjectAgentRules(kit, "engine", true);
  assert.match(readFileSync(join(root, "AGENTS.md"), "utf8"), /slides\/engine\/CONSTITUTION\.md/);
});

test("a GEMINI.md kept inside the kit folder is refreshed when the governance root is above it", () => {
  const root = gitRepo();
  writeFileSync(join(root, "AGENTS.md"), "# Governance\n");
  const kit = join(root, "slides");
  mkdirSync(kit);
  writeFileSync(join(kit, "GEMINI.md"), "# Gemini guidance\n");

  ensureProjectAgentRules(kit, "engine", true);

  assert.match(readFileSync(join(kit, "GEMINI.md"), "utf8"), new RegExp(escapeRegExp(MARKER_START)));
  assert.match(readFileSync(join(kit, "GEMINI.md"), "utf8"), /# Gemini guidance/);
  assert.equal(existsSync(join(root, "GEMINI.md")), false);
  // Read from inside the kit folder, so the path carries no kit prefix.
  assert.match(readFileSync(join(kit, "GEMINI.md"), "utf8"), /`engine\/CONSTITUTION\.md`/);
  assert.deepEqual(findStaleProjectAgentRules(kit), []);
});

test("a GEMINI.md at both the governance root and the kit folder reports each one", () => {
  const root = gitRepo();
  writeFileSync(join(root, "AGENTS.md"), "# Governance\n");
  writeFileSync(join(root, "GEMINI.md"), "# Root Gemini\n");
  const kit = join(root, "slides");
  mkdirSync(kit);
  writeFileSync(join(kit, "GEMINI.md"), "# Kit Gemini\n");

  const results = ensureProjectAgentRules(kit, "engine", true);

  assert.equal(results["GEMINI.md"], "updated");
  assert.equal(results["slides/GEMINI.md"], "updated");
  assert.match(readFileSync(join(root, "GEMINI.md"), "utf8"), /slides\/engine\/CONSTITUTION\.md/);
});

test("the block is a short pointer that names the constitution instead of restating the rules", () => {
  const root = gitRepo();

  ensureProjectAgentRules(root, "engine", true);

  const agents = readFileSync(join(root, "AGENTS.md"), "utf8");
  const block = blockOf(agents);
  // ~10 lines: title, blank lines, the path, the read-first requirement, the citation promise.
  const lineCount = block.split("\n").length;
  assert.ok(lineCount <= 14, `pointer block grew to ${lineCount} lines`);
  assert.match(block, /engine\/CONSTITUTION\.md/);
  // No restated boundary table — the constitution is the single rulebook.
  assert.doesNotMatch(block, /READ-ONLY/);
  assert.doesNotMatch(block, /```/);
});

function gitRepo(): string {
  const root = mkdtempSync(join(tmpdir(), "aideck-agent-rules-"));
  const result = spawnSync("git", ["init", "-q"], { cwd: root });
  assert.equal(result.status, 0, "git init failed in the fixture");
  return root;
}

/** The region between the current markers, exactly as the file holds it. */
function blockOf(text: string): string {
  const start = text.indexOf(MARKER_START);
  const end = text.indexOf(MARKER_END) + MARKER_END.length;
  assert.notEqual(text.indexOf(MARKER_START), -1);
  return text.slice(start, end);
}

function countOf(text: string, needle: string): number {
  return text.split(needle).length - 1;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
