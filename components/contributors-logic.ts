export type GitHubContributor = { login: string; avatar_url: string; html_url: string; contributions: number; type: string };
export type Contributor = { login: string; avatar: string; url: string; commits: number };

const NOT_PEOPLE = new Set(["claude", "cursoragent", "noreply"]);

// Counts are per repository, so inherited commits can appear in both totals.
export function mergeContributors(batches: GitHubContributor[][]): Contributor[] {
  const people = new Map<string, Contributor>();
  for (const c of batches.flat()) {
    const login = c.login.toLowerCase();
    if (c.type !== "User" || NOT_PEOPLE.has(login)) continue;
    const previous = people.get(login);
    if (previous) previous.commits += c.contributions;
    else people.set(login, { login: c.login, avatar: c.avatar_url, url: c.html_url, commits: c.contributions });
  }
  return [...people.values()].sort((a, b) => b.commits - a.commits || a.login.localeCompare(b.login));
}
