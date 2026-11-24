// Everything the kit can check about a workspace by reading it — no machine probing, no writes.
//
// `doctor` prints this after its prerequisite checks, and the agent verifier hook runs it at the end
// of every editing pass. That second caller is why it stays read-only and free of subprocesses other
// than the deck validator: it runs constantly, and anything slow or mutating here would be felt.
// Per-deck content validation spawns one Node process per deck; they run concurrently (not serially)
// so the wall-clock cost stays close to the slowest single deck rather than growing with deck count.
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { readJson } from "../lib/fs.ts";
import { LEGACY_CONTENT_SCHEMA_VERSION } from "../lib/deck.ts";
import { deckBundles, deckDrift, describeDrift, snapshotEdits } from "../lib/deck-template-sync.ts";
import { describeEngineDrift, engineDrift, hasEngineDrift } from "../lib/engine-integrity.ts";
import { previewRuntimeBinary, previewRuntimeReady } from "../lib/engine-dependencies.ts";
import { projectTemplatesRoot, validateTemplateBundle } from "../lib/templates.ts";
import type { TemplateManifest } from "../lib/templates.ts";
import { svgAssetWarnings, templateHygieneWarnings } from "../lib/template-hygiene.ts";
import { templateSourceErrors } from "../lib/template-source-syntax.ts";
import type { Workspace } from "../lib/types.ts";

export type VerifyReport = { errors: string[]; notes: string[]; decks: number; templates: number };

type EngineVersion = {
  engineVersion?: string;
  contentSchemaVersion?: string;
  supportedContentSchemaMajors?: number[];
  supportedSlideTypeCatalogs?: string[];
};

/** How many changed files to name before summarising; keeps a bulk edit from flooding the caller. */
const MAX_LISTED = 20;

export async function verifyWorkspace(workspace: Workspace): Promise<VerifyReport> {
  const errors: string[] = [];
  const notes: string[] = [];
  if (!existsSync(workspace.engineRoot)) errors.push(`Engine root missing: ${workspace.engineRoot}`);
  if (!existsSync(workspace.decksRoot)) errors.push(`Decks root missing: ${workspace.decksRoot}`);
  if (existsSync(workspace.engineRoot) && !previewRuntimeReady(workspace.engineRoot)) {
    errors.push(`Preview runtime is not installed (${previewRuntimeBinary(workspace.engineRoot)} is missing). Run "aideck reinstall".`);
  }
  checkEngine(workspace, errors);
  const version = checkEngineVersion(workspace, errors);
  const templates = checkTemplates(workspace, errors, notes);
  const decks = deckBundles(workspace);
  await Promise.all(decks.map((bundle) => checkDeck(workspace, bundle, version, errors, notes)));
  checkStrays(workspace, errors);
  return { errors, notes, decks: decks.length, templates };
}

export async function verifyCommand(workspace: Workspace): Promise<void> {
  const report = await verifyWorkspace(workspace);
  printVerifyReport(report);
  if (report.errors.length) process.exitCode = 1;
}

export function printVerifyReport(report: VerifyReport): void {
  if (report.notes.length) {
    console.log("Notes (warnings, not blockers):");
    report.notes.forEach((note) => console.log(`- ${note}`));
    console.log("");
  }
  if (report.errors.length) {
    console.error("Found problems:");
    report.errors.forEach((error) => console.error(`- ${error}`));
    return;
  }
  console.log(`Verified: ${report.templates} template${report.templates === 1 ? "" : "s"}, ${report.decks} deck${report.decks === 1 ? "" : "s"}.`);
}

/**
 * Name every file edited inside the installed engine. This is the only place such an edit surfaces:
 * `init` gitignores the engine, so git never shows it, and `upgrade` replaces the tree wholesale.
 * Silent when no integrity manifest exists — that is the kit's own repository, where engine edits
 * are the work.
 */
function checkEngine(workspace: Workspace, errors: string[]): void {
  const drift = engineDrift(workspace.engineRoot);
  if (!hasEngineDrift(drift)) return;
  errors.push(
    cite(2, [
      "The installed engine has been edited. Upgrading replaces the whole engine folder, so these changes will be lost:",
      ...listed(describeEngineDrift(drift)).map((line) => `    ${line}`),
      "  Template work belongs in templates/, deck work in decks/. If the change genuinely belongs",
      "  in the engine, report it to the AI Deck Kit project instead.",
    ].join("\n")),
  );
}

