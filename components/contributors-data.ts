import { githubFetch } from "@/components/github-api";
import { MOD_API_REPO } from "@/components/links";
import { cached } from "@/lib/cache";
import { mergeContributors, type GitHubContributor, type Contributor } from "./contributors-logic.ts";
export type { Contributor } from "./contributors-logic.ts";

// Include Horizon's inherited history alongside new contributions to Ari's fork.
export const REPOS = [MOD_API_REPO, "horizon-rust/horizon"] as const;

async function getContributorsUncached(): Promise<Contributor[] | null> {
  try {
    const batches = await Promise.all(REPOS.map(async (repo) => {
      const all: GitHubContributor[] = [];
      for (let page = 1; page <= 5; page++) {
        const res = await githubFetch(`/repos/${repo}/contributors?per_page=100&page=${page}`);
        if (!res.ok) throw new Error(`${repo}: GitHub responded ${res.status} ${res.statusText}`);
        const batch: GitHubContributor[] = await res.json();
        all.push(...batch);
        if (batch.length < 100) break;
      }
      return all;
    }));
    return mergeContributors(batches);
  } catch (error) {
    console.error(`Couldn't load contributors for ${REPOS.join(", ")}:`, error);
    return null;
  }
}
export const getContributors = cached("getContributors", getContributorsUncached);
