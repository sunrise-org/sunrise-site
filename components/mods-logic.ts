export type ModFile = { name: string; url: string; size: number; sha256: string };
export type ModVersion = {
  version: string;
  published?: string;
  changelog?: string;
  api?: string;
  game: string;
  side?: string;
  capabilities?: string[];
  requires?: { id: string; version: string }[];
  file: ModFile;
};
export type ModProject = {
  id: string;
  kind: string;
  name: string;
  summary?: string;
  description?: string;
  authors?: string[];
  owners?: string[];
  license: string;
  source?: string;
  icon?: string;
  key?: string;
  categories?: string[];
  tags?: string[];
  screenshots?: string[];
  versions: ModVersion[];
  downloads?: number;
};
export type ModSummary = {
  id: string;
  kind: string;
  name: string;
  summary: string;
  authors: string[];
  downloads: number;
  version: string;
  icon: string;
  categories: string[];
  tags: string[];
  /** Its first screenshot, the gallery view's cover: "" when it has none. */
  cover: string;
  /** Its newest version's publish date (YYYY-MM-DD), "" when the index doesn't say. */
  updated: string;
};
/** A registry collection (sunrise-mods `collections/<id>.toml`): mods made to be played together, shown as one card. */
export type ModCollection = {
  id: string;
  name: string;
  summary: string;
  description: string;
  icon: string;
  /** The ids of its member mods that are listed, in the registry's order. */
  members: string[];
};
export type Rating = { average: number; count: number };
export type Ratings = Record<string, Rating>;

export const REGISTRY = "https://github.com/sunrise-org/sunrise-mods";
export const OFFICIAL_MODS = "https://playsunrise.net/mods";
export const SUBMIT_URL = "/mods/submit";
export const POLICY_URL = "/mods/policy";

// What the site lists and takes: Sunrise's own formats (.smod, .spack, .sshader). Resource packs, data packs and
// shaders/-folder packs aren't listed here.
export const KINDS = [
  ["mod", "Mods"],
  ["native-mod", "Native mods"],
  ["modpack", "Modpacks"],
  ["shader", "Shader packs"],
] as const;

export const KIND_NAMES: Record<string, string> = {
  mod: "Mod",
  "native-mod": "Native mod",
  modpack: "Modpack",
  shader: "Shader pack",
};

// Each kind's categories, as the registry checks them (sunrise_mod_package::index::page::categories): a project picks 1 to 3.
const MOD_CATEGORIES = [
  "adventure",
  "decoration",
  "economy",
  "equipment",
  "food",
  "game-mechanics",
  "library",
  "magic",
  "management",
  "minigame",
  "mobs",
  "optimization",
  "social",
  "storage",
  "technology",
  "transportation",
  "utility",
  "worldgen",
];
const SHADER_CATEGORIES = [
  "cartoon",
  "fantasy",
  "realistic",
  "semi-realistic",
  "vanilla-like",
  "atmosphere",
  "bloom",
  "colored-lighting",
  "foliage",
  "path-tracing",
  "pbr",
  "reflections",
  "shadows",
  "potato",
  "low",
  "medium",
  "high",
  "screenshot",
];
export const CATEGORIES: Record<string, readonly string[]> = {
  mod: MOD_CATEGORIES,
  "native-mod": MOD_CATEGORIES,
  modpack: ["adventure", "challenging", "combat", "kitchen-sink", "lightweight", "magic", "multiplayer", "optimization", "quests", "technology"],
  shader: SHADER_CATEGORIES,
};

const CATEGORY_WORDS: Record<string, string> = {
  pbr: "PBR",
  worldgen: "World generation",
  "semi-realistic": "Semi-realistic",
  "vanilla-like": "Vanilla-like",
};
/** A category's slug as a label: "game-mechanics" reads "Game mechanics". */
export const categoryLabel = (slug: string) => CATEGORY_WORDS[slug] ?? slug.charAt(0).toUpperCase() + slug.slice(1).replace(/-/g, " ");

export const CAPABILITIES: Record<string, string> = {
  "game-read": "see your position, health and the time",
  chat: "show you chat messages",
  hud: "draw text on your screen",
  storage: "save its own settings to disk",
  registries: "add blocks and items to your worlds",
};

