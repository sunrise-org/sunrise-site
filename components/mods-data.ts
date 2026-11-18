import { githubFetch } from "@/components/github-api";
import { rawMainUrl } from "@/components/github-fresh";
import { KINDS, readRevoked, withoutRevoked, type ModProject, type Ratings } from "@/components/mods-logic";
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

function readIndex(index: unknown): ModProject[] | null {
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
  return withoutRevoked(listed, readRevoked(revoked));
}

async function getModsUncached(): Promise<ModProject[] | null> {
  try {
    const res = await fetch(INDEX_URL);
    if (!res.ok) throw new Error(`The registry responded ${res.status} ${res.statusText}`);
    const projects = readIndex(await res.json());
    if (!projects) throw new Error("The registry's index is in a format this site doesn't read");
    return projects;
  } catch (error) {
    console.error("Couldn't load the mod registry:", error);
    return null;
  }
}
export const getMods = cached("getMods", getModsUncached);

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

/** A pull request the submission form opened for an account, as "Your mods" lists it. */
export type Submission = { number: number; title: string; state: string; merged: boolean; url: string; created: string };

/**
 * The registry pull requests the submission form opened for `login`, newest first: the form writes
 * `<!-- submitted-by: <login> -->` into each one's body. GitHub's search matches words, so the body is checked again.
 */
async function getSubmissionsUncached(login: string): Promise<Submission[] | null> {
  const marker = `<!-- submitted-by: ${login.toLowerCase()} -->`;
  const query = `repo:sunrise-org/sunrise-mods is:pr in:body "submitted-by: ${login}"`;
  try {
    const res = await githubFetch(`/search/issues?q=${encodeURIComponent(query)}&sort=created&order=desc&per_page=50`);
    if (!res.ok) throw new Error(`GitHub responded ${res.status} ${res.statusText}`);
    const { items } = (await res.json()) as {
      items?: {
        number: number;
        title: string;
        state: string;
        html_url: string;
        created_at: string;
        body?: string;
        pull_request?: { merged_at?: string | null };
      }[];
    };
    return (items ?? [])
      .filter((i) => (i.body ?? "").toLowerCase().includes(marker))
      .map((i) => ({
        number: i.number,
        title: i.title,
        state: i.state,
        merged: Boolean(i.pull_request?.merged_at),
        url: i.html_url,
        created: i.created_at.slice(0, 10),
      }));
  } catch (error) {
    console.error(`Couldn't load the submissions of ${login}:`, error);
    return null;
  }
}
export const getSubmissions = cached("getSubmissions", getSubmissionsUncached);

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
