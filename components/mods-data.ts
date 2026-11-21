import { rawMainUrl } from "@/components/github-fresh";
import { KINDS, readCollections, readRevoked, withoutRevoked, type ModCollection, type ModProject, type Ratings } from "@/components/mods-logic";
import { cached } from "@/lib/cache";

// In the browser both come through the site service, which caches them; MODS_INDEX_URL points a build at another index.
const browser = typeof window !== "undefined";
const INDEX_URL = browser ? "/api/registry/index.json" : process.env.MODS_INDEX_URL?.trim() || "https://sunrise-org.github.io/sunrise-mods/index.json";
function ratingsUrl() {
  if (browser) return "/api/mods/ratings";
  const upstream = process.env.REGISTRY_UPSTREAM;
  if (!upstream) return "https://playsunrise.net/api/mods/ratings";
  return new URL("/api/mods/ratings", /^https?:\/\//.test(upstream) ? upstream : `http://${upstream}`).toString();
}
const SCHEMA = 1;
const KNOWN = new Set<string>(KINDS.map(([k]) => k));

function readIndex(index: unknown): { projects: ModProject[]; collections: ModCollection[] } | null {
  if (!index || typeof index !== "object") return null;
  const { schema, projects, revoked } = index as { schema?: number; projects?: unknown; revoked?: unknown };
  if (typeof schema !== "number" || schema > SCHEMA || !Array.isArray(projects)) return null;
  // A taken-down file is never offered: its version goes, and so does a project with none left (index.md, `revoked`).
  const listed = projects.filter(
    (p): p is ModProject =>
      p &&
      typeof p === "object" &&
      KNOWN.has(p.kind) &&
      typeof p.name === "string" &&
      /^[a-z0-9_]{1,64}$/.test(p.id) &&
      Array.isArray(p.versions) &&
      p.versions.length > 0 &&
      typeof p.versions[0]?.file?.name === "string",
  );
  const kept = withoutRevoked(listed, readRevoked(revoked));
  // Collections come from the same index (`collections`, from sunrise-mods `collections/<id>.toml`); an older index has none.
  return { projects: kept, collections: readCollections((index as { collections?: unknown }).collections, kept) };
}

async function getIndexUncached(): Promise<{ projects: ModProject[]; collections: ModCollection[] } | null> {
  try {
    const res = await fetch(INDEX_URL);
    if (!res.ok) throw new Error(`The registry responded ${res.status} ${res.statusText}`);
    const index = readIndex(await res.json());
    if (!index) throw new Error("The registry's index is in a format this site doesn't read");
    return index;
  } catch (error) {
    console.error("Couldn't load the mod registry:", error);
    return null;
  }
}
const getIndex = cached("getIndex", getIndexUncached);
export const getMods = async (): Promise<ModProject[] | null> => (await getIndex())?.projects ?? null;
export const getCollections = async (): Promise<ModCollection[]> => (await getIndex())?.collections ?? [];

async function getModRatingsUncached(): Promise<Ratings | null> {
  try {
    const res = await fetch(ratingsUrl());
    if (!res.ok) throw new Error(`The ratings service responded ${res.status} ${res.statusText}`);
    const json = await res.json();
    if (!json || typeof json.projects !== "object") throw new Error("The ratings came back in an unknown format");
    return json.projects as Ratings;
  } catch (error) {
    console.error("Couldn't load the mod ratings:", error);
    return null;
  }
}
export const getModRatings = cached("getModRatings", getModRatingsUncached);

export async function getMod(id: string) {
  const mods = await getMods();
  return mods?.find((p) => p.id === id) ?? null;
}

async function getModPolicyUncached(): Promise<string | null> {
  try {
    const res = await fetch(await rawMainUrl("sunrise-org/sunrise-mods", "MOD-POLICY.md"), { signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`GitHub responded ${res.status} ${res.statusText}`);
    const text = await res.text();
    return text;
  } catch (error) {
    console.error("Couldn't load the mod policy:", error);
    return null;
  }
}
export const getModPolicy = cached("getModPolicy", getModPolicyUncached);