function checkEngineVersion(workspace: Workspace, errors: string[]): EngineVersion {
  const versionPath = join(workspace.engineRoot, "engine.version.json");
  if (!existsSync(versionPath)) {
    errors.push(`Engine version file missing: ${versionPath}`);
    return {};
  }
  const version = readJson<EngineVersion>(versionPath);
  if (version.engineVersion !== workspace.pointer.engineVersion) {
    errors.push(`Version mismatch: pointer=${workspace.pointer.engineVersion}, engine=${version.engineVersion}`);
  }
  return version;
}

/** Every user-authored bundle must validate. Shipped bundles are engine files and covered above. */
function checkTemplates(workspace: Workspace, errors: string[], notes: string[]): number {
  const root = projectTemplatesRoot(workspace);
  if (!existsSync(root)) return 0;
  const bundles = readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory() && entry.name.endsWith(".template"));
  for (const bundle of bundles) {
    const bundleRoot = join(root, bundle.name);
    if (!existsSync(join(bundleRoot, "template-manifest.json"))) {
      errors.push(`templates/${bundle.name}: no template-manifest.json — not a usable template bundle.`);
      continue;
    }
    try {
      validateTemplateBundle(bundleRoot).forEach((error) => errors.push(`templates/${bundle.name}: ${error}`));
      templateSourceErrors(bundleRoot, workspace.engineRoot).forEach((error) => errors.push(`templates/${bundle.name}/${error}`));
      notes.push(...templateHygieneWarnings(workspace, bundle.name.replace(/\.template$/, "")));
    } catch (error) {
      errors.push(`templates/${bundle.name}: ${message(error)}`);
    }
  }
  return bundles.length;
}

async function checkDeck(workspace: Workspace, bundle: string, version: EngineVersion, errors: string[], notes: string[]): Promise<void> {
  const deckRoot = join(workspace.decksRoot, bundle);
  try {
    const manifest = readJson<{ slug: string; template?: { set?: string; version?: string }; contentSchemaVersion?: string; slideTypeCatalog?: string }>(join(deckRoot, "deck.json"));
    if (!manifest.slug || !manifest.template?.set || !manifest.template.version) errors.push(`${bundle}: incomplete deck manifest.`);
    if (!existsSync(join(deckRoot, "content.md"))) errors.push(`${bundle}: content.md missing.`);
    const contentSchemaVersion = manifest.contentSchemaVersion ?? LEGACY_CONTENT_SCHEMA_VERSION;
    const versionMatch = /^(\d+)\.\d+\.\d+$/.exec(contentSchemaVersion);
    const contentSchemaMajor = versionMatch ? Number(versionMatch[1]) : Number.NaN;
    if (version.supportedContentSchemaMajors && (!Number.isInteger(contentSchemaMajor) || !version.supportedContentSchemaMajors.includes(contentSchemaMajor))) {
      errors.push(`${bundle}: unsupported content schema ${manifest.contentSchemaVersion ?? "missing"}.`);
    } else if (!version.supportedContentSchemaMajors && version.contentSchemaVersion && manifest.contentSchemaVersion !== version.contentSchemaVersion) {
      errors.push(`${bundle}: unsupported content schema ${manifest.contentSchemaVersion ?? "missing"}.`);
    }
    if (version.supportedSlideTypeCatalogs && manifest.slideTypeCatalog && !isSupportedSlideTypeCatalog(manifest.slideTypeCatalog, version.supportedSlideTypeCatalogs, manifest.template?.set)) {
      errors.push(`${bundle}: unsupported slide-type catalog ${manifest.slideTypeCatalog}.`);
    }
    if (manifest.template?.set) checkDeckTemplate(workspace, bundle, errors, notes);
    await checkDeckContent(workspace, deckRoot, bundle, errors);
    const snapshotManifestPath = join(deckRoot, "template", "template-manifest.json");
    if (existsSync(snapshotManifestPath)) notes.push(...svgAssetWarnings(deckRoot, readJson<TemplateManifest>(snapshotManifestPath)));
    else notes.push(...svgAssetWarnings(deckRoot, undefined));
  } catch (error) {
    errors.push(`${bundle}: ${message(error)}`);
  }
}

