// The install boundary, expressed for AI agents: a marker-delimited block in the project's root
// governance files — AGENTS.md and CLAUDE.md, plus an existing GEMINI.md (Gemini CLI reads it by
// default; Codex and OpenCode read AGENTS.md).
//
// The skills carry the same rule, but an agent may never load a skill before it starts editing —
// these files are read at the start of every session, which is exactly when the boundary needs
// to be known. Marker-delimited so the block can be refreshed on upgrade without touching a word
// the user wrote around it, and so governance validators that keep marked regions verbatim leave
// it intact.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { writeText } from "./fs.js";
import { isInteractive, promptChoice } from "./prompt.js";
const MARKER_START = "<!-- BEGIN ai-deck-kit -->";
const MARKER_END = "<!-- END ai-deck-kit -->";
// The pre-1.6 name; a block still under it is migrated to the current markers on the next write.
const LEGACY_MARKER_START = "<!-- BEGIN AI Deck Kit boundary -->";
const LEGACY_MARKER_END = "<!-- END AI Deck Kit boundary -->";
/** Both are always written: agents read one or the other, and the kit treats them as equals. */
const RULES_FILES = ["AGENTS.md", "CLAUDE.md"];
/** Only ever refreshed when it already exists — the kit must not create a file for an agent the user does not use. */
const OPTIONAL_RULES_FILES = ["GEMINI.md"];
/**
 * The project root whose governance files the block belongs in: the nearest ancestor of the
 * workspace (itself included) that holds AGENTS.md or CLAUDE.md, else the git root. A rules file
 * carrying nothing but a kit block does not count — it is a leftover from an older install, and
 * treating it as governance would make the kit refresh its own stale copy instead of moving up.
 * The walk never goes past the git root, and without a repository it never goes above the
 * workspace at all — a stray AGENTS.md in an unrelated parent directory must not claim the rules.
 */
export function resolveGovernanceRoot(workspaceRoot) {
    let dir = workspaceRoot;
    let gitRoot = null;
    while (true) {
        if (existsSync(join(dir, ".git"))) {
            gitRoot = dir;
            break;
        }
        const parent = dirname(dir);
        if (parent === dir)
            break;
        dir = parent;
    }
    const ceiling = gitRoot ?? workspaceRoot;
    let candidate = workspaceRoot;
    while (true) {
        if (holdsUserRules(candidate) || candidate === ceiling)
            return candidate;
        candidate = dirname(candidate);
    }
}
/** A rules file exists and carries something the kit did not write — the user's own guidance. */
function holdsUserRules(directory) {
    return RULES_FILES.some((name) => {
        const path = join(directory, name);
        if (!existsSync(path))
            return false;
        let text;
        try {
            text = readFileSync(path, "utf8");
        }
        catch {
            // Unreadable here means unreadable for the merge too — treat it as not governance and keep walking.
            return false;
        }
        return findBlock(text, MARKER_START, MARKER_END) === null && findBlock(text, LEGACY_MARKER_START, LEGACY_MARKER_END) === null;
    });
}
/**
 * Ask before writing into files the user owns, then report what changed.
 * Without a TTY nothing is asked: `init` passes true because installing is the explicit act, while
 * `upgrade` passes false so it only refreshes a block that is already there.
 * Either way, a stale copy left inside the kit folder (written there by an older version, before
 * the block moved up to the governance root) is found and offered for removal.
 */
