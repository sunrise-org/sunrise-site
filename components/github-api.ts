// GitHub reads: api.github.com at build time (GITHUB_TOKEN lifts the limit); in the browser, the site service's cached, allowlisted /api/github.
const API = "https://api.github.com";
const TIMEOUT = 20_000;

export async function githubFetch(path: string, { full = false, headers }: { full?: boolean; headers?: Record<string, string> } = {}): Promise<Response> {
  if (typeof window !== "undefined") {
    return fetch(`/api/github${path}`, { headers: { ...(full ? { "X-GitHub-Accept": "full" } : {}), ...headers }, signal: AbortSignal.timeout(TIMEOUT) });
  }
  const token = process.env.GITHUB_TOKEN?.trim();
  return fetch(`${API}${path}`, {
    headers: {
      Accept: full ? "application/vnd.github.full+json" : "application/vnd.github+json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    signal: AbortSignal.timeout(TIMEOUT),
  });
}
