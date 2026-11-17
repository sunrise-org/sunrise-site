import { githubFetch } from "@/components/github-api";

import { TEAM } from "@/components/team";
import { REPO } from "./links";
import { parseTeamPulls, searchPath, teamQuery, type TeamPulls } from "./team-prs-parse";
import { graphql } from "./graphql";
import { addMergedPage, MERGED_QUERY, mergedSearch, newestFirst, type MergedAnswer, type MergedPull, type MergedPulls } from "./merged";
import { cached } from "@/lib/cache";

export const TEAM_REPOS = [REPO] as const;
export const TEAM_QUERY = teamQuery(TEAM.flatMap((m) => (m.login ? [m.login] : [])), TEAM_REPOS);

const DAY = 86_400_000;
// GitHub's search stops at 1,000 results, twenty pages of 50.
const MERGED_PAGES = 20;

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
  const q = mergedSearch(REPO, new Date(Date.parse(readAt) - DAY).toISOString());
  try {
    const pulls = new Map<number, MergedPull>();
    let after: string | null = null;
    for (let page = 0; page < MERGED_PAGES; page++) {
      const answer: MergedAnswer = await graphql<MergedAnswer>(MERGED_QUERY, { q, after });
      addMergedPage(pulls, answer);
      if (!answer.search.pageInfo.hasNextPage) break;
      after = answer.search.pageInfo.endCursor;
    }
    return { readAt, pulls: newestFirst(pulls.values()) };
  } catch (error) {
    console.error("[api-gaps] couldn't list the merged pull requests:", error);
    return null;
  }
}
export const getMergedToday = cached("getMergedToday", getMergedTodayUncached);
