import assert from "node:assert/strict";
import { rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { after, test } from "node:test";
import { engineRoot, workspaceWithDeck } from "./export-deck-fixture.ts";

const exportScript = join(engineRoot, "skills", "presentation-crafting", "scripts", "export-standalone-html.mjs");

test("export runs the deck validator by default and aborts an invalid deck before rendering", () => {
  const { work, deck } = workspaceWithDeck();
  after(() => rmSync(work, { recursive: true, force: true }));
  // The probe fence declares no metadata and no prose sections, so validation must fail.
  const content = ["## Slide 01 (slide-01)", "```yaml", 'id: "slide-01"', 'type: "full-bleed-image"', "```", ""].join("\n");
  writeFileSync(join(deck, "content.md"), content);
  const result = spawnSync(process.execPath, [exportScript, "--deck", deck, "--out", join(work, "out")], { encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.match(result.stdout + result.stderr, /Export aborted: deck validation failed/);
  assert.match(result.stdout + result.stderr, /missing ### Speaker Notes section/);
});

test("a valid deck exports without --skip-validate and reports its size", () => {
  const { work, deck } = workspaceWithDeck();
  after(() => rmSync(work, { recursive: true, force: true }));
  const result = spawnSync(process.execPath, [exportScript, "--deck", deck, "--out", join(work, "out")], { encoding: "utf8" });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.match(result.stdout + result.stderr, /Export size: \d+(\.\d+)? MB/);
});
