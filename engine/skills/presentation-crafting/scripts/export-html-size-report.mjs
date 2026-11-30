import fs from "node:fs";
import path from "node:path";

/**
 * Collects the deliverable size of an export output directory: every file below it,
 * largest first. `single` exports hold one index.html; `web` exports add assets/.
 */
export function collectExportSize(outDir) {
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) files.push({ path: full, bytes: fs.statSync(full).size });
    }
  };
  if (fs.existsSync(outDir)) walk(outDir);
  files.sort((a, b) => b.bytes - a.bytes);
  const totalBytes = files.reduce((sum, file) => sum + file.bytes, 0);
  return { totalBytes, files };
}

/** Megabytes with one decimal, for size reports. */
export function formatMb(bytes) {
  return (bytes / (1024 * 1024)).toFixed(1);
}
