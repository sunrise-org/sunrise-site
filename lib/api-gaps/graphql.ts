// GitHub's GraphQL API, read at build time. Unlike the REST reads it needs GITHUB_TOKEN; without one the caller's
// section says GitHub couldn't be read.
const TIMEOUT = 20_000;

export async function graphql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) throw new Error("GitHub's GraphQL API needs GITHUB_TOKEN");
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!res.ok) throw new Error(`GitHub responded ${res.status} for a GraphQL query`);
  const body = (await res.json()) as { data?: T | null; errors?: Array<{ message: string }> };
  if (!body.data) throw new Error(`GitHub's GraphQL answer has no data: ${(body.errors ?? []).map((e) => e.message).join("; ")}`);
  return body.data;
}