export function offerProjectAgentRules(projectRoot, engineDirectory, silentCreateMissing) {
    const governanceRoot = resolveGovernanceRoot(projectRoot);
    let createMissing = silentCreateMissing;
    if (isInteractive()) {
        console.log("");
        const choice = promptChoice("Tell AI agents in this project where presentation work belongs?\n\nThis adds a short, clearly marked section to the project's AGENTS.md and CLAUDE.md: the\ntoolkit folder is off limits, your templates and decks are not. Anything you\nalready wrote in those files is kept exactly as it is.", ["Yes — add it (recommended)", "No thanks"]);
        if (choice !== 0) {
            // Declining the block is not a reason to stay silent about a stale copy from before.
            reportOrRemoveStaleProjectAgentRules(projectRoot, governanceRoot);
            return;
        }
        createMissing = true;
    }
    const written = Object.entries(ensureProjectAgentRules(projectRoot, engineDirectory, createMissing)).filter(([, result]) => result === "created" || result === "updated");
    if (written.length) {
        console.log("");
        written.forEach(([name, result]) => console.log(`${result === "created" ? "Created" : "Updated"} ${toPosix(relative(projectRoot, join(governanceRoot, name)))} with the AI Deck Kit boundary rules.`));
    }
    reportOrRemoveStaleProjectAgentRules(projectRoot, governanceRoot);
}
function reportOrRemoveStaleProjectAgentRules(projectRoot, governanceRoot) {
    if (governanceRoot === projectRoot)
        return;
    const stale = findStaleProjectAgentRules(projectRoot);
    if (!stale.length)
        return;
    if (isInteractive()) {
        console.log("");
        const remove = promptChoice(`An older boundary block still sits in ${stale.join(", ")} inside the kit folder.\nThe rules now live in the governance files above it. Remove the stale copy?`, ["Yes — remove it (recommended)", "Keep it"]);
        if (remove === 0) {
            stale.forEach((name) => stripBlockFromFile(join(projectRoot, name)));
            console.log(`Removed the stale boundary block from ${stale.join(", ")} in the kit folder.`);
            return;
        }
    }
    console.log("");
    console.log(`Note: a boundary block left over from an older install still sits in ${stale.join(", ")} inside the kit folder; the rules now live in the governance files above it.`);
}
/** Blocks left behind inside the kit folder while the governance root is elsewhere. */
export function findStaleProjectAgentRules(projectRoot) {
    const governanceRoot = resolveGovernanceRoot(projectRoot);
    if (governanceRoot === projectRoot)
        return [];
    return [...RULES_FILES, ...OPTIONAL_RULES_FILES].filter((name) => {
        const path = join(projectRoot, name);
        if (!existsSync(path))
            return false;
        const text = readFileSync(path, "utf8");
        return findBlock(text, MARKER_START, MARKER_END) !== null || findBlock(text, LEGACY_MARKER_START, LEGACY_MARKER_END) !== null;
    });
}
/**
 * Write or refresh the boundary block in each rules file at the governance root.
 * `createMissing` false refreshes only files that already exist — what an upgrade should do, so a
 * project never wakes up owning files it never asked for. A `GEMINI.md` inside the kit folder is
 * refreshed too when the governance root is elsewhere: it exists (so it may be touched) and it is
 * the file a Gemini-only user actually reads.
 */
export function ensureProjectAgentRules(projectRoot, engineDirectory, createMissing) {
    const governanceRoot = resolveGovernanceRoot(projectRoot);
    const kitDirectory = toPosix(relative(governanceRoot, projectRoot));
    const block = boundaryBlock(engineDirectory, kitDirectory);
    const targets = RULES_FILES.map((name) => ({ name, path: join(governanceRoot, name) }));
    if (existsSync(join(governanceRoot, "GEMINI.md")))
        targets.push({ name: "GEMINI.md", path: join(governanceRoot, "GEMINI.md") });
    const kitGemini = join(projectRoot, "GEMINI.md");
    if (governanceRoot !== projectRoot && existsSync(kitGemini))
        targets.push({ name: "GEMINI.md", path: kitGemini });
    const results = {};
    for (const { name, path } of targets) {
        if (!existsSync(path)) {
            if (!createMissing) {
                results[name] = "skipped";
                continue;
            }
            writeText(path, `# ${name === "CLAUDE.md" ? "Claude Code" : "AI agent"} guidance\n\n${block}\n`);
            results[name] = "created";
            continue;
        }
        const existing = readFileSync(path, "utf8");
        const merged = mergeBlock(existing, block);
        if (merged === existing) {
            results[name] = "unchanged";
            continue;
        }
        writeText(path, merged);
        results[name] = "updated";
    }
    return results;
}
/** Replace the delimited region if present, otherwise append it. Never touches anything else. */
function mergeBlock(existing, block) {
    const found = findBlock(existing, MARKER_START, MARKER_END) ?? findBlock(existing, LEGACY_MARKER_START, LEGACY_MARKER_END);
    if (found)
        return `${existing.slice(0, found[0])}${block}${existing.slice(found[1])}`;
    return `${existing.endsWith("\n") ? existing : `${existing}\n`}\n${block}\n`;
}
function findBlock(text, start, end) {
    const startAt = text.indexOf(start);
    if (startAt === -1)
        return null;
    const endAt = text.indexOf(end, startAt);
    if (endAt === -1)
        return null;
    return [startAt, endAt + end.length];
}
/**
 * Undo `ensureProjectAgentRules`: drop the delimited region from each rules file that has one —
 * at the governance root, and any stale copy still sitting in the kit folder — leaving everything
 * the user wrote around it untouched. A file with no block, or no file at all, is left alone.
 * Returns the changed files as paths relative to the workspace.
 */
