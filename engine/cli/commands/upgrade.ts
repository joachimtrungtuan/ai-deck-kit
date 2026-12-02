import { existsSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { replaceTree, readJson, writeJson } from "../lib/fs.ts";
import { installEngineDependencies, previewRuntimeReady } from "../lib/engine-dependencies.ts";
import { describeEngineDrift, engineDrift, engineIntegrityManifestPath, hasEngineDrift, writeEngineIntegrityManifest } from "../lib/engine-integrity.ts";
import { compareVersions, distributionSource, fetchEngineSpec, installSpec, normalizeEngineRoot, resolveEngineSpec } from "../lib/engine-fetch.ts";
import { upgradeBlockers } from "../lib/upgrade-compatibility.ts";
import { offerProjectAgentRules } from "../lib/project-agent-rules.ts";
import { listTemplates, migrateLegacyRegisteredTemplates, validateTemplateBundle } from "../lib/templates.ts";
import { rewireProjectAgentHomes } from "./wire-skills.ts";
import type { Workspace } from "../lib/types.ts";

const ENGINE_SOURCE_ENV = "AIDECK_" + "ENGINE_SOURCE";
const DISTRIBUTION_ROOT_ENV = "AIDECK_" + "DISTRIBUTION_ROOT";

export async function upgradeCommand(workspace: Workspace, args: string[], afterUpgrade: () => void | Promise<void>): Promise<void> {
  const requestedVersion = option(args, "--to");
  const sourceOption = option(args, "--source");
  const sourceEngine = resolveSourceEngine(workspace, requestedVersion, sourceOption);
  const sourceVersion = readJson<{ engineVersion?: string }>(join(sourceEngine, "engine.version.json")).engineVersion;
  if (!sourceVersion) throw new Error(`Engine source has no engine.version.json: ${sourceEngine}`);
  if (requestedVersion && requestedVersion !== sourceVersion) throw new Error(`Requested ${requestedVersion}, but source provides ${sourceVersion}.`);
  assertUpgradeScope(workspace);
  const alreadyOnSource = resolve(sourceEngine) === resolve(workspace.engineRoot);
  // Deps present and the integrity manifest written means a previous run finished; nothing to do.
  // Either can be missing after a run that replaced the tree but died before the install completed —
  // that is resumed below rather than reported as done.
  const engineComplete = previewRuntimeReady(workspace.engineRoot) && existsSync(engineIntegrityManifestPath(workspace.engineRoot));
  if (alreadyOnSource && engineComplete) {
    console.log(`Engine already uses bundled version ${sourceVersion}; decks were untouched.`);
    return;
  }
  if (alreadyOnSource) {
    console.log(`Resuming an engine install that did not finish for version ${sourceVersion}.`);
  } else {
    // Both checks run before anything moves, so a refused upgrade leaves the workspace untouched.
    assertCompatible(workspace, sourceEngine);
    refuseEngineEdits(workspace);
    // Templates the user authored under the old layout still sit in the engine root. Move them to the
    // project before the engine tree is replaced, or the upgrade would take them with it.
    const rescued = migrateLegacyRegisteredTemplates(workspace, sourceEngine);
    if (rescued.length) console.log(`Moved your templates out of the engine into ./templates: ${rescued.join(", ")}`);
    replaceTree(sourceEngine, workspace.engineRoot);
    writeJson(workspace.pointerPath, { ...workspace.pointer, engineVersion: sourceVersion });
  }
  // The new engine ships its own package.json; its components must be installed or preview breaks.
  installEngineDependencies(workspace.engineRoot);
  writeEngineIntegrityManifest(workspace.engineRoot);
  console.log(`Upgraded engine to ${sourceVersion}. Your decks and templates were left as they are.`);
  reportTemplateCompatibility(workspace);
  // Asked here too, so projects installed before the boundary rules existed pick them up, and a
  // revised block reaches everyone. Without a TTY only an existing block is refreshed.
  offerProjectAgentRules(workspace.root, relative(workspace.root, workspace.engineRoot), false);
  // Skill links and the safeguard scripts both point into the engine tree just replaced, so one
  // upgrade refreshes everything an installed project runs rather than leaving it half-old.
  rewireProjectAgentHomes(workspace.root, workspace.engineRoot);
  await afterUpgrade();
}

/**
 * Replacing the engine leaves every template exactly where it was, so a bundle authored against an
 * older engine keeps working only as far as the new one still accepts it. Name the ones that no
 * longer load here, rather than letting the first failure surface from an unrelated command later.
 */
function reportTemplateCompatibility(workspace: Workspace): void {
  const broken = listTemplates(workspace)
    .filter((entry) => entry.origin === "project")
    .map((entry) => ({ name: entry.name, errors: validateTemplateBundle(entry.root, entry.manifest) }))
    .filter((entry) => entry.errors.length > 0);
  if (!broken.length) return;
  console.log("");
  console.log("These templates no longer load and need attention before you can build with them:");
  for (const { name, errors } of broken) {
    console.log(`  ${name}`);
    errors.forEach((error) => console.log(`    - ${error}`));
  }
  console.log("");
}

/** Refuses before anything is touched, naming every deck and template the incoming engine cannot read. */
function assertCompatible(workspace: Workspace, sourceEngine: string): void {
  const blockers = upgradeBlockers(workspace, sourceEngine);
  if (!blockers.length) return;
  throw new Error(["Refusing upgrade: the incoming engine is not compatible with this workspace.", ...blockers.map((line) => `  - ${line}`)].join("\n"));
}

/**
 * Replacing the engine destroys any edit made inside it, so an edited engine stops the upgrade and
 * names the files. Recovery restores a clean copy of the installed version, then upgrades from there.
 */
function refuseEngineEdits(workspace: Workspace): void {
  const drift = engineDrift(workspace.engineRoot);
  if (!hasEngineDrift(drift)) return;
  const engineFolder = relative(workspace.root, workspace.engineRoot) || "engine";
  const version = workspace.pointer.engineVersion;
  const dirOption = engineFolder === "engine" ? "" : ` --dir ${engineFolder}`;
  throw new Error([
    "Refusing upgrade: the installed engine has been edited, and upgrading replaces the whole engine folder.",
    ...describeEngineDrift(drift).map((line) => `  ${line}`),
    "To continue:",
    "  1. Move anything you still need into templates/ (designs) or decks/ (presentations).",
    `  2. Delete the ${engineFolder}/ folder.`,
    `  3. Run: npx ${installSpec(distributionSource(workspace.engineRoot), version)} init${dirOption}   (restores a clean copy)`,
    "  4. Run: aideck upgrade",
  ].join("\n"));
}

function resolveSourceEngine(workspace: Workspace, requestedVersion?: string, sourceOption?: string): string {
  const explicit = sourceOption ?? process.env[ENGINE_SOURCE_ENV];
  if (explicit) return normalizeEngineRoot(resolve(process.cwd(), explicit));
  const distributionRoot = process.env[DISTRIBUTION_ROOT_ENV] ? normalizeEngineRoot(resolve(process.env[DISTRIBUTION_ROOT_ENV]!)) : undefined;
  const bundledVersion = distributionRoot ? readJson<{ engineVersion?: string }>(join(distributionRoot, "engine.version.json")).engineVersion : undefined;
  if (distributionRoot && requestedVersion && requestedVersion === bundledVersion) return distributionRoot;
  if (distributionRoot && !requestedVersion && resolve(distributionRoot) !== resolve(workspace.engineRoot)) return distributionRoot;
  const currentVersion = readJson<{ engineVersion?: string }>(join(workspace.engineRoot, "engine.version.json")).engineVersion;
  if (requestedVersion && requestedVersion === currentVersion) return workspace.engineRoot;
  const sourcePath = distributionRoot ?? workspace.engineRoot;
  const source = readJson<{ source?: string }>(join(sourcePath, "distribution.json")).source;
  const resolved = resolveEngineSpec(requestedVersion, source);
  // A bare upgrade whose latest release is not newer than the installed engine has nothing to fetch.
  if (!requestedVersion && resolved.version && currentVersion && compareVersions(resolved.version, currentVersion) <= 0) return workspace.engineRoot;
  return fetchEngineSpec(resolved.spec);
}

function assertUpgradeScope(workspace: Workspace): void {
  const engine = resolve(workspace.engineRoot);
  const decks = resolve(workspace.decksRoot);
  if (engine === decks || engine.startsWith(`${decks}/`) || decks.startsWith(`${engine}/`)) throw new Error("Refusing upgrade: engineRoot and decksRoot overlap.");
  if (relative(workspace.root, engine).startsWith("..") || relative(workspace.root, decks).startsWith("..")) throw new Error("Refusing upgrade: workspace paths must stay inside the project root.");
}

function option(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  return index === -1 ? undefined : args[index + 1];
}
