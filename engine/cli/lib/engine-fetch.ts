// Fetching an engine release from its package source.
//
// A bare `upgrade` or an unpinned `init` must land on a released engine, not on whatever happens to
// sit on the default branch. Git sources are therefore resolved to their highest `vX.Y.Z` tag; the
// default branch is used only when the tags cannot be read (offline, rate-limited), with a warning.
import { existsSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";

const PACKAGE_SPEC_ENV = "AIDECK_" + "PACKAGE_SPEC";
const GITHUB_REPOSITORY_ENV = "AIDECK_" + "GITHUB_REPOSITORY";
const RELEASE_TAG = /^[0-9a-f]+\s+refs\/tags\/v(\d+\.\d+\.\d+)$/;

export type EngineSpec = { spec: string; version?: string };

/** `AIDECK_GITHUB_REPOSITORY` wins over the configured source, so a fork can be targeted without editing files. */
export function packageSource(configuredSource?: string): string {
  const repository = process.env[GITHUB_REPOSITORY_ENV];
  if (repository) return `github:${repository}`;
  return configuredSource ?? "ai-deck-kit";
}

/** What to hand `npx` to run the installer from this source, pinned to a release when a version is given. */
export function installSpec(configuredSource?: string, version?: string): string {
  const source = packageSource(configuredSource).split("#")[0];
  if (!version) return source;
  return remoteForSource(source) ? `${source}#v${version}` : `${source}@${version}`;
}

/** The source recorded in an engine's distribution.json, if any. */
export function distributionSource(engineRoot: string): string | undefined {
  const path = join(engineRoot, "distribution.json");
  return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as { source?: string }).source : undefined;
}

/** The git remote behind a package source, or undefined for a registry package name. */
export function remoteForSource(source: string): string | undefined {
  if (source.startsWith("github:")) return `https://github.com/${source.slice("github:".length).split("#")[0]}.git`;
  if (source.startsWith("git+")) return source.slice("git+".length).split("#")[0];
  return undefined;
}

/** Release versions published as `vX.Y.Z` tags on a remote, or undefined when the remote cannot be read. */
export function releaseTags(remote: string): string[] | undefined {
  // A remote starting with "-" would be read as a git option.
  if (remote.startsWith("-")) return undefined;
  const listed = spawnSync("git", ["ls-remote", "--tags", "--refs", "--", remote], {
    encoding: "utf8",
    timeout: 20_000,
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
  });
  if (listed.status !== 0) return undefined;
  return listed.stdout.split("\n").flatMap((line) => {
    const match = RELEASE_TAG.exec(line.trim());
    return match ? [match[1]] : [];
  });
}

export function latestVersion(versions: string[]): string | undefined {
  return [...versions].sort(compareVersions).at(-1);
}

/**
 * The npm spec to fetch. An explicit version is pinned as given; without one, a git source resolves
 * to its latest release tag. `AIDECK_PACKAGE_SPEC` overrides everything and is fetched verbatim.
 */
export function resolveEngineSpec(version: string | undefined, configuredSource?: string): EngineSpec {
  const override = process.env[PACKAGE_SPEC_ENV];
  if (override) return { spec: override, version };
  const source = packageSource(configuredSource);
  const remote = remoteForSource(source);
  if (!remote) return { spec: version ? `${source}@${version}` : source, version };
  const base = source.split("#")[0];
  if (version) return { spec: `${base}#v${version}`, version };
  const tags = releaseTags(remote);
  const latest = tags && latestVersion(tags);
  if (!latest) {
    console.warn(`Could not read release tags from ${remote}; using its default branch instead.`);
    return { spec: base };
  }
  return { spec: `${base}#v${latest}`, version: latest };
}

/** Packs and unpacks the spec into a temporary folder; returns the engine root inside it. */
export function fetchEngineSpec(spec: string): string {
  const destination = mkdtempSync(join(tmpdir(), "ai-deck-kit-upgrade-"));
  const packed = spawnSync("npm", ["pack", spec, "--pack-destination", destination], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
    env: { ...process.env, npm_config_allow_git: "all" },
  });
  if (packed.status !== 0) throw new Error(unfetchableEngineMessage(spec));
  const archive = readdirSync(destination).find((entry) => entry.endsWith(".tgz"));
  if (!archive) throw new Error(`Package source did not produce an archive: ${spec}.`);
  const unpacked = spawnSync("tar", ["-xzf", join(destination, archive), "-C", destination], { stdio: "inherit" });
  if (unpacked.status !== 0) throw new Error(`Could not unpack engine source from ${spec}.`);
  const fetchedSource = normalizeEngineRoot(join(destination, "package"));
  if (!existsSync(join(fetchedSource, "engine.version.json"))) throw new Error(`Fetched package has no engine directory: ${spec}.`);
  return fetchedSource;
}

export function normalizeEngineRoot(path: string): string {
  const candidate = resolve(path);
  return existsSync(join(candidate, "engine.version.json")) ? candidate : join(candidate, "engine");
}

export function compareVersions(left: string, right: string): number {
  const toParts = (value: string) => value.split(".").map((part) => Number.parseInt(part, 10) || 0);
  const a = toParts(left);
  const b = toParts(right);
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference !== 0) return difference < 0 ? -1 : 1;
  }
  return 0;
}

// npm prepares a git-sourced package by spawning a nested, project-scoped `npm install` that
// inherits the user's ~/.npmrc. Settings npm rejects in that context (allow-scripts, and others
// as npm tightens them) fail the nested install, which surfaces here only as a non-zero exit.
// Point the user at the generic escape hatch rather than any one setting name.
function unfetchableEngineMessage(spec: string): string {
  return [
    `Could not fetch engine source from ${spec}.`,
    "If you have custom npm settings in ~/.npmrc, they can break npm's internal git-dependency install. Retry with:",
    "  npm_config_userconfig=/dev/null aideck upgrade",
  ].join("\n");
}
