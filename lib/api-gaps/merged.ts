// The mod API pull requests merged in the last 24 hours: GraphQL's search with each pull request's files, so a pull
// request counts as mod API work by what it touches, not by its title.

export type MergedPull = { number: number; title: string; author: string; mergedAt: string };
export type MergedPulls = { readAt: string; pulls: MergedPull[] };

type SearchNode = {
  number?: number;
  title?: string;
  mergedAt?: string | null;
  author?: { login: string } | null;
  headRefName?: string;
  files?: { nodes: Array<{ path: string }> | null } | null;
};
export type MergedAnswer = {
  search: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: Array<SearchNode | null> };
};

// The mod API, its runtime, host, SDK and tools, and the modding book. GitHub lists a pull request's files under its
// branch's own names, so one branched before the crates' rename touches crates/horizon-mod-*.
const MOD_PATHS = ["crates/sunrise-mod-", "crates/horizon-mod-", "docs/modding/"];
export const touchesModApi = (paths: readonly string[]) => paths.some((p) => MOD_PATHS.some((root) => p.startsWith(root)));

// Rollups are left out, by label here and by branch in addMergedPage (some carry no label): each pull request they
// gather is listed on its own. GitHub's search returns at most 1,000.
export function mergedSearch(repo: string, since: string): string {
  return `is:pr is:merged repo:${repo} merged:>=${since.slice(0, 19)}Z -label:rollup`;
}

export const MERGED_QUERY = `query($q: String!, $after: String) {
  search(query: $q, type: ISSUE, first: 50, after: $after) {
    pageInfo { hasNextPage endCursor }
    nodes { ... on PullRequest { number title mergedAt author { login } headRefName files(first: 100) { nodes { path } } } }
  }
}`;

const ROLLUP_BRANCH = "sunrise-review-rollup-";

// One page's mod API pull requests, added to `into` by number: a pull request seen on two pages is listed once. Only a
// pull request's first 100 files are read, so one touching more can be missed when its mod paths come later.
export function addMergedPage(into: Map<number, MergedPull>, answer: MergedAnswer): void {
  for (const node of answer.search.nodes) {
    if (!node?.number || !node.mergedAt || node.headRefName?.startsWith(ROLLUP_BRANCH)) continue;
    if (!touchesModApi((node.files?.nodes ?? []).map((f) => f.path))) continue;
    into.set(node.number, { number: node.number, title: node.title ?? "", author: node.author?.login ?? "ghost", mergedAt: node.mergedAt });
  }
}

export const newestFirst = (pulls: Iterable<MergedPull>) => [...pulls].sort((a, b) => b.mergedAt.localeCompare(a.mergedAt) || b.number - a.number);
