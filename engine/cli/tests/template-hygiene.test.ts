// The escalation ladder's evidence trail (Art. 3) and the version-bump trail (Art. 4) are enforced
// as verify warnings: missing rationales, single-use variants and types, unbumped edits, and the
// SVG font rule (Art. 7). These tests pin the warning logic and the manifest shapes it reads.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { rehashTemplate, templateContentHash, validateTemplateManifest } from "../lib/templates.ts";
import type { TemplateManifest } from "../lib/templates.ts";
import { svgAssetWarnings, templateHygieneWarnings } from "../lib/template-hygiene.ts";
import type { Workspace } from "../lib/types.ts";

function manifest(overrides: Partial<TemplateManifest> = {}): TemplateManifest {
  return {
    name: "sample",
    displayName: "Sample",
    templateVersion: "1.0.0",
    contentSchemaVersion: "3.2.0",
    slideTypeCatalog: "v2",
    runtime: ["react"],
    iconFamily: "phosphor-react",
    defaultAnimation: "gentle-rise",
    supportedAnimations: ["gentle-rise"],
    supportedSlideTypes: ["title"],
    ...overrides,
  };
}

function fixtureWorkspace(): Workspace {
  const root = mkdtempSync(join(tmpdir(), "aideck-hygiene-"));
  mkdirSync(join(root, "decks"), { recursive: true });
  return {
    root,
    engineRoot: join(root, "engine"),
    decksRoot: join(root, "decks"),
    pointerPath: join(root, "ai-deck-kit.json"),
    pointer: { engineRoot: "engine", decksRoot: "decks", engineVersion: "0.1.0" },
  };
}

function writeBundle(workspace: Workspace, manifest: TemplateManifest): string {
  const bundleRoot = join(workspace.root, "templates", `${manifest.name}.template`);
  mkdirSync(join(bundleRoot, "layouts"), { recursive: true });
  writeFileSync(join(bundleRoot, "template-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  return bundleRoot;
}

function writeDeck(workspace: Workspace, slug: string, templateName: string, slides: { type: string; layoutVariant?: string; backgroundVariant?: string }[]): void {
  const deckRoot = join(workspace.decksRoot, `${slug}.deck`);
  mkdirSync(deckRoot, { recursive: true });
  writeFileSync(join(deckRoot, "deck.json"), `${JSON.stringify({ slug, template: { set: templateName, version: "1.0.0" } }, null, 2)}\n`);
  const fence = slides
    .map(
      (slide) =>
        [
          "## Slide 01: whatever",
          "```yaml",
          `id: slide-${Math.random().toString(36).slice(2, 7)}`,
          `type: ${slide.type}`,
          ...(slide.layoutVariant ? [`layoutVariant: ${slide.layoutVariant}`] : []),
          ...(slide.backgroundVariant ? [`backgroundVariant: ${slide.backgroundVariant}`] : []),
          "```",
        ].join("\n"),
    )
    .join("\n\n");
  writeFileSync(join(deckRoot, "content.md"), `${fence}\n`);
}

test("the ladder manifest form is accepted: records with rationale, keyed background variants", () => {
  const errors = validateTemplateManifest(
    manifest({
      supportedSlideTypes: [{ name: "title", rationale: "opens every talk" }, "text-statement"],
      layoutVariants: { title: [{ name: "split", rationale: "two voices" }, "plain"], "text-statement": ["plain"] },
      backgroundVariants: { title: [{ name: "ink", rationale: "closing drama" }], "text-statement": ["paper"] },
    }),
  );
  assert.deepEqual(errors, []);
});

test("the 1.x plain-string form still validates untouched", () => {
  const errors = validateTemplateManifest(
    manifest({ layoutVariants: { title: ["plain", "split"] }, backgroundVariants: ["ink"] }),
  );
  assert.deepEqual(errors, []);
});

test("malformed variant records and duplicate names are manifest errors", () => {
  const badType = validateTemplateManifest(manifest({ supportedSlideTypes: [{ rationale: "no name" }] } as unknown as Partial<TemplateManifest>));
  assert.match(badType.join(" "), /supportedSlideTypes entries must be/);

  const badEntry = validateTemplateManifest(manifest({ layoutVariants: { title: [{ name: "split", rationale: 42 }] } } as unknown as Partial<TemplateManifest>));
  assert.match(badEntry.join(" "), /layoutVariants\.title entries must be/);

  const duplicate = validateTemplateManifest(manifest({ backgroundVariants: { title: ["plain", "plain"] } }));
  assert.match(duplicate.join(" "), /backgroundVariants\.title must not contain duplicates/);
});

test("a variant or slide type without a recorded rationale draws a warning citing Art. 3", () => {
  const workspace = fixtureWorkspace();
  writeBundle(
    workspace,
    manifest({
      supportedSlideTypes: [{ name: "title" }],
      layoutVariants: { title: [{ name: "split" }] },
      backgroundVariants: { title: [{ name: "ink" }] },
    }),
  );

  const warnings = templateHygieneWarnings(workspace, "sample");
  assert.equal(warnings.length, 3);
  warnings.forEach((warning) => assert.match(warning, /\(Art\. 3\)$/));
  assert.match(warnings[0], /slide type "title" has no recorded rationale/);
  assert.match(warnings[1], /layout variant "split" on type "title" has no recorded rationale/);
  assert.match(warnings[2], /background variant "ink" on type "title" has no recorded rationale/);
});

test("a variant used by a single deck slide is warned; reuse across two decks is not", () => {
  const workspace = fixtureWorkspace();
  writeBundle(workspace, manifest({ layoutVariants: { title: [{ name: "split", rationale: "two voices" }] }, supportedSlideTypes: ["title"] }));
  writeDeck(workspace, "talk", "sample", [{ type: "title", layoutVariant: "split" }]);
  writeDeck(workspace, "other", "sample", [{ type: "title", layoutVariant: "split" }]);

  assert.deepEqual(templateHygieneWarnings(workspace, "sample"), []);

  const singleUse = fixtureWorkspace();
  writeBundle(singleUse, manifest({ layoutVariants: { title: [{ name: "split", rationale: "x" }] }, supportedSlideTypes: ["title"] }));
  writeDeck(singleUse, "talk", "sample", [{ type: "title", layoutVariant: "split" }]);
  const single = templateHygieneWarnings(singleUse, "sample");
  // Two warnings: the layout variant and the slide type are both single-use in a one-slide workspace.
  assert.equal(single.length, 2);
  assert.match(single.find((warning) => warning.includes("layout variant"))!, /layout variant "split" on type "title" is used by a single slide/);
  single.filter((warning) => warning.includes("layout variant")).forEach((warning) => assert.match(warning, /\(Art\. 3\)$/));
});

test("a slide type used by exactly one slide is warned", () => {
  const workspace = fixtureWorkspace();
  writeBundle(workspace, manifest({ supportedSlideTypes: [{ name: "title", rationale: "opens" }, { name: "chart-wall", rationale: "extra" }] }));
  writeDeck(workspace, "talk", "sample", [{ type: "title" }, { type: "chart-wall" }, { type: "title" }]);

  const warnings = templateHygieneWarnings(workspace, "sample");
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /slide type "chart-wall" is used by a single slide/);
});

test("a template edited without a version bump is warned; rehashing or bumping clears it", () => {
  const workspace = fixtureWorkspace();
  const bundleRoot = writeBundle(workspace, manifest({ contentHash: "deadbeef" }));

  const warnings = templateHygieneWarnings(workspace, "sample");
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /files changed since templateVersion 1\.0\.0 was recorded/);
  assert.match(warnings[0], /\(Art\. 4\)$/);

  rehashTemplate(bundleRoot);
  assert.deepEqual(templateHygieneWarnings(workspace, "sample"), []);
});

