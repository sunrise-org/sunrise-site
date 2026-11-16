import { githubFetch } from "@/components/github-api";

import { TEAM } from "@/components/team";
import { GAME_REPO } from "@/components/game-repo";
import { REPO } from "./links";
import { parseTeamPulls, searchPath, teamQuery, type TeamPulls } from "./team-prs-parse";
import { cached } from "@/lib/cache";

export const TEAM_REPOS = [REPO, GAME_REPO] as const;
export const TEAM_QUERY = teamQuery(TEAM.flatMap((m) => (m.login ? [m.login] : [])), TEAM_REPOS);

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

