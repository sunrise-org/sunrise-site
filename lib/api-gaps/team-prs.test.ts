import assert from "node:assert/strict";
import { test } from "node:test";
import { isModApi, mergedQuery, parseMergedPulls, parseTeamPulls, searchPath, searchUrl, teamQuery } from "./team-prs-parse.ts";

const item = (number: number, extra: object = {}) => ({
  number,
  title: `PR ${number}`,
  html_url: `https://github.com/sunrise-org/sunrise/pull/${number}`,
  updated_at: "2026-11-10T19:37:10Z",
  repository_url: "https://api.github.com/repos/sunrise-org/sunrise",
  user: { login: "Xmilon" },
  ...extra,
});

test("the query lists every author and repo", () => {
  assert.equal(
    teamQuery(["A", "B"], ["o/x", "o/y"]),
    "is:pr is:open author:A author:B repo:o/x repo:o/y",
  );
});

test("the github.com search keeps the same query", () => {
  assert.equal(searchUrl("is:pr author:A"), "https://github.com/pulls?q=is%3Apr%20author%3AA");
});

test("rows name their owner and repo and carry the draft flag, capped at the limit, with the full count", () => {
  const body = { total_count: 30, items: [item(1), item(2, { draft: true }), item(3, { repository_url: "https://api.github.com/repos/sunrise-org/sunny" })] };
  const { total, pulls } = parseTeamPulls(body, 2);
  assert.equal(total, 30);
  assert.deepEqual(pulls.map((p) => [p.repo, p.number, p.draft, p.author]), [
    ["sunrise-org/sunrise", 1, false, "Xmilon"],
    ["sunrise-org/sunrise", 2, true, "Xmilon"],
  ]);
});

test("a reply with no items is an error", () => {
  assert.throws(() => parseTeamPulls({ message: "rate limited" } as never));
});

test("the merged search asks for one repo's pull requests merged since a time, to the second", () => {
  assert.equal(mergedQuery("o/x", "2026-11-16T03:48:11.123Z"), "is:pr is:merged repo:o/x merged:>=2026-11-16T03:48:11Z");
  assert.equal(searchPath("is:pr", 100, 2), "/search/issues?q=is%3Apr&sort=updated&order=desc&per_page=100&page=2");
  assert.equal(searchPath("is:pr"), "/search/issues?q=is%3Apr&sort=updated&order=desc&per_page=30");
});

test("mod API work is told by its title or its labels; rollups and CI are not", () => {
  const modApi = [
    "feat(mod-api): a mod removes its own config and data files",
    "feature(mod-api): scoped fake-player attacks can start fully charged",
    "Mod API: scoreboard teams",
    "fix(hooks): living_incoming_damage declares version 3 once",
    "tooling(mod-tool): internals add, update and the wasm group build replace the manifest atomically",
    "feature(mods): open a player's ender chest with no block, from an item use",
    "LevelHost: redstone signal and collision-shape reads",
    "BlockStates: light emission, friction and solid render of a state; LevelRef: redstone conductor",
    "Expose the default replacement to remove_block listeners",
  ];
  const other = [
    "refactor(protocol): the play state's tests compile from play/tests.rs",
    "fix(launcher): a refresh token of another app registration asks to sign in again",
    "ci: the release builds keep their GitHub caches; the SDK pack reuses its stage tool",
    "ci: lint checks the prebuilt SDK's host and Windows libraries at once",
    "refactor(commands): extract teleport_pitch_tests from mod.rs",
  ];
  for (const title of modApi) assert.ok(isModApi({ title }), title);
  for (const title of other) assert.ok(!isModApi({ title }), title);
  assert.ok(isModApi({ title: "Ask a portal where it leads", labels: [{ name: "mods" }] }));
  assert.ok(!isModApi({ title: "Rollup 15: #1803, #1815", labels: [{ name: "rollup" }] }));
  assert.ok(!isModApi({ title: "Rollup 15: Mod API: scoreboard teams", labels: [{ name: "rollup" }] }));
});

test("the merged list keeps merged mod API pull requests only", () => {
  const body = {
    total_count: 3,
    items: [
      item(10, { title: "Mod API: scoreboard teams", user: { login: "J5Casey" }, pull_request: { merged_at: "2026-11-17T03:48:13Z" } }),
      item(11, { title: "Mod API: closed unmerged", pull_request: { merged_at: null } }),
      item(12, { title: "refactor(protocol): play/players.rs", pull_request: { merged_at: "2026-11-17T03:48:13Z" } }),
    ],
  };
  assert.deepEqual(parseMergedPulls(body), [
    { number: 10, title: "Mod API: scoreboard teams", url: "https://github.com/sunrise-org/sunrise/pull/10", author: "J5Casey", mergedAt: "2026-11-17T03:48:13Z" },
  ]);
  assert.throws(() => parseMergedPulls({ message: "rate limited" } as never));
});