/**
 * A deck's catalog is either a general engine catalog (v1/v2) or a named, versioned profile scoped to
 * its own template — the documented pattern (template-system.md) for a template whose use case is
 * narrower than the general catalog. `template.set` is always the name of the template that produced
 * the deck (deck-template-sync copies it verbatim), so this can only ever match a profile that exact
 * template declared for itself, never an arbitrary string.
 */
function isSupportedSlideTypeCatalog(catalog: string, supported: string[], templateName?: string): boolean {
  if (supported.includes(catalog)) return true;
  return !!templateName && new RegExp(`^${templateName}-v\\d+$`).test(catalog);
}

function checkDeckTemplate(workspace: Workspace, bundle: string, errors: string[], notes: string[]): void {
  // A deck renders from its own frozen snapshot, so trailing the source template is news, not damage.
  const drift = deckDrift(workspace, bundle);
  if (drift.state === "source-missing") {
    errors.push(`${bundle}: ${drift.detail}. Run "aideck deck retemplate ${drift.slug} --to <template>".`);
    return;
  }
  // Ahead means the snapshot claims a version the source never published — a template edited inside
  // the deck and bumped there, which the next retemplate silently discards.
  if (drift.state === "ahead") {
    errors.push(cite(2, `${bundle}: ${drift.detail}. Templates are edited in templates/${drift.templateName}.template, never inside a deck.`));
    return;
  }
  if (drift.state !== "current") {
    notes.push(`${bundle}: template ${drift.templateName} is ${describeDrift(drift)}. Run "aideck deck retemplate ${drift.slug}" when you are ready.`);
    return;
  }
  const edits = snapshotEdits(workspace, bundle);
  if (!edits.length) return;
  errors.push(
    cite(4, [
      `${bundle}: its frozen copy of template "${drift.templateName}" no longer matches the template it came from:`,
      ...listed(edits).map((file) => `    ${bundle}/template/${file}`),
      `  Make the change in templates/${drift.templateName}.template, bump templateVersion, then run`,
      `  "aideck deck retemplate ${drift.slug}". Edits inside a deck's template/ are lost on the next sync.`,
    ].join("\n")),
  );
}

/** The canonical content validator, run per deck. Its own output is the error text. */
async function checkDeckContent(workspace: Workspace, deckRoot: string, bundle: string, errors: string[]): Promise<void> {
  const script = join(workspace.engineRoot, "skills", "presentation-crafting", "scripts", "validate-slide-content.mjs");
  if (!existsSync(script) || !existsSync(join(deckRoot, "content.md"))) return;
  const result = await runValidator(script, deckRoot);
  if (result.status === 0) return;
  const output = `${result.stdout}${result.stderr}`.trim();
  errors.push([`${bundle}: content validation failed.`, ...listed(output.split("\n")).map((line) => `    ${line}`)].join("\n"));
}

function runValidator(script: string, deckRoot: string): Promise<{ status: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [script, deckRoot], { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("close", (status) => resolve({ status, stdout, stderr }));
  });
}

/** Loose files beside the bundles: a template or deck edit that landed outside any package. */
function checkStrays(workspace: Workspace, errors: string[]): void {
  const roots: [string, string, string][] = [
    [projectTemplatesRoot(workspace), ".template", "templates"],
    [workspace.decksRoot, ".deck", "decks"],
  ];
  for (const [root, suffix, label] of roots) {
    if (!existsSync(root)) continue;
    const strays = readdirSync(root, { withFileTypes: true })
      .filter((entry) => !entry.name.startsWith(".") && !(entry.isDirectory() && entry.name.endsWith(suffix)))
      .map((entry) => entry.name);
    if (strays.length) errors.push(cite(2, `${label}/: ${strays.join(", ")} — everything here belongs inside a *${suffix} bundle.`));
  }
}

/** Append the constitution article a finding enforces; readers resolve the article, resolve the finding. */
function cite(article: number, text: string): string {
  return `${text} (Art. ${article})`;
}

function listed(lines: string[]): string[] {
  return lines.length > MAX_LISTED ? [...lines.slice(0, MAX_LISTED), `…and ${lines.length - MAX_LISTED} more`] : lines;
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
