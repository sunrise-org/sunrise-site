export type ModFile = { name: string; url: string; size: number; sha256: string; attestation: string };
/** A mod a release needs. `project` is the ID of the registry project that provides it; `page` is that project's page address, set only when the index lists it. */
export type ModDependency = { mod: string; version: string; project?: string; page?: string; required: boolean };
/** A release of a project, as the registry's index lists it (sunrise-mods `v2/index.signed`, `releases`). */
export type ModVersion = {
  version: string;
  published?: string;
  /** The Sunrise build it was made for, such as `nightly-2026-11-20-9425651`. */
  sunrise: string;
  /** Every build the registry found it fits. */
  fits: string[];
  dependencies: ModDependency[];
  file: ModFile;
};
/** A registry project with its page; `versions` is newest first. */
export type ModProject = {
  /** The registry's project ID: eight base62 characters. */
  id: string;
  /** Its page address, `/mods/<slug>` (sunrise-mods docs/registry-v2.md, reader rule 6). */
  slug: string;
  /** The mod's own id, from its manifest. */
  mod: string;
  kind: string;
  name: string;
  summary?: string;
  description?: string;
  authors?: string[];
  owners?: string[];
  license: string;
  homepage?: string;
  issues?: string;
  source?: string;
  /** owner/name of the repository its releases are built in. */
  repository: string;
  icon?: string;
  categories?: string[];
  screenshots?: string[];
  versions: ModVersion[];
};
export type ModSummary = {
  id: string;
  slug: string;
  mod: string;
  kind: string;
  name: string;
  summary: string;
  authors: string[];
  version: string;
  icon: string;
  categories: string[];
  /** Its first screenshot, the gallery view's cover: "" when it has none. */
  cover: string;
  /** Its newest version's publish date (YYYY-MM-DD), "" when the index doesn't say. */
  updated: string;
  /** owner/name of the repository its releases are built in. */
  repository: string;
  /** On a card that stands for one mod with several ports: every port, in the launcher's order. */
  ports?: ModSummary[];
};
/** A registry collection (sunrise-mods `registry/collections/<id>/`): one publisher's mods made to be played together, shown as one card. */
export type ModCollection = {
  id: string;
  name: string;
  summary: string;
  description: string;
  icon: string;
  /** The project IDs of its members that are listed, in the registry's order. */
  members: string[];
};
export type Rating = { average: number; count: number };
export type Ratings = Record<string, Rating>;

export const REGISTRY = "https://github.com/sunrise-org/sunrise-mods";
export const OFFICIAL_MODS = "https://playsunrise.net/mods";
export const SUBMIT_URL = "/mods/submit";
export const GENERATOR_URL = "/mods/generator";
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

export const SORTS = [
  ["updated", "Recently updated"],
  ["rating", "Best rated"],
  ["name", "Name"],
] as const;
export type Sort = (typeof SORTS)[number][0];

export const https = (url?: string) => (typeof url === "string" && url.startsWith("https://") ? url : "");

const strings = (list: unknown) => (Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : []);
/** A registry ID (a project's or a collection's): eight base62 characters. */
export const REGISTRY_ID = /^[A-Za-z0-9]{8}$/;
/** A project's page address, as the registry's check accepts it (sunrise-mods bot `schema.rs`, `Slug`). */
export const REGISTRY_SLUG = /^[a-z0-9_-]+$/;
/** Where the registry publishes the index and every page image it names by path. */
export const PAGES = "https://sunrise-org.github.io/sunrise-mods/v2/";
const PAGE_IMAGE = /^pages\/[A-Za-z0-9]{8}\/[0-9a-f]{64}\.(png|jpg)$/;
/** The address of a page image the index names by path; "" for a path that isn't the registry's shape. */
export const pageImage = (path: unknown) => (typeof path === "string" && PAGE_IMAGE.test(path) ? PAGES + path : "");
/** The project's categories that are its kind's: the index may carry anything. */
export const categoriesOf = (p: ModProject) => strings(p.categories).filter((c) => CATEGORIES[p.kind]?.includes(c));
/** Its screenshots, only from the registry's own Pages site (where it mirrors every image). */
export const screenshotsOf = (p: ModProject) => strings(p.screenshots).filter((u) => u.startsWith(PAGES));