test("a manifest with no contentHash is not flagged — the field postdates bundles in the wild", () => {
  const workspace = fixtureWorkspace();
  writeBundle(workspace, manifest());
  assert.deepEqual(templateHygieneWarnings(workspace, "sample"), []);
});

test("templateContentHash ignores the manifest's own contentHash field", () => {
  const workspace = fixtureWorkspace();
  const bundleRoot = writeBundle(workspace, manifest());
  const recorded = rehashTemplate(bundleRoot);

  const touched = templateContentHash(bundleRoot);
  assert.equal(touched, recorded);

  writeFileSync(join(bundleRoot, "layouts", "extra.tsx"), "export const Extra = () => null;\n");
  assert.notEqual(templateContentHash(bundleRoot), recorded);
});

test("a dot-directory inside a template bundle does not change its content hash", () => {
  const bundleRoot = mkdtempSync(join(tmpdir(), "aideck-hash-dotdir-"));
  try {
    writeFileSync(join(bundleRoot, "design-system.css"), ":root {}\n");
    const before = templateContentHash(bundleRoot);
    mkdirSync(join(bundleRoot, ".git"), { recursive: true });
    writeFileSync(join(bundleRoot, ".git", "HEAD"), "ref: refs/heads/main\n");
    assert.equal(templateContentHash(bundleRoot), before);
  } finally {
    rmSync(bundleRoot, { recursive: true, force: true });
  }
});

