export const SHOWN = 12;

export type TeamPull = { repo: string; number: number; title: string; url: string; author: string; draft: boolean; updatedAt: string };
export type TeamPulls = { total: number; pulls: TeamPull[] };

// The mod API pull requests merged in the 24 hours before readAt.
export type MergedPull = { number: number; title: string; url: string; author: string; mergedAt: string };
export type MergedPulls = { readAt: string; pulls: MergedPull[] };

type SearchItem = {
  number: number;
  title: string;
  html_url: string;
  draft?: boolean;
  updated_at: string;
  repository_url: string;
  user: { login: string } | null;
  labels?: Array<{ name: string }>;
  pull_request?: { merged_at: string | null };
};
type SearchBody = { total_count: number; items: SearchItem[] };

// Several author: and repo: qualifiers each match any of their values.
export function teamQuery(logins: readonly string[], repos: readonly string[]): string {
  return ["is:pr", "is:open", ...logins.map((l) => `author:${l}`), ...repos.map((r) => `repo:${r}`)].join(" ");
}

// Every pull request of `repo` merged at or after `since` (ISO, to the second).
export function mergedQuery(repo: string, since: string): string {
  return `is:pr is:merged repo:${repo} merged:>=${since.slice(0, 19)}Z`;
}

export const searchPath = (query: string, perPage = 30, page = 1) =>
  `/search/issues?q=${encodeURIComponent(query)}&sort=updated&order=desc&per_page=${perPage}${page > 1 ? `&page=${page}` : ""}`;
export const searchUrl = (query: string) => `https://github.com/pulls?q=${encodeURIComponent(query)}`;

function checked(body: SearchBody): SearchBody {
  if (!Array.isArray(body.items) || typeof body.total_count !== "number") throw new Error("GitHub's search has no items");
  return body;
}

export function parseTeamPulls(body: SearchBody, limit = SHOWN): TeamPulls {
  const { items, total_count } = checked(body);
  const pulls = items.slice(0, limit).map((item): TeamPull => ({
    repo: item.repository_url.replace(/^.*\/repos\//, ""),
    number: item.number,
    title: item.title,
    url: item.html_url,
    author: item.user?.login ?? "ghost",
    draft: item.draft === true,
    updatedAt: item.updated_at,
  }));
  return { total: total_count, pulls };
}

// Sunrise's titles name their area ("feat(mod-api): …", "Mod API: …", "fix(hooks): …", "tooling(mod-tool): …") and
// its labels mark mod work. A rollup only gathers pull requests that are listed on their own, and CI work isn't the API.
const MOD_TITLE = /\bmod[- ]?api\b|\bhooks?\b|\bmods?\b(?!\.rs)|\bmod-tool\b|\bsdk\b|\bmodding\b|\bregistrars?\b|\blisteners?\b|\bexpose[sd]?\b/i;
// The API's own type names: LevelHost, EntityRef, BlockStates.
const HOST_TRAIT = /\b[A-Z]\w*(?:Host|Ref|States)\b/;
const NOT_MOD = /^ci\b/i;
const MOD_LABELS = new Set(["mods", "forge-layer", "roadmap:mods"]);

export function isModApi(item: Pick<SearchItem, "title" | "labels">): boolean {
  const labels = (item.labels ?? []).map((l) => l.name);
  if (labels.includes("rollup") || NOT_MOD.test(item.title)) return false;
  return MOD_TITLE.test(item.title) || HOST_TRAIT.test(item.title) || labels.some((l) => MOD_LABELS.has(l));
}

// The mod API pull requests of one page of the merged search, newest merge first once every page is in.
export function parseMergedPulls(body: SearchBody): MergedPull[] {
  return checked(body).items.flatMap((item): MergedPull[] =>
    item.pull_request?.merged_at && isModApi(item)
      ? [{ number: item.number, title: item.title, url: item.html_url, author: item.user?.login ?? "ghost", mergedAt: item.pull_request.merged_at }]
      : [],
  );
}
