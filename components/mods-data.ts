import { rawMainUrl } from "@/components/github-fresh";
import {
  KINDS,
  PAGES,
  REGISTRY_ID,
  REGISTRY_SLUG,
  withDependencyPages,
  pageImage,
  readCollections,
  readRevoked,
  withoutRevoked,
  type ModCollection,
  type ModDependency,
  type ModProject,
  type ModVersion,
  type Ratings,
} from "@/components/mods-logic";
import { cached } from "@/lib/cache";

// In the browser both come through the site service, which caches them and hands out the index only once its signature
// verifies. A build reads the registry's signed file itself (MODS_INDEX_URL points it at another), over TLS and without
// checking the signature: each page swaps what it was built with for the site service's index as soon as it loads.
const browser = typeof window !== "undefined";
const INDEX_URL = browser ? "/api/registry/index.json" : process.env.MODS_INDEX_URL?.trim() || `${PAGES}index.signed`;
function ratingsUrl() {
  if (browser) return "/api/mods/ratings";
  const upstream = process.env.REGISTRY_UPSTREAM;
  if (!upstream) return "https://playsunrise.net/api/mods/ratings";
  return new URL("/api/mods/ratings", /^https?:\/\//.test(upstream) ? upstream : `http://${upstream}`).toString();
}
const SCHEMA = 2;
const KNOWN = new Set<string>(KINDS.map(([k]) => k));

const text = (x: unknown) => (typeof x === "string" && x ? x : undefined);
const texts = (x: unknown) => (Array.isArray(x) ? x.filter((s): s is string => typeof s === "string") : []);
type Row = Record<string, unknown>;
const row = (x: unknown): Row | null => (x && typeof x === "object" ? (x as Row) : null);

function readRelease(raw: unknown): ModVersion | null {
  const r = row(raw);
  const file = row(r?.file);
  if (!r || !file || typeof r.version !== "string" || typeof r.sunrise !== "string") return null;
  if (typeof file.url !== "string" || typeof file.sha256 !== "string" || typeof file.size !== "number") return null;
  return {
    version: r.version,
    published: text(r.published),
    sunrise: r.sunrise,
    fits: texts(r.fits),
    dependencies: (Array.isArray(r.dependencies) ? r.dependencies : []).flatMap((d): ModDependency[] => {
      const dep = row(d);
      if (!dep || typeof dep.mod !== "string" || typeof dep.version !== "string") return [];
      return [{ mod: dep.mod, version: dep.version, project: typeof dep.project === "string" && REGISTRY_ID.test(dep.project) ? dep.project : undefined, required: dep.required === true }];
    }),
    // The file's name is the last part of its address; a link the site service blanked (a takedown) has none.
    file: { name: file.url.split("/").pop() ?? "", url: file.url, size: file.size, sha256: file.sha256, attestation: text(file.attestation) ?? "" },
  };
}

// The one place the index's shape is read: a project that isn't the shape the registry writes is left out.
function readProject(raw: unknown): ModProject | null {
  const p = row(raw);
  if (!p || typeof p.id !== "string" || !REGISTRY_ID.test(p.id) || typeof p.slug !== "string" || !REGISTRY_SLUG.test(p.slug) || typeof p.kind !== "string" || !KNOWN.has(p.kind)) return null;
  if (typeof p.name !== "string" || typeof p.mod !== "string" || typeof p.license !== "string" || !Array.isArray(p.releases)) return null;
  // The index lists a project's releases oldest first.
  const versions = p.releases.flatMap((r) => readRelease(r) ?? []).reverse();
  if (!versions.length) return null;
  return {
    id: p.id,
    slug: p.slug,
    mod: p.mod,
    kind: p.kind,
    name: p.name,
    summary: text(p.summary),
    description: text(p.description),
    authors: texts(p.authors),
    owners: texts(p.owners),
    license: p.license,
    homepage: text(p.homepage),
    issues: text(p.issues),
    source: text(p.source),
    repository: text(row(p.repository)?.name) ?? "",
    icon: pageImage(p.icon) || undefined,
    categories: texts(p.categories),
    screenshots: (Array.isArray(p.screenshots) ? p.screenshots : []).flatMap((s) => pageImage(row(s)?.path) || []),
    versions,
  };
}

function readIndex(index: unknown): { projects: ModProject[]; collections: ModCollection[] } | null {
  const i = row(index);
  if (!i || i.schema !== SCHEMA || !Array.isArray(i.projects)) return null;
  // A taken-down file is never offered: its release goes, and so does a project with none left.
  const kept = withDependencyPages(
    withoutRevoked(
      i.projects.flatMap((p) => readProject(p) ?? []),
      readRevoked(i.revoked),
    ),
  );
  return { projects: kept, collections: readCollections(i.collections, kept) };
}

async function getIndexUncached(): Promise<{ projects: ModProject[]; collections: ModCollection[] } | null> {
  try {
    const res = await fetch(INDEX_URL);
    if (!res.ok) throw new Error(`The registry responded ${res.status} ${res.statusText}`);
    // The signed file is the signature's four lines, then the index.
    const index = readIndex(browser ? await res.json() : JSON.parse((await res.text()).split("\n").slice(4).join("\n")));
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

export async function getMod(slug: string) {
  const mods = await getMods();
  return mods?.find((p) => p.slug === slug) ?? null;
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