test("SVGs that embed font data or name undeclared fonts are flagged; a recorded handcrafted override is not", () => {
  const workspace = fixtureWorkspace();
  const deckRoot = join(workspace.decksRoot, "talk.deck");
  mkdirSync(join(deckRoot, "assets"), { recursive: true });
  const template = manifest({ fonts: ["inter", "jetbrains-mono"] });

  writeFileSync(join(deckRoot, "assets", "embedded.svg"), '<svg xmlns="http://www.w3.org/2000/svg"><style>@font-face { font-family: X; src: url(data:font/woff2;base64,AAAA); }</style></svg>\n');
  writeFileSync(join(deckRoot, "assets", "foreign-font.svg"), '<svg xmlns="http://www.w3.org/2000/svg"><text font-family="Comic Sans">hi</text></svg>\n');
  writeFileSync(join(deckRoot, "assets", "declared-font.svg"), '<svg xmlns="http://www.w3.org/2000/svg"><text font-family="JetBrains Mono">hi</text></svg>\n');
  writeFileSync(join(deckRoot, "assets", "handcrafted.svg"), '<!-- ai-deck-kit: handcrafted — a logo trace, not a diagram -->\n<svg xmlns="http://www.w3.org/2000/svg"><text font-family="Comic Sans">hi</text></svg>\n');

  const warnings = svgAssetWarnings(deckRoot, template);
  assert.equal(warnings.length, 2);
  assert.match(warnings[0], /assets\/embedded\.svg: embeds font data/);
  assert.match(warnings[0], /\(Art\. 7\)$/);
  assert.match(warnings[1], /assets\/foreign-font\.svg: font-family "Comic Sans" is not declared/);
});

test("a deck whose template declares no fonts gets the font-data flag but not the family check", () => {
  const workspace = fixtureWorkspace();
  const deckRoot = join(workspace.decksRoot, "talk.deck");
  mkdirSync(join(deckRoot, "assets"), { recursive: true });
  writeFileSync(join(deckRoot, "assets", "plain.svg"), '<svg xmlns="http://www.w3.org/2000/svg"><text font-family="Inter">hi</text></svg>\n');

  assert.deepEqual(svgAssetWarnings(deckRoot, manifest({})), []);
});

test("a font-family set by a CSS rule inside <style> is checked; one inside @font-face is not", () => {
  const workspace = fixtureWorkspace();
  const deckRoot = join(workspace.decksRoot, "talk.deck");
  mkdirSync(join(deckRoot, "assets"), { recursive: true });
  writeFileSync(join(deckRoot, "assets", "styled.svg"), '<svg xmlns="http://www.w3.org/2000/svg"><style>text { font-family: "Comic Sans"; }</style><text>hi</text></svg>\n');

  const warnings = svgAssetWarnings(deckRoot, manifest({ fonts: ["inter"] }));
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /assets\/styled\.svg: font-family "Comic Sans" is not declared/);
});

test("a CSS font stack is read as its first family, not one hyphenated blob", () => {
  const workspace = fixtureWorkspace();
  const deckRoot = join(workspace.decksRoot, "talk.deck");
  mkdirSync(join(deckRoot, "assets"), { recursive: true });
  writeFileSync(join(deckRoot, "assets", "stack.svg"), '<svg xmlns="http://www.w3.org/2000/svg"><text font-family="JetBrains Mono, sans-serif">hi</text></svg>\n');

  assert.deepEqual(svgAssetWarnings(deckRoot, manifest({ fonts: ["jetbrains-mono"] })), []);
});

test("a 1.x list-form backgroundVariants is covered by the single-use warning", () => {
  const workspace = fixtureWorkspace();
  writeBundle(workspace, manifest({ backgroundVariants: [{ name: "ink", rationale: "drama" }] }));
  writeDeck(workspace, "talk", "sample", [{ type: "title", backgroundVariant: "ink" }]);

  const warnings = templateHygieneWarnings(workspace, "sample");
  // The slide type itself is single-use too in a one-slide deck; the list-form variant must also appear.
  assert.equal(warnings.length, 2);
  assert.match(warnings.find((warning) => warning.includes("background variant"))!, /background variant "ink" is used by a single slide/);
});

test("machine litter (.DS_Store) does not flip the content fingerprint", () => {
  const workspace = fixtureWorkspace();
  const bundleRoot = writeBundle(workspace, manifest());
  const recorded = rehashTemplate(bundleRoot);

  writeFileSync(join(bundleRoot, ".DS_Store"), "litter");
  assert.equal(templateContentHash(bundleRoot), recorded);
  assert.deepEqual(templateHygieneWarnings(workspace, "sample"), []);
});

test("regenerating schema guidance is not an unbumped edit — guidance derives from the hashed manifest", () => {
  const workspace = fixtureWorkspace();
  const bundleRoot = writeBundle(workspace, manifest());
  rehashTemplate(bundleRoot);

  writeFileSync(join(bundleRoot, "schema-guidance.md"), "# regenerated guidance\n");
  writeFileSync(join(bundleRoot, "schema-guidance.md.backup"), "# previous guidance\n");
  assert.deepEqual(templateHygieneWarnings(workspace, "sample"), []);
});
