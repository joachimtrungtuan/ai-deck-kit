import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { collectExportSize, formatMb } from "../../skills/presentation-crafting/scripts/export-html-size-report.mjs";

test("collectExportSize sums every file below the output directory, largest first", () => {
  const root = mkdtempSync(join(tmpdir(), "aideck-size-"));
  mkdirSync(join(root, "assets"));
  writeFileSync(join(root, "index.html"), "x".repeat(3000));
  writeFileSync(join(root, "assets", "a.png"), "x".repeat(1000));
  writeFileSync(join(root, "assets", "b.png"), "x".repeat(2000));
  const size = collectExportSize(root);
  assert.equal(size.totalBytes, 6000);
  assert.deepEqual(size.files.map((file) => file.path.split("/").pop()), ["index.html", "b.png", "a.png"]);
  rmSync(root, { recursive: true, force: true });
});

test("a missing output directory reports zero", () => {
  const size = collectExportSize(join(tmpdir(), "aideck-size-missing-dir"));
  assert.deepEqual(size, { totalBytes: 0, files: [] });
});

test("formatMb prints megabytes with one decimal", () => {
  assert.equal(formatMb(25 * 1024 * 1024), "25.0");
  assert.equal(formatMb(0), "0.0");
});
