// `gen scaffold` turns an approved Markdown outline into a deck skeleton: one stub per section,
// with deck.json and content.md agreeing on every slide. A bad outline must fail before any deck exists.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test, { after } from "node:test";
import { runGeneration } from "../commands/generation.ts";
import { parseSections } from "../lib/deck.ts";
import type { DeckManifest } from "../lib/types.ts";

const ENGINE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

/** A throwaway project that uses this repository's engine, entered as the working directory. */
function enterWorkspace(): string {
  const root = mkdtempSync(join(tmpdir(), "aideck-gen-scaffold-"));
  const engineVersion = JSON.parse(readFileSync(join(ENGINE_ROOT, "engine.version.json"), "utf8")).engineVersion;
  writeFileSync(join(root, "ai-deck-kit.json"), `${JSON.stringify({ engineRoot: ENGINE_ROOT, decksRoot: "decks", engineVersion })}\n`);
  const previous = process.cwd();
  process.chdir(root);
  after(() => {
    process.chdir(previous);
    rmSync(root, { recursive: true, force: true });
  });
  return root;
}

function quietly(run: () => void): void {
  const log = console.log;
  console.log = () => {};
  try {
    run();
  } finally {
    console.log = log;
  }
}

test("each outline section becomes a slide stub, in sync across deck.json and content.md", () => {
  const root = enterWorkspace();
  writeFileSync(join(root, "outline.md"), "# Quarterly Review\n\n## Where we stand\nnotes\n\n## What changed\n\n## Next steps\n");
  quietly(() => runGeneration(["scaffold", "review", "--outline", "outline.md"]));
  const deckRoot = join(root, "decks", "review.deck");
  const manifest = JSON.parse(readFileSync(join(deckRoot, "deck.json"), "utf8")) as DeckManifest;
  assert.equal(manifest.title, "Quarterly Review");
  assert.deepEqual(manifest.slides.map((slide) => slide.id), ["slide-01", "slide-02", "slide-03", "slide-04"]);
  assert.deepEqual(manifest.generation, { source: "outline", params: { headings: ["Where we stand", "What changed", "Next steps"] } });
  const content = readFileSync(join(deckRoot, "content.md"), "utf8");
  assert.equal(parseSections(content).sections.length, manifest.slides.length);
  for (const title of ["Where we stand", "What changed", "Next steps"]) assert.match(content, new RegExp(title));
});

test("a missing outline file fails before a deck is created", () => {
  const root = enterWorkspace();
  assert.throws(() => runGeneration(["scaffold", "talk", "--outline", "absent.md"]), /Outline file not found: absent\.md/);
  assert.equal(existsSync(join(root, "decks", "talk.deck")), false);
});

test("an outline without headings fails before a deck is created", () => {
  const root = enterWorkspace();
  writeFileSync(join(root, "outline.md"), "just some prose\n- and a list\n");
  assert.throws(() => runGeneration(["scaffold", "talk", "--outline", "outline.md"]), /Outline has no Markdown headings/);
  assert.equal(existsSync(join(root, "decks", "talk.deck")), false);
});

test("scaffold without an outline names the flag", () => {
  assert.throws(() => runGeneration(["scaffold", "talk"]), /--outline requires/);
  assert.throws(() => runGeneration(["scaffold"]), /--outline <file>/);
});
