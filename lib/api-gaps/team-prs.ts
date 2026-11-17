import { githubFetch } from "@/components/github-api";

import { TEAM } from "@/components/team";
import { REPO } from "./links";
import { mergedQuery, parseMergedPulls, parseTeamPulls, searchPath, teamQuery, type MergedPulls, type TeamPulls } from "./team-prs-parse";
import { cached } from "@/lib/cache";

export const TEAM_REPOS = [REPO] as const;
export const TEAM_QUERY = teamQuery(TEAM.flatMap((m) => (m.login ? [m.login] : [])), TEAM_REPOS);

const DAY = 86_400_000;
// A busy day merges a few hundred pull requests through rollups; the search gives at most 100 a page.
const MERGED_PAGES = 4;

// The team's open pull requests; null when GitHub would not answer, and the page leaves the section out.
async function getTeamPullsUncached(): Promise<TeamPulls | null> {
  try {
    const res = await githubFetch(searchPath(TEAM_QUERY));
    if (!res.ok) throw new Error(`GitHub responded ${res.status} for the search`);
    const pulls = parseTeamPulls(await res.json());
    return pulls;
  } catch (error) {
    console.error("[api-gaps] couldn't list the team's pull requests:", error);
    return null;
  }
}
export const getTeamPulls = cached("getTeamPulls", getTeamPullsUncached);

// The mod API pull requests merged into Sunrise in the last 24 hours, newest first; null when GitHub would not answer.
async function getMergedTodayUncached(): Promise<MergedPulls | null> {
  const readAt = new Date().toISOString();
  const query = mergedQuery(REPO, new Date(Date.parse(readAt) - DAY).toISOString());
  try {
    const pulls = [];
    for (let page = 1; page <= MERGED_PAGES; page++) {
      const res = await githubFetch(searchPath(query, 100, page));
      if (!res.ok) throw new Error(`GitHub responded ${res.status} for the merged search`);
      const body = await res.json();
      pulls.push(...parseMergedPulls(body));
      if (page * 100 >= body.total_count) break;
    }
    pulls.sort((a, b) => b.mergedAt.localeCompare(a.mergedAt) || b.number - a.number);
    return { readAt, pulls };
  } catch (error) {
    console.error("[api-gaps] couldn't list the merged pull requests:", error);
    return null;
  }
}
export const getMergedToday = cached("getMergedToday", getMergedTodayUncached);
