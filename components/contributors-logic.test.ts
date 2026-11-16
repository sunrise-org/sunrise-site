import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeContributors, type GitHubContributor } from "./contributors-logic.ts";

test("contributors combine both repositories by account, sum counts, and exclude bots", () => {
  const person = (login: string, contributions: number, type = "User"): GitHubContributor => ({ login, contributions, type, avatar_url: `${login}.png`, html_url: `https://github.com/${login}` });
  const merged = mergeContributors([
    [person("Ari", 10), person("Xmilon", 3), person("Claude", 100)],
    [person("ari", 4), person("Upstream", 20), person("robot[bot]", 500, "Bot")],
  ]);
  assert.deepEqual(merged.map(({ login, commits }) => [login, commits]), [["Upstream", 20], ["Ari", 14], ["Xmilon", 3]]);
  assert.equal(merged[1].url, "https://github.com/Ari");
  assert.deepEqual(mergeContributors([[], []]), []);
});