export const fileSize = (bytes: number) => (bytes >= 1 << 20 ? `${(bytes / (1 << 20)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

export function ratingOf(ratings: Ratings | null, id: string): Rating | null {
  const r = ratings?.[id];
  return r && Number.isFinite(r.average) && Number.isSafeInteger(r.count) && r.count > 0 ? r : null;
}

export function summarize(p: ModProject): ModSummary {
  return {
    id: p.id,
    slug: p.slug,
    mod: p.mod,
    kind: p.kind,
    name: p.name,
    summary: p.summary ?? "",
    authors: p.authors ?? [],
    version: p.versions[0].version,
    icon: https(p.icon),
    categories: categoriesOf(p),
    cover: screenshotsOf(p)[0] ?? "",
    updated: calendarDate(p.versions[0].published),
    repository: p.repository,
  };
}

type Port = { mod: string; kind: string; name: string; repository: string };

/**
 * The listed projects that are ports of one mod, as the launcher groups them (sunrise-launcher `src/mods/ports.rs`,
 * `group_ports` with every port shown, since the site knows no build): two or more mod or native-mod projects that
 * share an in-game `mod` id, ordered by publisher repository. [] for a project that is in no such group: the mod's
 * only project, one of another kind (a shader pack that carries the same id), or one with no `mod` id.
 */
export function portsOf<T extends Port>(projects: readonly T[], of: Port): T[] {
  const isMod = (p: Port) => p.kind === "mod" || p.kind === "native-mod";
  if (!of.mod || !isMod(of)) return [];
  const ports = projects.filter((p) => p.mod === of.mod && isMod(p));
  if (ports.length < 2) return [];
  const publisher = (p: T) => p.repository.toLowerCase();
  return ports.sort((a, b) => (publisher(a) < publisher(b) ? -1 : publisher(a) > publisher(b) ? 1 : 0));
}

/** The name that heads a group of ports: the plainest, which is the shortest ("Jade", not "Jade (arismoko)"). */
export const portsName = (ports: readonly Port[]) => ports.reduce((name, p) => (name === "" || [...p.name].length < [...name].length ? p.name : name), "");

/** The list with each mod's ports folded into one card, where the first of them stood: the card is the first port's, under the group's name, newest date and every port's categories. */
export function withPortGroups(projects: readonly ModSummary[]): ModSummary[] {
  const folded = new Set<string>();
  return projects.flatMap((p) => {
    const ports = portsOf(projects, p);
    if (!ports.length) return [p];
    if (folded.has(p.mod)) return [];
    folded.add(p.mod);
    return [
      {
        ...ports[0],
        name: portsName(ports),
        categories: [...new Set(ports.flatMap((port) => port.categories))],
        updated: ports.map((port) => port.updated).sort().at(-1) ?? "",
        ports,
      },
    ];
  });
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
    if (!c || typeof c !== "object" || typeof c.id !== "string" || typeof c.name !== "string" || !REGISTRY_ID.test(c.id) || !Array.isArray(c.members)) continue;
    const members = (c.members as unknown[]).flatMap((m): string[] => {
      const id = m && typeof m === "object" ? (m as { project?: unknown }).project : undefined;
      return typeof id === "string" && listed.has(id) ? [id] : [];
    });
    if (!members.length) continue;
    out.push({
      id: c.id,
      name: c.name,
      summary: typeof c.summary === "string" ? c.summary : "",
      description: typeof c.description === "string" ? c.description : "",
      icon: pageImage(c.icon),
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
  // A card of ports stands where its best-rated port would: each port is rated on its own, and no rating is the group's.
  const best = (p: ModSummary) =>
    (p.ports ?? [p]).map((port) => ratingOf(ratings, port.id)).reduce((a, b) => (b && (!a || b.average > a.average || (b.average === a.average && b.count > a.count)) ? b : a), null);
  const avg = (p: ModSummary) => best(p)?.average ?? 0;
  const votes = (p: ModSummary) => best(p)?.count ?? 0;
  const name = (a: ModSummary, b: ModSummary) => a.name.localeCompare(b.name);
  const order = {
    updated: (a: ModSummary, b: ModSummary) => b.updated.localeCompare(a.updated) || name(a, b),
    rating: (a: ModSummary, b: ModSummary) => avg(b) - avg(a) || votes(b) - votes(a) || name(a, b),
    name,
  }[by];
  return [...projects].sort(order);
}

export function matches(p: ModSummary, kind: string, text: string, category = ""): boolean {
  // A card of ports matches when any of its ports does, as in the launcher.
  if (p.ports) return p.ports.some((port) => matches(port, kind, text, category));
  if (kind !== "all" && p.kind !== kind) return false;
  if (category && !p.categories.includes(category)) return false;
  const hay = `${p.id} ${p.slug} ${p.mod} ${p.name} ${p.summary} ${p.repository} ${p.authors.join(" ")}`.toLowerCase();
  return text
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => hay.includes(w));
}

const LOGIN = /^(?!-)(?!.*--)[A-Za-z0-9-]{1,39}(?<!-)$/;
export const owners = (p: ModProject) => (p.owners ?? []).filter((o) => LOGIN.test(o));

/** Made by Sunrise: its releases are built in one of the organization's own repositories. */
export const isOfficial = (p: ModProject) => p.repository.startsWith("sunrise-org/");

export const installCommand = (id: string) => `sunrise-launcher mods install --source sunrise ${id}`;

/** `YYYY-MM-DD` when it is a real day ("2026-13-01" isn't), otherwise "": the registry checks only the shape. */
export function calendarDate(s?: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? "");
  if (!m) return "";
  const d = new Date(0);
  d.setUTCFullYear(+m[1], +m[2] - 1, +m[3]); // not Date.UTC, which reads years 0-99 as 1900-1999
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3] ? (s as string) : "";
}

/** A takedown in the index's `revoked`: one file by its SHA-256, or every release of `project` without one. */
export type Revocation = { project: string; sha256?: string | null; reason?: string; date?: string };

/** The takedown that covers this file of `id`, as the launcher reads it (`Index::revoked`). */
export function revocationOf(revoked: readonly Revocation[], id: string, sha256: string) {
  return revoked.find((r) => r.project === id && (!r.sha256 || r.sha256.toLowerCase() === sha256.toLowerCase()));
}

/** The projects with every taken-down version left out, and a project left with none left out too, as the launcher does. */
export function withoutRevoked(projects: ModProject[], revoked: readonly Revocation[]): ModProject[] {
  if (!revoked.length) return projects;
  return projects.map((p) => ({ ...p, versions: p.versions.filter((v) => !revocationOf(revoked, p.id, v.file.sha256)) })).filter((p) => p.versions.length > 0);
}

/** Sets each dependency's `page` to the page address of the listed project that provides it; one whose project isn't listed has none. */
export function withDependencyPages(projects: ModProject[]): ModProject[] {
  const pages = new Map(projects.map((p) => [p.id, p.slug]));
  const paged = (d: ModDependency) => ({ ...d, page: d.project === undefined ? undefined : pages.get(d.project) });
  return projects.map((p) => ({ ...p, versions: p.versions.map((v) => ({ ...v, dependencies: v.dependencies.map(paged) })) }));
}

/** The index's takedowns that have the shape the launcher reads; anything else is left out. */
export function readRevoked(revoked: unknown): Revocation[] {
  if (!Array.isArray(revoked)) return [];
  return revoked.filter(
    (r): r is Revocation => r && typeof r === "object" && typeof r.project === "string" && (r.sha256 == null || typeof r.sha256 === "string"),
  );
}
