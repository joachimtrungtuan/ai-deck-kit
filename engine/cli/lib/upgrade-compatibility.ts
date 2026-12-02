// What an incoming engine must accept before an upgrade may replace the installed one.
//
// Upgrade leaves decks and project templates exactly where they are, so an engine that cannot read
// them would strand the user's work. Every incompatibility is named up front; there is no override.
import { join } from "node:path";
import { readJson } from "./fs.ts";
import { LEGACY_CONTENT_SCHEMA_VERSION } from "./deck.ts";
import { deckBundles } from "./deck-template-sync.ts";
import { compareVersions } from "./engine-fetch.ts";
import { listTemplates } from "./templates.ts";
import type { Workspace } from "./types.ts";

type EngineVersion = {
  engineVersion?: string;
  contentSchemaVersion?: string;
  supportedContentSchemaMajors?: number[];
  supportedSlideTypeCatalogs?: string[];
};

type SchemaClaim = { label: string; contentSchemaVersion?: string; slideTypeCatalog?: string; templateName?: string };

/**
 * A deck's catalog is either a general engine catalog (v1/v2) or a named, versioned profile scoped to
 * its own template — the documented pattern (template-system.md) for a template whose use case is
 * narrower than the general catalog. `templateName` is the template that produced the deck, so this
 * only ever matches a profile that exact template declared for itself, never an arbitrary string.
 */
export function isSupportedSlideTypeCatalog(catalog: string, supported: string[], templateName?: string): boolean {
  if (supported.includes(catalog)) return true;
  return !!templateName && new RegExp(`^${templateName}-v\\d+$`).test(catalog);
}

/** Reasons the incoming engine cannot replace the installed one. Empty means the upgrade may proceed. */
export function upgradeBlockers(workspace: Workspace, incomingEngineRoot: string): string[] {
  const incoming = readJson<EngineVersion>(join(incomingEngineRoot, "engine.version.json"));
  const current = readJson<EngineVersion>(join(workspace.engineRoot, "engine.version.json"));
  const blockers: string[] = [];
  if (incoming.engineVersion && current.engineVersion && compareVersions(incoming.engineVersion, current.engineVersion) < 0) {
    blockers.push(`engine ${incoming.engineVersion} is older than the installed ${current.engineVersion} (downgrades are not supported)`);
  }
  for (const claim of schemaClaims(workspace, blockers)) blockers.push(...claimBlockers(claim, incoming));
  return blockers;
}

type DeckManifestClaim = { contentSchemaVersion?: string; slideTypeCatalog?: string; template?: { set?: string } };

/** Claims every deck and project template makes; a deck whose manifest cannot be read is itself a blocker. */
function schemaClaims(workspace: Workspace, blockers: string[]): SchemaClaim[] {
  const decks = deckBundles(workspace).flatMap((bundle) => {
    let manifest: DeckManifestClaim;
    try {
      manifest = readJson<DeckManifestClaim>(join(workspace.decksRoot, bundle, "deck.json"));
    } catch (error) {
      blockers.push(`deck ${bundle}: deck.json is missing or unreadable (${(error as Error).message})`);
      return [];
    }
    return {
      label: `deck ${bundle}`,
      contentSchemaVersion: manifest.contentSchemaVersion ?? LEGACY_CONTENT_SCHEMA_VERSION,
      slideTypeCatalog: manifest.slideTypeCatalog,
      templateName: manifest.template?.set,
    };
  });
  const templates = listTemplates(workspace)
    .filter((entry) => entry.origin === "project")
    .map((entry) => ({
      label: `template ${entry.name}`,
      contentSchemaVersion: entry.manifest.contentSchemaVersion,
      slideTypeCatalog: entry.manifest.slideTypeCatalog,
      templateName: entry.manifest.name,
    }));
  return [...decks, ...templates];
}

function claimBlockers(claim: SchemaClaim, incoming: EngineVersion): string[] {
  const blockers: string[] = [];
  const schema = claim.contentSchemaVersion;
  if (schema && incoming.supportedContentSchemaMajors) {
    const major = Number(/^(\d+)\.\d+\.\d+$/.exec(schema)?.[1]);
    if (!incoming.supportedContentSchemaMajors.includes(major)) blockers.push(`${claim.label}: content schema ${schema} is not supported by the incoming engine`);
    else if (incoming.contentSchemaVersion && compareVersions(schema, incoming.contentSchemaVersion) > 0) {
      blockers.push(`${claim.label}: content schema ${schema} is newer than the incoming engine's ${incoming.contentSchemaVersion}`);
    }
  }
  if (claim.slideTypeCatalog && incoming.supportedSlideTypeCatalogs && !isSupportedSlideTypeCatalog(claim.slideTypeCatalog, incoming.supportedSlideTypeCatalogs, claim.templateName)) {
    blockers.push(`${claim.label}: slide-type catalog ${claim.slideTypeCatalog} is not supported by the incoming engine`);
  }
  return blockers;
}
