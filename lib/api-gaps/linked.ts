import type { RefState } from "./types";

// The curated rows' linked issues and pull requests, asked for by number in one GraphQL query.

type LinkedNode = {
  __typename: "Issue" | "PullRequest";
  number: number;
  title: string;
  state: "OPEN" | "CLOSED" | "MERGED";
  assignees: { nodes: Array<{ login: string }> };
};
export type LinkedAnswer = { repository: Record<string, LinkedNode | null> | null };

const FIELDS = "__typename number title state assignees(first: 10) { nodes { login } }";

export function linkedQuery(numbers: readonly number[]): string {
  const items = numbers.map((n) => `n${n}: issueOrPullRequest(number: ${n}) { ... on Issue { ${FIELDS} } ... on PullRequest { ${FIELDS} } }`);
  return `query($owner: String!, $name: String!) { repository(owner: $owner, name: $name) { ${items.join(" ")} } }`;
}

// A number GitHub doesn't know answers null and is left out: its row keeps the reviewed state.
export function parseLinked(answer: LinkedAnswer): RefState[] {
  if (!answer.repository) throw new Error("GitHub's answer has no repository");
  return Object.values(answer.repository).flatMap((node): RefState[] =>
    node
      ? [
          {
            number: node.number,
            kind: node.__typename === "PullRequest" ? "pr" : "issue",
            title: node.title,
            state: node.state === "MERGED" ? "merged" : node.state === "OPEN" ? "open" : "closed",
            assignees: node.assignees.nodes.map((a) => a.login),
          },
        ]
      : [],
  );
}
