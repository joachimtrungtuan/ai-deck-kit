// Phase-05 validator gaps on 2.x/3.x decks: slide type mismatch against deck.json, variant
// membership against the template snapshot manifest, and blocks[] catalog membership + required
// fields (validation only — rendering of blocks on these schemas is deliberately out of scope).
// Run: npm test
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, readFileSync as read, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const projectRoot = fileURLToPath(new URL("../../..", import.meta.url));
const engineDir = path.join(projectRoot, "engine");
const validator = path.join(engineDir, "skills/presentation-crafting/scripts/validate-slide-content.mjs");

/** Copies the shipped fixture deck, applies edits, validates. edit receives (content, deckDir). */
function validateWithEdit(edit: (content: string, deckDir: string) => string) {
  const dir = mkdtempSync(path.join(tmpdir(), "aideck-validator-gaps-"));
  const deckDir = path.join(dir, "probe.deck");
  cpSync(path.join(engineDir, "examples/showcase.deck"), deckDir, { recursive: true });
  try {
    const result = edit(read(path.join(deckDir, "content.md"), "utf8"), deckDir);
    if (result !== undefined) writeFileSync(path.join(deckDir, "content.md"), result);
    const run = spawnSync(process.execPath, [validator, deckDir], { cwd: projectRoot, encoding: "utf8" });
    return { status: run.status, output: `${run.stdout}${run.stderr}` };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Swaps slide-01's YAML type to another declared type so ids still match deck.json everywhere else. */
const retypeSlide01 = (type: string) => (content: string) => content.replace(/^type: "title"/m, `type: "${type}"`);

test("a slide type that disagrees with deck.json is rejected, not just an id mismatch", () => {
  // Ids still match everywhere; only the type disagrees between the two files.
  const fail = validateWithEdit(retypeSlide01("section-divider"));
  assert.equal(fail.status, 1);
  assert.match(fail.output, /slide type mismatch — deck\.json says "title", content\.md says "section-divider"/);

  const agree = validateWithEdit((content, deckDir) => {
    const manifest = JSON.parse(readFileSync(path.join(deckDir, "deck.json"), "utf8")) as { slides: { id: string; type: string }[] };
    manifest.slides.find((slide) => slide.id === "slide-01")!.type = "section-divider";
    writeFileSync(path.join(deckDir, "deck.json"), `${JSON.stringify(manifest, null, 2)}\n`);
    return retypeSlide01("section-divider")(content);
  });
  assert.equal(agree.status, 0, agree.output);
});

test("layoutVariant membership is checked against the snapshot manifest's phase-04 shapes", () => {
  const undeclared = validateWithEdit((content) => content.replace(/^animation: ".*"$/m, (line) => `${line}\nlayoutVariant: "two-column"`));
  assert.equal(undeclared.status, 1);
  assert.match(undeclared.output, /layoutVariant "two-column" is not declared for type "title"/);

  const declared = validateWithEdit((content, deckDir) => {
    const manifestPath = path.join(deckDir, "template", "template-manifest.json");
    const template = JSON.parse(readFileSync(manifestPath, "utf8")) as Record<string, unknown>;
    template.layoutVariants = { title: [{ name: "hero", rationale: "opens with the product" }] };
    writeFileSync(manifestPath, `${JSON.stringify(template, null, 2)}\n`);
    return content.replace(/^animation: ".*"$/m, (line) => `${line}\nlayoutVariant: "hero"`);
  });
  assert.equal(declared.status, 0, declared.output);
});

test("a type with no declared variants accepts absent or \"default\", nothing else", () => {
  const fallback = validateWithEdit((content) => content.replace(/^animation: ".*"$/m, (line) => `${line}\nlayoutVariant: "default"\nbackgroundVariant: "default"`));
  assert.equal(fallback.status, 0, fallback.output);

  const background = validateWithEdit((content) => content.replace(/^animation: ".*"$/m, (line) => `${line}\nbackgroundVariant: "ink"`));
  assert.equal(background.status, 1);
  assert.match(background.output, /backgroundVariant "ink" is not declared by template "linear-dark"/);
});

test("keyed background variants stay with their own type and never leak to another", () => {
  const withKeyed = (variant: string) => (content: string, deckDir: string) => {
    const manifestPath = path.join(deckDir, "template", "template-manifest.json");
    const template = JSON.parse(readFileSync(manifestPath, "utf8")) as Record<string, unknown>;
    template.backgroundVariants = { "section-divider": [{ name: "ink", rationale: "dark break between parts" }] };
    writeFileSync(manifestPath, `${JSON.stringify(template, null, 2)}\n`);
    return content.replace(/^animation: ".*"$/m, (line) => `${line}\nbackgroundVariant: "${variant}"`);
  };
  // slide-01 is a title slide; "ink" belongs to section-divider only.
  const leaked = validateWithEdit(withKeyed("ink"));
  assert.equal(leaked.status, 1);
  assert.match(leaked.output, /backgroundVariant "ink" is not declared/);

  const fallback = validateWithEdit(withKeyed("default"));
  assert.equal(fallback.status, 0, fallback.output);
});

test("blocks[] on 2.x: catalog membership and required fields are validated", () => {
  const insertBlocks = (yaml: string) => (content: string) => content.replace(/^animation: ".*"$/m, (line) => `${line}\n${yaml}`);
  const unknownType = validateWithEdit(insertBlocks('blocks:\n  - type: "word-cloud"\n    id: "wc"'));
  assert.equal(unknownType.status, 1);
  assert.match(unknownType.output, /block type "word-cloud" is not in block-catalog v1/);

  const missingFields = validateWithEdit(insertBlocks('blocks:\n  - type: "chart"\n    id: "rev"\n    data:\n      series: []'));
  assert.equal(missingFields.status, 1);
  assert.match(missingFields.output, /chart block is missing required field "kind"/);

  const wellFormed = validateWithEdit(insertBlocks('blocks:\n  - type: "stat"\n    id: "arr"\n    data:\n      value: "$1.2M"\n      label: "ARR"'));
  assert.equal(wellFormed.status, 0, wellFormed.output);
});

