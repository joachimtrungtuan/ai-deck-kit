// Authoring hygiene that `aideck verify` reports as warnings (never errors): the escalation ladder's
// evidence trail, the version-bump trail, and the SVG font rule. These are judgments about how a
// template was grown, not load failures, so they must not block rendering — the constitution (Art. 3,
// Art. 4, Art. 7) carries the rules; verify cites them.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { readJson } from "./fs.js";
import { projectTemplatesRoot, slideTypeNames, templateContentHash, variantName } from "./templates.js";
/** Warnings for one project template: missing rationales, single-use options, unbumped edits. */
export function templateHygieneWarnings(workspace, templateName) {
    const bundleRoot = join(projectTemplatesRoot(workspace), `${templateName}.template`);
    const manifestPath = join(bundleRoot, "template-manifest.json");
    if (!existsSync(manifestPath))
        return [];
    let manifest;
    try {
        manifest = readJson(manifestPath);
    }
    catch {
        return [];
    }
    const warnings = [];
    warnings.push(...missingRationaleWarnings(templateName, manifest));
    warnings.push(...usageWarnings(workspace, templateName, bundleRoot, manifest));
    warnings.push(...unbumpedEditWarnings(templateName, bundleRoot, manifest));
    return warnings;
}
function missingRationaleWarnings(templateName, manifest) {
    const warnings = [];
    for (const entry of manifest.supportedSlideTypes ?? []) {
        if (typeof entry !== "string" && !entry.rationale) {
            warnings.push(`templates/${templateName}.template: slide type "${entry.name}" has no recorded rationale — write down what it is for and why the existing types do not fit (Art. 3)`);
        }
    }
    // The 1.x list form has no slide-type axis; a record entry there still owes a rationale.
    for (const entry of (Array.isArray(manifest.backgroundVariants) ? manifest.backgroundVariants : []) ?? []) {
        if (typeof entry !== "string" && !entry.rationale) {
            warnings.push(`templates/${templateName}.template: background variant "${entry.name}" has no recorded rationale — write down why the existing options do not fit (Art. 3)`);
        }
    }
    for (const [kind, variants] of Object.entries({ layoutVariants: manifest.layoutVariants, backgroundVariants: keyedBackgroundVariants(manifest) })) {
        for (const [type, entries] of Object.entries(variants ?? {})) {
            for (const entry of entries ?? []) {
                if (typeof entry !== "string" && !entry.rationale) {
                    warnings.push(`templates/${templateName}.template: ${kind === "layoutVariants" ? "layout" : "background"} variant "${entry.name}" on type "${type}" has no recorded rationale — write down why the existing options do not fit (Art. 3)`);
                }
            }
        }
    }
    return warnings;
}
function keyedBackgroundVariants(manifest) {
    if (!manifest.backgroundVariants || Array.isArray(manifest.backgroundVariants))
        return undefined;
    return manifest.backgroundVariants;
}
/** Variant and slide-type usage across every deck that uses this template; a rung used once earned nothing. */
function usageWarnings(workspace, templateName, bundleRoot, manifest) {
    const layouts = manifest.layoutVariants ?? {};
    const backgrounds = keyedBackgroundVariants(manifest);
    const usage = new Map();
    const bump = (key) => {
        usage.set(key, (usage.get(key) ?? 0) + 1);
    };
    let deckCount = 0;
    const decksRoot = workspace.decksRoot;
    if (!existsSync(decksRoot))
        return [];
    for (const entry of readdirSync(decksRoot, { withFileTypes: true })) {
        if (!(entry.isDirectory() && entry.name.endsWith(".deck")))
            continue;
        const deckRoot = join(decksRoot, entry.name);
        try {
            const deck = readJson(join(deckRoot, "deck.json"));
            if (deck.template?.set !== templateName)
                continue;
        }
        catch {
            continue;
        }
        const contentPath = join(deckRoot, "content.md");
        if (!existsSync(contentPath))
            continue;
        deckCount += 1;
        for (const slide of contentSlides(readFileSync(contentPath, "utf8"))) {
            const type = yamlField(slide, "type");
            if (type)
                bump(`type:${type}`);
            const layoutVariant = yamlField(slide, "layoutVariant");
            if (layoutVariant && type && variantNamesOf(layouts[type]).includes(layoutVariant))
                bump(`layout:${type}/${layoutVariant}`);
            const backgroundVariant = yamlField(slide, "backgroundVariant");
            if (backgroundVariant && type) {
                const allowed = manifest.backgroundVariants
                    ? (Array.isArray(manifest.backgroundVariants) ? manifest.backgroundVariants : manifest.backgroundVariants[type] ?? [])
                    : [];
                if (variantNamesOf(allowed).includes(backgroundVariant))
                    bump(`background:${backgroundVariant}`);
            }
        }
    }
    if (!deckCount)
        return [];
    const warnings = [];
    for (const type of slideTypeNames(manifest)) {
        const count = usage.get(`type:${type}`) ?? 0;
        if (count <= 1)
            warnings.push(`templates/${templateName}.template: slide type "${type}" is used by ${count === 1 ? "a single slide" : "no slides"} across ${deckCount} deck${deckCount === 1 ? "" : "s"} — an added type needs more than one user to justify itself (Art. 3)`);
    }
    for (const [type, entries] of Object.entries(layouts)) {
        for (const name of variantNamesOf(entries)) {
            const count = usage.get(`layout:${type}/${name}`) ?? 0;
            if (count <= 1)
                warnings.push(`templates/${templateName}.template: layout variant "${name}" on type "${type}" is used by ${count === 1 ? "a single slide" : "no slides"} — a variant earns its place through reuse (Art. 3)`);
        }
    }
    // Both background forms count: the phase-4 keyed records and the 1.x deck-wide list.
    const backgroundNames = new Set([
        ...Object.values(backgrounds ?? {}).flat().map(variantName),
        ...(Array.isArray(manifest.backgroundVariants) ? manifest.backgroundVariants.map(variantName) : []),
    ]);
    for (const name of backgroundNames) {
        if (!name)
            continue;
        const count = usage.get(`background:${name}`) ?? 0;
        if (count <= 1)
            warnings.push(`templates/${templateName}.template: background variant "${name}" is used by ${count === 1 ? "a single slide" : "no slides"} — a variant earns its place through reuse (Art. 3)`);
    }
    return warnings;
}
/** ContentHash set but no longer matching: the bundle moved on without a templateVersion bump. */
function unbumpedEditWarnings(templateName, bundleRoot, manifest) {
    if (!manifest.contentHash)
        return [];
    if (templateContentHash(bundleRoot) === manifest.contentHash)
        return [];
    return [`templates/${templateName}.template: files changed since templateVersion ${manifest.templateVersion} was recorded — bump templateVersion ("aideck template version ${templateName} --bump patch") and the rehash happens with it (Art. 4)`];
}
function variantNamesOf(entries) {
    return (entries ?? []).map(variantName);
}
/** The slides of a content.md as blocks, and a slide's YAML fields read out of its first fence. */
function contentSlides(content) {
    const headers = [...content.matchAll(/^## Slide\s+\d+.*$/gm)];
    return headers.map((match, index) => {
        const start = match.index ?? 0;
        const end = index + 1 < headers.length ? headers[index + 1].index ?? content.length : content.length;
        return content.slice(start, end);
    });
}
/** First YAML fence of a slide block, then one field out of it. Deliberately shallow: counting, not parsing. */
function yamlField(slideBlock, field) {
    const fence = slideBlock.match(/^```ya?ml\s*\n([\s\S]*?)^```/m)?.[1];
    if (!fence)
        return undefined;
    const value = fence.match(new RegExp(`^${field}:\\s*["']?([A-Za-z0-9_-]+)`, "m"))?.[1];
    return value ?? undefined;
}
/**
 * The SVG font rule (Art. 7): an SVG that embeds font data or names a font the template does not
 * declare renders differently on machines without the font. Diagrams go through the diagram IR;
 * a handcrafted SVG is allowed when the file itself records it.
 */
export function svgAssetWarnings(deckRoot, templateManifest) {
    const assetsRoot = join(deckRoot, "assets");
    if (!existsSync(assetsRoot))
        return [];
    const warnings = [];
    const declared = new Set((templateManifest?.fonts ?? []).map(familyKey));
    for (const entry of readdirSync(assetsRoot, { withFileTypes: true })) {
        if (!(entry.isFile() && entry.name.endsWith(".svg")))
            continue;
        const path = join(assetsRoot, entry.name);
        const svg = readFileSync(path, "utf8");
        if (/ai-deck-kit:\s*handcrafted/i.test(svg))
            continue;
        const deckLabel = `${deckRoot.split(/[\\/]/).pop()}/assets/${entry.name}`;
        const hasFontData = /@font-face|data:(?:font[-/]|application\/(?:font|x-font|vnd\.ms-fontobject))/i.test(svg);
        if (hasFontData) {
            warnings.push(`${deckLabel}: embeds font data — fonts come from the template's declared list, never inside an asset (Art. 7)`);
        }
        // A font-family inside an @font-face rule is a definition, not a use; the embed above is the finding.
        const usageText = svg.replace(/<style[\s\S]*?<\/style>/gi, "");
        for (const family of usageText.matchAll(/font-family\s*[:=]\s*["']?([^;"'>]+)/gi)) {
            // A CSS stack names one family after another; only the first is the one being asked for.
            const name = family[1].split(",")[0].trim();
            if (!name || name.startsWith("var("))
                continue;
            if (declared.size && !declared.has(familyKey(name))) {
                warnings.push(`${deckLabel}: font-family "${name}" is not declared by the template manifest (fonts: ${[...declared].join(", ") || "none"}). Declare it or use a declared font (Art. 7)`);
            }
        }
    }
    return warnings;
}
/** Manifest `fonts` entries are catalog keys ("jetbrains-mono"); SVGs name families ("JetBrains Mono"). */
function familyKey(name) {
    return name.toLowerCase().replace(/["']/g, "").replace(/[\s_]+/g, "-");
}
