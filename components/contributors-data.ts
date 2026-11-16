import { githubFetch } from "@/components/github-api";
import { MOD_API_REPO } from "@/components/links";
import { SITE_MAKERS, SITE_REPO } from "@/components/team";
import { cached } from "@/lib/cache";

// Include Horizon's inherited history alongside new contributions to Ari's fork.
export const REPO = MOD_API_REPO;

const NOT_PEOPLE = new Set(["claude", "cursoragent", "noreply"]);


type GitHubContributor = { login: string; avatar_url: string; html_url: string; contributions: number; type: string };
export type Contributor = { login: string; avatar: string; url: string; commits: number };

async function getContributorsUncached(): Promise<Contributor[] | null> {
  const all: GitHubContributor[] = [];
  try {
    for (let page = 1; page <= 5; page++) {
      const res = await githubFetch(`/repos/${REPO}/contributors?per_page=100&page=${page}`);
      if (!res.ok) throw new Error(`GitHub responded ${res.status} ${res.statusText}`);
      const batch: GitHubContributor[] = await res.json();
      all.push(...batch);
      if (batch.length < 100) break;
    }
  } catch (error) {
    console.error(`Couldn't load contributors for ${REPO}:`, error);
    return null;
  }
  return all
    .filter((c) => c.type === "User" && !NOT_PEOPLE.has(c.login))
    .map((c) => ({ login: c.login, avatar: c.avatar_url, url: c.html_url, commits: c.contributions }));
}
export const getContributors = cached("getContributors", getContributorsUncached);


// How many pull requests each site maker opened on this site's repository.
async function getSitePullsUncached(): Promise<Record<string, number> | null> {
  try {
    const counts = await Promise.all(
      SITE_MAKERS.map(async (login) => {
        const res = await githubFetch(`/search/issues?q=${encodeURIComponent(`repo:${SITE_REPO} is:pr author:${login}`)}&per_page=1`);
        if (!res.ok) throw new Error(`GitHub responded ${res.status} ${res.statusText}`);
        return [login, ((await res.json()) as { total_count: number }).total_count] as const;
      }),
    );
    return Object.fromEntries(counts);
  } catch (error) {
    console.error(`Couldn't count pull requests in ${SITE_REPO}:`, error);
    return null;
  }
}
export const getSitePulls = cached("getSitePulls", getSitePullsUncached);
