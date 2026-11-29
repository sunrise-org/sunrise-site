import assert from "node:assert/strict";
import { test } from "node:test";
import { sdkBuilds } from "./sdk-builds.ts";

const sha = (c: string) => c.repeat(40);
const release = (tag_name: string, published_at: string | null, draft = false) => ({ tag_name, draft, published_at });

test("the nightly's build comes first, then sdk releases newest first, without drafts, other tags or the nightly's twin", () => {
  const builds = sdkBuilds(
    [
      release(`sdk-${sha("a")}`, "2026-11-20T02:00:00Z"),
      release(`sdk-${sha("b")}`, "2026-11-26T02:00:00Z"),
      release(`sdk-${sha("c")}`, "2026-11-27T02:00:00Z", true),
      release("launcher@1.3.10", "2026-11-28T01:00:00Z"),
      release("sdk-short", "2026-11-28T01:00:00Z"),
      release(`sdk-${sha("d")}`, "2026-11-10T02:00:00Z"),
    ],
    { commit: sha("a"), date: "2026-11-20" },
  );
  assert.deepEqual(
    builds.map((b) => [b.short, b.date, b.nightly]),
    [["aaaaaaa", "2026-11-20", true], ["bbbbbbb", "2026-11-26", false], ["ddddddd", "2026-11-10", false]],
  );
  assert.equal(builds[0].commit, sha("a"));
});