export function removeProjectAgentRules(projectRoot) {
    const governanceRoot = resolveGovernanceRoot(projectRoot);
    const roots = governanceRoot === projectRoot ? [projectRoot] : [governanceRoot, projectRoot];
    const changed = [];
    for (const root of roots) {
        for (const name of [...RULES_FILES, ...OPTIONAL_RULES_FILES]) {
            const path = join(root, name);
            if (stripBlockFromFile(path))
                changed.push(toPosix(relative(projectRoot, path)));
        }
    }
    return changed;
}
function stripBlockFromFile(path) {
    if (!existsSync(path))
        return false;
    const existing = readFileSync(path, "utf8");
    const stripped = stripBlock(existing);
    if (stripped === null)
        return false;
    writeFileSync(path, stripped);
    return true;
}
function stripBlock(existing) {
    const found = findBlock(existing, MARKER_START, MARKER_END) ?? findBlock(existing, LEGACY_MARKER_START, LEGACY_MARKER_END);
    if (!found)
        return null;
    const [start, end] = found;
    // mergeBlock inserts one blank line before the block when appending; strip that too.
    const before = existing.slice(0, start).replace(/\n+$/, "\n");
    const after = existing.slice(end).replace(/^\n+/, "");
    return after ? `${before}${before ? "\n" : ""}${after}` : before;
}
function toPosix(path) {
    return path.split(sep).join("/");
}
function boundaryBlock(engineDirectory, kitDirectory) {
    const prefix = kitDirectory ? `${kitDirectory}/` : "";
    const enginePath = `${prefix}${engineDirectory}/**`;
    const templatesPath = `${prefix}templates/{name}.template/**`;
    const decksPath = `${prefix}decks/{slug}.deck/`;
    // Paths are relative to the governance root, where the block is read: they must reach the kit
    // from there, so a kit installed in a subfolder is named through its folder prefix.
    const column = Math.max(enginePath.length, templatesPath.length, decksPath.length, 35) + 2;
    const row = (path, note) => (note ? `${path.padEnd(column)}${note}` : path);
    return [
        MARKER_START,
        "## AI Deck Kit — where presentation work belongs",
        "",
        "This project uses AI Deck Kit. Three folders, three owners:",
        "",
        "```text",
        row(enginePath, "READ-ONLY. Never write here."),
        row(templatesPath, "template work goes here, and only here"),
        row(decksPath, ""),
        "├── content.md, assets/".padEnd(column) + "agent-owned — deck work happens here",
        "└── deck.json, template/, .build/".padEnd(column) + "CLI-owned — change through `aideck` commands",
        "```",
        "",
        `\`${prefix}${engineDirectory}/\` is the toolkit itself. It is gitignored, and \`aideck upgrade\` replaces the whole`,
        "folder, so an edit there is invisible to git while it exists and gone without warning",
        "afterwards. Read it freely — catalogs, shipped templates and primitives are reference",
        "material — but never write into it.",
        "",
        "Everything a template needs lives inside its own bundle: layouts, CSS, icon policy, preview",
        "fixtures (`preview-props.json`), and typefaces (the manifest's `fonts` array). If a task still",
        "appears to need an engine change — a font the catalog lacks, a new slide-type catalog, a",
        "runtime capability — **stop, report exactly what is missing, and escalate to the AI Deck Kit",
        "project.** Finish the rest of the task around the gap; do not work around the boundary.",
        "",
        "Run `aideck verify` when you finish an editing pass. It is read-only, and it names what",
        "reading the workspace will not tell you: an edited engine, a template edited inside a deck's",
        "frozen `template/` copy, a layout that no longer parses, a file left loose beside the bundles.",
        MARKER_END,
    ].join("\n");
}
