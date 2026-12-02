#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { checkTemplateFonts } from "./font-license-check.mjs";

const file = process.argv[2];

if (!file) {
  fail("Usage: validate-template-manifest.mjs <template-manifest.json>");
}

const manifest = readJson(file);
const errors = [];

for (const field of [
  "name",
  "displayName",
  "templateVersion",
  "contentSchemaVersion",
  "slideTypeCatalog",
  "runtime",
  "iconFamily",
  "defaultAnimation",
  "supportedAnimations",
  "designTokens",
  "supportedSlideTypes",
]) {
  if (manifest[field] === undefined || manifest[field] === "") {
    errors.push(`Missing manifest field: ${field}`);
  }
}

if (manifest.name && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(manifest.name)) {
  errors.push("name must be kebab-case.");
}

if (manifest.deckClass && !/^[a-z][a-z0-9-]*$/.test(manifest.deckClass)) {
  errors.push("deckClass must be a CSS-safe kebab-case class name.");
}

if (manifest.runtime && !Array.isArray(manifest.runtime)) {
  errors.push("runtime must be an array.");
}

if (manifest.supportedSlideTypes && !Array.isArray(manifest.supportedSlideTypes)) {
  errors.push("supportedSlideTypes must be an array.");
}

const elementAnimations = new Set(["none", "fade", "gentle-rise", "soft-scale", "masked-reveal", "staggered-list", "image-drift", "line-draw", "spotlight", "morph"]);
if (!Array.isArray(manifest.supportedAnimations) || manifest.supportedAnimations.length === 0) {
  errors.push("supportedAnimations must include at least one animation.");
} else {
  const invalid = manifest.supportedAnimations.filter((animation) => typeof animation !== "string" || !elementAnimations.has(animation));
  if (invalid.length) errors.push(`supportedAnimations contains unsupported animation(s): ${invalid.join(", ")}.`);
  if (new Set(manifest.supportedAnimations).size !== manifest.supportedAnimations.length) errors.push("supportedAnimations must not contain duplicates.");
  if (!manifest.supportedAnimations.includes(manifest.defaultAnimation)) errors.push("defaultAnimation must be declared in supportedAnimations.");
}

if (manifest.fonts !== undefined && (!Array.isArray(manifest.fonts) || manifest.fonts.some((family) => typeof family !== "string"))) {
  errors.push("fonts must be an array of font family keys from the engine's font catalog.");
}
if (Array.isArray(manifest.fonts)) {
  errors.push(...checkTemplateFonts(path.dirname(file), manifest).errors);
}

// Preview fixtures live beside the manifest so a template never edits the engine to add one.
const previewPropsPath = path.join(path.dirname(file), "preview-props.json");
if (fs.existsSync(previewPropsPath)) {
  const previewProps = readJson(previewPropsPath);
  if (!previewProps || typeof previewProps !== "object" || Array.isArray(previewProps)) {
    errors.push("preview-props.json must be a JSON object keyed by prop name.");
  }
}

if (Array.isArray(manifest.supportedSlideTypes) && manifest.supportedSlideTypes.length === 0) {
  errors.push("supportedSlideTypes must include at least one slide type.");
}
if (Array.isArray(manifest.supportedSlideTypes)) {
  for (const entry of manifest.supportedSlideTypes) {
    if (!isValidVariantEntry(entry)) errors.push("supportedSlideTypes entries must be a name string or { name, rationale }.");
  }
  const names = manifest.supportedSlideTypes.map(variantName);
  if (new Set(names).size !== names.length) errors.push("supportedSlideTypes must not contain duplicates.");
}

// Variant entries may be plain names (the 1.x form) or { name, rationale } records from the
// escalation ladder (Art. 3 of engine/CONSTITUTION.md). Rationale presence is a verify warning,
// not a validation error; shape is validated here.
function isValidVariantEntry(entry) {
  if (typeof entry === "string") return entry !== "";
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) return false;
  if (typeof entry.name !== "string" || entry.name === "") return false;
  return entry.rationale === undefined || typeof entry.rationale === "string";
}

function variantName(entry) {
  return typeof entry === "string" ? entry : entry?.name;
}

function validateVariantEntries(where, variants) {
  if (!Array.isArray(variants) || variants.length === 0) {
    errors.push(`${where} must include at least one variant.`);
    return;
  }
  if (variants.some((entry) => !isValidVariantEntry(entry))) {
    errors.push(`${where} entries must be a name string or { name, rationale }.`);
    return;
  }
  const names = variants.map(variantName);
  if (new Set(names).size !== names.length) errors.push(`${where} must not contain duplicates.`);
}