export const SORTS = [
  ["updated", "Recently updated"],
  ["downloads", "Most downloaded"],
  ["rating", "Best rated"],
  ["name", "Name"],
] as const;
export type Sort = (typeof SORTS)[number][0];

export const https = (url?: string) => (typeof url === "string" && url.startsWith("https://") ? url : "");

const strings = (list: unknown) => (Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : []);
const SLUG_ID = /^[a-z0-9_]{1,64}$/;
const SLUG = /^[a-z0-9][a-z0-9-]{0,23}$/;
/** The project's categories that are its kind's, and its plain tags: the index may carry anything. */
export const categoriesOf = (p: ModProject) => strings(p.categories).filter((c) => CATEGORIES[p.kind]?.includes(c));
export const tagsOf = (p: ModProject) => strings(p.tags).filter((t) => SLUG.test(t));
/** Its screenshots, only from the registry's own Pages site (where it mirrors every image). */
export const screenshotsOf = (p: ModProject) => strings(p.screenshots).filter((u) => u.startsWith("https://sunrise-org.github.io/sunrise-mods/"));

export const fileSize = (bytes: number) => (bytes >= 1 << 20 ? `${(bytes / (1 << 20)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/** 950, 1.2k, 3.4M; `comma` writes the decimal mark as a comma (1,2k). */
export function count(n: number, comma = false) {
  const one = (x: number) => (comma ? x.toFixed(1).replace(".", ",") : x.toFixed(1));
  if (n < 1000) return String(n);
  if (n < 1e6) return `${one(n / 1e3)}k`;
  return `${one(n / 1e6)}M`;
}

export const safeDownloads = (n?: number) => (Number.isSafeInteger(n) && (n as number) > 0 ? (n as number) : 0);

export const downloadsText = (n: number) => `${count(n)} download${n === 1 ? "" : "s"}`;

export function ratingOf(ratings: Ratings | null, id: string): Rating | null {
  const r = ratings?.[id];
  return r && Number.isFinite(r.average) && Number.isSafeInteger(r.count) && r.count > 0 ? r : null;
}

export function summarize(p: ModProject): ModSummary {
  return {
    id: p.id,
    kind: p.kind,
    name: p.name,
    summary: p.summary ?? "",
    authors: p.authors ?? [],
    downloads: safeDownloads(p.downloads),
    version: p.versions[0].version,
    icon: https(p.icon),
    categories: categoriesOf(p),
    tags: tagsOf(p),
    cover: screenshotsOf(p)[0] ?? "",
    updated: calendarDate(p.versions[0].published),
  };
}

/** Ratings are open once the service answers and at least one project has one: until then "Best rated" would only be A-Z. */
export const ratingsOpen = (ratings: Ratings | null) => !!ratings && Object.keys(ratings).some((id) => ratingOf(ratings, id));

/** The sorts the list offers: "Best rated" only while ratings are open. */
export const sortsFor = (ratings: Ratings | null) => SORTS.filter(([value]) => value !== "rating" || ratingsOpen(ratings));

/** The index's collections that have the shape the registry writes, their members cut to the projects listed; one left with none is left out. */
export function readCollections(raw: unknown, projects: readonly { id: string }[]): ModCollection[] {
  if (!Array.isArray(raw)) return [];
  const listed = new Set(projects.map((p) => p.id));
  const out: ModCollection[] = [];
  for (const c of raw) {
    if (!c || typeof c !== "object" || typeof c.id !== "string" || typeof c.name !== "string" || !SLUG_ID.test(c.id) || !Array.isArray(c.members)) continue;
    const members = (c.members as unknown[]).flatMap((m): string[] => {
      const id = m && typeof m === "object" ? (m as { id?: unknown }).id : undefined;
      return typeof id === "string" && listed.has(id) ? [id] : [];
    });
    if (!members.length) continue;
    out.push({
      id: c.id,
      name: c.name,
      summary: typeof c.summary === "string" ? c.summary : "",
      description: typeof c.description === "string" ? c.description : "",
      icon: https(c.icon),
      members: [...new Set(members)],
    });
  }
  return out;
}

/** The collections each mod is a member of, by mod id, in the index's order. */
export function collectionsByMember(collections: readonly ModCollection[]): Map<string, ModCollection[]> {
  const out = new Map<string, ModCollection[]>();
  for (const c of collections) for (const id of c.members) out.set(id, [...(out.get(id) ?? []), c]);
  return out;
}

/** The page anchor of a collection's card on the mods page. */
export const collectionAnchor = (id: string) => `collection-${id}`;

export function sorted(projects: ModSummary[], by: Sort, ratings: Ratings | null) {
  const avg = (p: ModSummary) => ratingOf(ratings, p.id)?.average ?? 0;
  const votes = (p: ModSummary) => ratingOf(ratings, p.id)?.count ?? 0;
  const name = (a: ModSummary, b: ModSummary) => a.name.localeCompare(b.name);
  const order = {
    updated: (a: ModSummary, b: ModSummary) => b.updated.localeCompare(a.updated) || name(a, b),
    downloads: (a: ModSummary, b: ModSummary) => b.downloads - a.downloads || name(a, b),
    rating: (a: ModSummary, b: ModSummary) => avg(b) - avg(a) || votes(b) - votes(a) || name(a, b),
    name,
  }[by];
  return [...projects].sort(order);
}

export function matches(p: ModSummary, kind: string, text: string, category = "") {
  if (kind !== "all" && p.kind !== kind) return false;
  if (category && !p.categories.includes(category)) return false;
  const hay = `${p.id} ${p.name} ${p.summary} ${p.authors.join(" ")} ${p.tags.join(" ")}`.toLowerCase();
  return text
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.includes(w));
}

export function apiLabel(api?: string) {
  if (!api) return "";
  const native = /^native-\d+\/([0-9a-f]{40})\//.exec(api);
  return native ? `made on Sunrise ${native[1].slice(0, 7)}` : `API ${api}`;
}

const LOGIN = /^(?!-)(?!.*--)[A-Za-z0-9-]{1,39}(?<!-)$/;
export const owners = (p: ModProject) => (p.owners ?? []).filter((o) => LOGIN.test(o));

export const isOfficial = (p: ModProject) =>
  (p.authors ?? []).length === 1 &&
  ["Sunrise", "Horizon"].includes(p.authors?.[0] ?? "") &&
  /^https:\/\/github\.com\/(sunrise-org|horizon-rust)\//.test(p.source ?? "");

export const installCommand = (id: string) => `horizon-launcher mods install --source horizon ${id}`;

/** `YYYY-MM-DD` when it is a real day ("2026-13-01" isn't), otherwise "": the registry checks only the shape. */
export function calendarDate(s?: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? "");
  if (!m) return "";
  const d = new Date(0);
  d.setUTCFullYear(+m[1], +m[2] - 1, +m[3]); // not Date.UTC, which reads years 0-99 as 1900-1999
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? (s as string) : "";
}

/** A takedown in the index's `revoked`: one file by its SHA-256, or every version of `id` without one. */
export type Revocation = { id: string; sha256?: string; reason?: string; date?: string };

/** The takedown that covers this file of `id`, as the launcher reads it (`Index::revoked`). */
export function revocationOf(revoked: readonly Revocation[], id: string, sha256: string) {
  return revoked.find((r) => r.id === id && (!r.sha256 || r.sha256.toLowerCase() === sha256.toLowerCase()));
}

/** The projects with every taken-down version left out, and a project left with none left out too, as the launcher does. */
export function withoutRevoked(projects: ModProject[], revoked: readonly Revocation[]): ModProject[] {
  if (!revoked.length) return projects;
  return projects.map((p) => ({ ...p, versions: p.versions.filter((v) => !revocationOf(revoked, p.id, v.file.sha256)) })).filter((p) => p.versions.length > 0);
}

/** The index's takedowns that have the shape the launcher reads; anything else is left out. */
export function readRevoked(revoked: unknown): Revocation[] {
  if (!Array.isArray(revoked)) return [];
  return revoked.filter(
    (r): r is Revocation => r && typeof r === "object" && typeof r.id === "string" && (r.sha256 === undefined || typeof r.sha256 === "string"),
  );
}
