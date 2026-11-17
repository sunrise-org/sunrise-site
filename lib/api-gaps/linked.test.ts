import assert from "node:assert/strict";
import { test } from "node:test";
import { linkedQuery, parseLinked } from "./linked.ts";

test("one query asks for every linked number", () => {
  const q = linkedQuery([952, 1044]);
  assert.match(q, /n952: issueOrPullRequest\(number: 952\)/);
  assert.match(q, /n1044: issueOrPullRequest\(number: 1044\)/);
  assert.match(q, /repository\(owner: \$owner, name: \$name\)/);
});

test("issues and pull requests come back with their state and assignees; an unknown number is left out", () => {
  const refs = parseLinked({
    repository: {
      n1044: { __typename: "Issue", number: 1044, title: "Tasks", state: "OPEN", assignees: { nodes: [{ login: "a" }] } },
      n960: { __typename: "Issue", number: 960, title: "Disk", state: "CLOSED", assignees: { nodes: [] } },
      n1765: { __typename: "PullRequest", number: 1765, title: "Feature types", state: "MERGED", assignees: { nodes: [] } },
      n9999: null,
    },
  });
  assert.deepEqual(
    refs.map((r) => [r.number, r.kind, r.state, r.assignees.join(",")]),
    [
      [1044, "issue", "open", "a"],
      [960, "issue", "closed", ""],
      [1765, "pr", "merged", ""],
    ],
  );
  assert.throws(() => parseLinked({ repository: null }));
});
