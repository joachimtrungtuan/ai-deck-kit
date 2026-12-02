import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after } from "node:test";
import { loadTemplateDefinition } from "../../preview-app/template-definition-loading.ts";

test("the preview reads slide types and layout variants recorded with a rationale by name", () => {
  const root = mkdtempSync(join(tmpdir(), "aideck-template-definition-"));
  after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "layouts"), { recursive: true });
  writeFileSync(join(root, "template-manifest.json"), JSON.stringify({
    name: "sample",
    displayName: "Sample",
    supportedSlideTypes: [{ name: "title", rationale: "Opens every talk." }],
    layoutVariants: { title: ["centered", { name: "split", rationale: "Image-led openers." }] },
  }));
  writeFileSync(join(root, "layouts", "layout-index.json"), JSON.stringify({ title: { component: "SampleTitle", source: "title.tsx" } }));
  writeFileSync(join(root, "layouts", "title.tsx"), "export function SampleTitle() { return null; }\n");
  writeFileSync(join(root, "design-system.css"), ".sample-deck {}\n");

  const definition = loadTemplateDefinition(root, new Set());
  assert.deepEqual(definition.manifest.supportedSlideTypes, ["title"]);
  assert.deepEqual(definition.manifest.layoutVariants, { title: ["centered", "split"] });
});