function slideTypeNames() {
  return (manifest.supportedSlideTypes ?? []).map(variantName);
}

if (manifest.layoutVariants !== undefined) {
  if (!manifest.layoutVariants || Array.isArray(manifest.layoutVariants) || typeof manifest.layoutVariants !== "object") {
    errors.push("layoutVariants must be an object keyed by supported slide type.");
  } else {
    const supported = new Set(slideTypeNames());
    for (const type of supported) validateVariantEntries(`layoutVariants.${type}`, manifest.layoutVariants[type]);
    for (const type of Object.keys(manifest.layoutVariants)) {
      if (!supported.has(type)) errors.push(`layoutVariants declares unsupported slide type: ${type}`);
    }
  }
}

// The engine's element animations resolve --deck-motion-base and --deck-motion-ease (plus the
// optional --deck-motion-slow tier) and ship no template-side CSS. A bridge pointing at a token the
// bundle never defines makes the whole `animation` declaration invalid at computed-value time, so
// every animation degrades to none while the manifest still advertises them. This is a textual
// check, not a cascade one: a token defined under a selector the deck never matches, or inside
// an at-rule such as @media print, still reads as defined here.
const designSystemPath = path.join(path.dirname(file), "design-system.css");
if (fs.existsSync(designSystemPath)) {
  const css = collectBundleCss(path.dirname(file));
  const defined = new Set(Array.from(css.matchAll(/(--[a-z0-9-]+)\s*:/gi), (match) => match[1]));
  for (const token of ["--deck-motion-base", "--deck-motion-ease"]) {
    if (!defined.has(token)) {
      errors.push(`Missing motion token ${token}: the engine cannot animate a template that does not define it.`);
    }
  }
  for (const [, token, value] of css.matchAll(/(--deck-motion-[a-z-]+)\s*:\s*([^;}]+)/gi)) {
    const references = Array.from(value.matchAll(/var\(\s*(--[a-z0-9-]+)\s*(,\s*var\(|,|\))/gi));
    if (references.length === 0) continue;
    // A defined token anywhere in the chain resolves the declaration, and so does a literal
    // fallback. var(--a, var(--b)) only ever reaches --b when --a is undefined, so a dangling --b
    // behind a defined --a is not a defect.
    if (references.some(([, referenced]) => defined.has(referenced))) continue;
    if (references.some(([, , tail]) => tail.startsWith(",") && !tail.includes("var("))) continue;
    const missing = Array.from(new Set(references.map(([, referenced]) => referenced)));
    errors.push(`${token} references ${missing.join(", ")}, which no CSS in this template defines.`);
  }
}

if (manifest.backgroundVariants !== undefined) {
  // Keyed by slide type (the escalation-ladder form) or, as 1.x bundles declared it, one list for the deck.
  if (Array.isArray(manifest.backgroundVariants)) {
    validateVariantEntries("backgroundVariants", manifest.backgroundVariants);
  } else if (!manifest.backgroundVariants || typeof manifest.backgroundVariants !== "object") {
    errors.push("backgroundVariants must be an object keyed by supported slide type.");
  } else {
    const supported = new Set(slideTypeNames());
    for (const type of Object.keys(manifest.backgroundVariants)) {
      if (!supported.has(type)) errors.push(`backgroundVariants declares unsupported slide type: ${type}`);
      else validateVariantEntries(`backgroundVariants.${type}`, manifest.backgroundVariants[type]);
    }
  }
}

if (errors.length) {
  console.error("Template manifest validation failed:");
  errors.forEach((error) => console.error(`- ${error}`));
  process.exit(1);
}

console.log(`Template manifest is valid: ${path.relative(process.cwd(), file)}`);

function collectBundleCss(root) {
  return fs
    .readdirSync(root, { recursive: true })
    .filter((entry) => typeof entry === "string" && entry.endsWith(".css"))
    .map((entry) => fs.readFileSync(path.join(root, entry), "utf8"))
    .join("\n");
}

function readJson(target) {
  try {
    return JSON.parse(fs.readFileSync(target, "utf8"));
  } catch (error) {
    fail(`Could not read valid JSON: ${target}\n${error.message}`);
  }
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
