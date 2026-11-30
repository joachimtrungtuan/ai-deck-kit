import assert from "node:assert/strict";
import test from "node:test";
import { declaredAssetKeys, unreferencedDeclaredAssets } from "../../preview-app/deck-asset-table.ts";

const fence = (assets: string, ...body: string[]) =>
  ["## Slide 1", "```yaml", `id: "s1"`, 'type: "image"', assets, ...body, "```"].join("\n");

test("declared assets: entries are collected and normalized to assets/ keys", () => {
  const content = fence('assets: ["assets/photo.png", "chart.svg"]');
  assert.deepEqual(declaredAssetKeys(content), ["assets/photo.png", "assets/chart.svg"]);
});

test("a ./assets/ entry normalizes to the same key a slide renders", () => {
  const content = fence('assets: ["./assets/photo.png"]', 'image: "assets/photo.png"');
  assert.deepEqual(declaredAssetKeys(content), ["assets/photo.png"]);
  assert.deepEqual(unreferencedDeclaredAssets(content), []);
});

test("an empty or absent assets: list declares nothing", () => {
  assert.deepEqual(declaredAssetKeys(fence("assets: []")), []);
  assert.deepEqual(declaredAssetKeys(['## Slide 1', "```yaml", 'id: "s1"', "```"].join("\n")), []);
});

test("unreferencedDeclaredAssets names only entries no slide renders", () => {
  const content = [
    fence('assets: ["assets/used.png", "assets/orphan.png"]', "title: Intro", 'image: "assets/used.png"'),
  ].join("\n");
  assert.deepEqual(unreferencedDeclaredAssets(content), ["assets/orphan.png"]);
});

test("render-prop references keep an entry off the unreferenced list even when declared on another slide", () => {
  const content = [
    fence('assets: ["assets/orphan.png"]'),
    "## Slide 2",
    "```yaml",
    'id: "s2"',
    'type: "image"',
    'image: "assets/orphan.png"',
    "```",
  ].join("\n");
  assert.deepEqual(unreferencedDeclaredAssets(content), []);
});
