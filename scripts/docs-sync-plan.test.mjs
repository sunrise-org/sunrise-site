import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { commitExists, compareLines, fetchReleases, pickTarget, parseDiff, renderBody, tagCommit } from "./docs-sync-plan.mjs";

const SHA = "520fc4882de3abb8ecd8b98293f4d7263bc88181";
const UNANNOUNCED = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const OLD = "57b3c8c185e650c366850ee5d9c2f01e97076302";

// The real list's shape, newest last release kinds mixed in: SDK tags carry the full commit sha, and the
// Nightly's title names the commit it built as a seven-character token (titles don't count; tags do).
const releases = [
  { tag_name: "nightly", name: "Nightly 2026-11-19 · 520fc48", created_at: "2026-11-19T10:36:47Z" },
  { tag_name: `sdk-${UNANNOUNCED}`, name: "Mod SDK aaaaaaaaaa", created_at: "2026-11-19T09:00:00Z" },
  { tag_name: `sdk-${SHA}`, name: "Mod SDK 520fc4882d", created_at: "2026-11-19T08:09:34Z" },
  { tag_name: "verifier@1.0.0", name: "Verifier 1.0.0", created_at: "2026-11-19T05:50:08Z" },
  { tag_name: "launcher@1.1.1", name: "Sunrise Launcher 1.1.1", created_at: "2026-11-19T05:35:16Z" },
  { tag_name: "nightly-2026-11-19", name: "Nightly 2026-11-19 · ed3ac19", created_at: "2026-11-19T03:33:55Z" },
  { tag_name: "sdk-ed3ac19558d8dc1092c431312848cbb58fb01e41", name: "Mod SDK ed3ac19558", created_at: "2026-11-19T02:14:55Z" },
  { tag_name: "nightly-2026-11-17", name: "Nightly 2026-11-17 · 2d81263", created_at: "2026-11-17T18:23:19Z" },
  { tag_name: "sdk-2d8126336e579777eabf9b2fd8b3d476236a04f2", name: "Mod SDK 2d8126336e", created_at: "2026-11-17T15:39:54Z" },
];

// Where each tag points in the canonical clone, as `git rev-parse refs/tags/<tag>^{commit}` says.
const TAGS = {
  nightly: SHA,
  [`sdk-${UNANNOUNCED}`]: UNANNOUNCED,
  [`sdk-${SHA}`]: SHA,
  "nightly-2026-11-19": "ed3ac19558d8dc1092c431312848cbb58fb01e41",
  "sdk-ed3ac19558d8dc1092c431312848cbb58fb01e41": "ed3ac19558d8dc1092c431312848cbb58fb01e41",
  "nightly-2026-11-17": "2d8126336e579777eabf9b2fd8b3d476236a04f2",
  "sdk-2d8126336e579777eabf9b2fd8b3d476236a04f2": "2d8126336e579777eabf9b2fd8b3d476236a04f2",
};
const tags = (overrides = {}) => (tag) => ({ ...TAGS, ...overrides })[tag] ?? null;

test("the newest SDK whose commit a Nightly's tag points at wins, whatever order the list came in", () => {
  const target = pickTarget(releases, tags());
  assert.equal(target.sha, SHA);
  assert.equal(target.short, "520fc48");
  assert.equal(target.nightlyDate, "2026-11-19");
  assert.equal(target.nightlyTag, "nightly");
  assert.equal(target.game, "26.3");
});

test("an SDK whose Nightly is not out yet waits; without any pair there is no target", () => {
  const [{ created_at }] = releases;
  const sdkFirst = [{ tag_name: `sdk-${SHA}`, name: "Mod SDK 520fc4882d", created_at }];
  assert.equal(pickTarget(sdkFirst, tags()), null);
});

test("a title that mentions the commit proves nothing: the Nightly's tag must point at the SDK's full commit", () => {
  // The newest Nightly's title names 520fc48, but its tag is at another commit: the pair falls to the older one.
  const moved = pickTarget(releases, tags({ nightly: "1".repeat(40) }));
  assert.equal(moved.sha, "ed3ac19558d8dc1092c431312848cbb58fb01e41");
  // An sdk-<sha> release whose tag points somewhere else is not that SDK.
  const forged = pickTarget(releases, tags({ [`sdk-${SHA}`]: "2".repeat(40) }));
  assert.equal(forged.sha, "ed3ac19558d8dc1092c431312848cbb58fb01e41");
  // A Nightly titled for nothing in particular still pairs by its tag, dated by its release; a draft never does.
  const untitled = [
    { tag_name: `sdk-${SHA}`, name: "Mod SDK", created_at: "2026-11-19T08:00:00Z" },
    { tag_name: "nightly", name: "Build", created_at: "2026-11-19T09:00:00Z" },
  ];
  assert.equal(pickTarget(untitled, tags()).sha, SHA);
  assert.equal(pickTarget(untitled, tags()).nightlyDate, "2026-11-19");
  assert.equal(pickTarget([untitled[0], { ...untitled[1], draft: true }], tags()), null);
  // A tag name the clone can't safely be asked about is skipped, not passed to git.
  assert.equal(pickTarget([{ ...untitled[0], tag_name: `sdk-${SHA}` }, { ...untitled[1], tag_name: "--upload-pack=x" }], tags()), null);
});

test("a release titled like a Nightly is not one unless its tag is a Nightly tag", () => {
  const sdk = { tag_name: `sdk-${SHA}`, name: "Mod SDK 520fc4882d", created_at: "2026-11-19T08:00:00Z" };
  // An unrelated release at the same commit with a Nightly's title, and the SDK release itself titled like one.
  for (const fake of [
    { tag_name: "verifier@1.0.0", name: "Nightly 2026-11-19 · 520fc48", created_at: "2026-11-19T09:00:00Z" },
    { tag_name: "nightly-source/2026-11-19-520fc48", name: "Nightly 2026-11-19 · 520fc48", created_at: "2026-11-19T09:00:00Z" },
    { tag_name: "Nightly", name: "Nightly 2026-11-19 · 520fc48", created_at: "2026-11-19T09:00:00Z" },
    { tag_name: "nightly-2026-11-19-rc", name: "Nightly 2026-11-19", created_at: "2026-11-19T09:00:00Z" },
  ])
    assert.equal(pickTarget([sdk, fake], tags({ [fake.tag_name]: SHA })), null, fake.tag_name);
  assert.equal(pickTarget([{ ...sdk, name: "Nightly 2026-11-19 · 520fc48" }], tags()), null);
  // A dated Nightly tag dates the pair itself.
  const dated = pickTarget([sdk, { tag_name: "nightly-2026-11-18", name: "x", created_at: "2026-11-19T09:00:00Z" }], tags({ "nightly-2026-11-18": SHA }));
  assert.equal(dated.nightlyDate, "2026-11-18");
});

// One SDK and one Nightly at the same commit, `day` ordering them against other pairs.
const pair = (sha, tag, day) => [
  { tag_name: `sdk-${sha}`, created_at: `2026-12-${day}T01:00:00Z` },
  { tag_name: tag, created_at: `2026-12-${day}T02:00:00Z` },
];
const pick = (...pairs) => {
  const at = Object.fromEntries(pairs.flatMap(([sha, tag]) => [[`sdk-${sha}`, sha], [tag, sha]]));
  return pickTarget(pairs.flatMap((p) => pair(...p)), (tag) => at[tag] ?? null);
};
const [A, B, C] = ["a", "b", "c"].map((c) => c.repeat(40));

test("a Nightly tag names its Minecraft line and date; the tags without a line are 26.3's", () => {
  for (const [tag, game, date] of [
    ["nightly", "26.3", "2026-12-20"],
    ["nightly-2026-12-19", "26.3", "2026-12-19"],
    ["nightly-26.4", "26.4", "2026-12-20"],
    ["nightly-26.4-2026-12-19", "26.4", "2026-12-19"],
    ["nightly-26.4.1", "26.4.1", "2026-12-20"],
    ["nightly-26.4.1-2026-12-19", "26.4.1", "2026-12-19"],
  ])
    assert.deepEqual(pick([A, tag, "20"]), { sha: A, short: "aaaaaaa", game, nightlyDate: date, nightlyTag: tag }, tag);
});

test("malformed Nightly tags pair with nothing", () => {
  for (const tag of ["nightly-26", "nightly-26.4-rc", "nightly-026.4", "nightly-26.04", "nightly-26.4.01", "nightly-26.4.1.2", "nightly-26.4-2026-12", "nightly-26.4-", "nightly-", "nightly-26.4\n"])
    assert.equal(pick([A, tag, "20"]), null, JSON.stringify(tag));
});

test("the highest Minecraft line wins even when a lower line's SDK is newer, then the newest SDK in that line", () => {
  assert.equal(pick([A, "nightly-26.4", "10"], [B, "nightly", "20"]).sha, A);
  assert.equal(pick([A, "nightly-26.4-2026-12-10", "10"], [B, "nightly-26.4", "12"], [C, "nightly-26.3", "20"]).sha, B);
  assert.equal(pick([A, "nightly-26.10", "10"], [B, "nightly-26.4.1", "12"], [C, "nightly-26.4", "20"]).game, "26.10");
  // A higher line whose Nightly has no SDK at its commit is not a pair.
  const releases = [...pair(A, "nightly", "10"), { tag_name: "nightly-26.4", created_at: "2026-12-20T00:00:00Z" }];
  assert.equal(pickTarget(releases, (tag) => ({ [`sdk-${A}`]: A, nightly: A, "nightly-26.4": B })[tag] ?? null).game, "26.3");
  assert.deepEqual(["26.4", "26.10", "26.3", "27.0", "26.4.1"].sort(compareLines), ["26.3", "26.4", "26.4.1", "26.10", "27.0"]);
});

test("of a rolling and a dated Nightly at one commit, the newer release names the pair", () => {
  const all = (rolling, dated) => [
    { tag_name: `sdk-${A}`, created_at: "2026-12-20T00:00:00Z" },
    { tag_name: "nightly-26.4", created_at: `2026-12-20T${rolling}:00:00Z` },
    { tag_name: "nightly-26.4-2026-12-20", created_at: `2026-12-20T${dated}:00:00Z` },
  ];
  assert.equal(pickTarget(all("05", "04"), () => A).nightlyTag, "nightly-26.4");
  assert.equal(pickTarget(all("04", "05"), () => A).nightlyTag, "nightly-26.4-2026-12-20");
});

test("a release list longer than the pages read is said on stderr; a complete one is not", async (t) => {
  const serve = (total) =>
    t.mock.method(globalThis, "fetch", async (url) => {
      const page = Number(new URL(url).searchParams.get("page"));
      return { ok: true, json: async () => Array.from({ length: Math.max(0, Math.min(100, total - (page - 1) * 100)) }, () => ({})) };
    });
  const warned = t.mock.method(console, "error", () => {});
  serve(499);
  assert.equal((await fetchReleases("sunrise-org/sunrise")).length, 499);
  assert.equal(warned.mock.callCount(), 0);
  serve(600);
  assert.equal((await fetchReleases("sunrise-org/sunrise")).length, 500);
  assert.match(warned.mock.calls[0].arguments[0], /^::warning::.*first 5 pages/);
});

const scratch = mkdtempSync(join(tmpdir(), "docs-sync-plan-"));
after(() => rmSync(scratch, { recursive: true, force: true }));

test("in a real clone: tags resolve to full commits, and a recorded commit that is gone is a no, not a throw", () => {
  const env = { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null", GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" };
  const git = (...args) => execFileSync("git", ["-C", scratch, ...args], { env, encoding: "utf8" }).trim();
  git("init", "-q");
  git("commit", "-q", "--allow-empty", "-m", "one");
  const head = git("rev-parse", "HEAD");
  git("tag", `sdk-${head}`);
  git("tag", "-a", "-m", "annotated", "nightly");
  const resolve = tagCommit(scratch);
  assert.equal(resolve(`sdk-${head}`), head);
  assert.equal(resolve("nightly"), head);
  assert.equal(resolve("missing"), null);
  assert.equal(pickTarget([{ tag_name: `sdk-${head}`, created_at: "2026-11-19T01:00:00Z" }, { tag_name: "nightly", created_at: "2026-11-19T02:00:00Z" }], resolve).sha, head);
  assert.equal(commitExists(scratch, head), true);
  assert.equal(commitExists(scratch, OLD), false);
  assert.equal(commitExists(scratch, "not a sha"), false);
  assert.equal(commitExists(scratch, undefined), false);
  assert.throws(() => commitExists(join(scratch, "nowhere"), head));
});

test("the diff sorts into the pages the site copies, the book's images and what the sync doesn't copy", () => {
  const diff = parseDiff(
    [
      "M\tdocs/modding/src/how-to/publish.md",
      "A\tdocs/modding/src/start/quickstart.md",
      "D\tdocs/modding/src/players/old.md",
      "M\tdocs/modding/src/reference/api.md",
      "A\tdocs/modding/src/images/cover.png",
      "D\tdocs/modding/src/images/dropped.png",
      "M\tdocs/modding/src/style.css",
      "",
    ].join("\n"),
  );
  assert.deepEqual(diff.pages.changed, ["how-to/publish.md", "reference/api.md"]);
  assert.deepEqual(diff.pages.added, ["start/quickstart.md"]);
  assert.deepEqual(diff.pages.removed, ["players/old.md"]);
  assert.deepEqual(diff.images, ["images/cover.png", "images/dropped.png"]);
  assert.deepEqual(diff.others, ["style.css"]);
});

test("a diff line git doesn't write is an error, not a silently dropped page", () => {
  assert.throws(() => parseDiff("R100\told.md\tnew.md"), /unparsable/);
});

const target = { sha: SHA, short: "520fc48", game: "26.3", nightlyDate: "2026-11-19", nightlyTag: "nightly" };
const diff = {
  pages: { added: ["start/quickstart.md"], removed: [], changed: ["how-to/publish.md"] },
  images: [],
  others: [],
};

test("the body opens with the workflow's line and names the commit, the Nightly and the page changes", () => {
  const body = renderBody({ repo: "sunrise-org/sunrise", target, previous: OLD, diff });
  assert.ok(body.startsWith("> 🤖 Opened by the docs-sync workflow.\n"));
  assert.ok(body.includes(`tree/${SHA}/docs/modding`));
  assert.ok(body.includes("releases/tag/nightly)"));
  assert.ok(body.includes(`releases/tag/sdk-${SHA})`));
  assert.ok(body.includes("Nightly 2026-11-19"));
  assert.ok(body.includes(`Last synced at \`${OLD.slice(0, 7)}\``));
  assert.ok(body.includes("**Pages changed (1):** `how-to/publish.md`"));
  assert.ok(body.includes("**Pages added (1):** `start/quickstart.md`"));
  assert.ok(body.includes("**Pages removed (0):** none"));
});

test("the body names the Minecraft line of a versioned Nightly", () => {
  const versioned = { ...target, game: "26.4", nightlyDate: "2026-12-20", nightlyTag: "nightly-26.4" };
  for (const upToDate of [false, true])
    assert.ok(renderBody({ repo: "sunrise-org/sunrise", target: versioned, previous: OLD, diff, upToDate }).includes("[Nightly 26.4 2026-12-20](https://github.com/sunrise-org/sunrise/releases/tag/nightly-26.4)"));
});

test("long lists fold with a count, and images and book-only files get their own rows", () => {
  const many = Array.from({ length: 31 }, (_, i) => `reference/page-${i}.md`);
  const body = renderBody({
    repo: "sunrise-org/sunrise",
    target,
    previous: OLD,
    diff: { pages: { added: [], removed: [], changed: many }, images: ["images/cover.png"], others: ["style.css"] },
  });
  assert.ok(body.includes("… and 1 more"));
  assert.ok(body.includes("**Images updated (1):** `images/cover.png`"));
  assert.ok(body.includes("**Book-only files the sync doesn't copy (1):** `style.css`"));
});

test("the up-to-date body says so, and a lost previous commit is said too", () => {
  const done = renderBody({ repo: "sunrise-org/sunrise", target, previous: SHA, diff, upToDate: true });
  assert.ok(done.startsWith("> 🤖 Opened by the docs-sync workflow.\n"));
  assert.ok(done.includes("nothing to sync"));
  const lost = renderBody({
    repo: "sunrise-org/sunrise",
    target,
    previous: OLD,
    diff,
    note: "`source.json`'s commit 57b3c8c is not in sunrise-org/sunrise's history any more; the pages below are the whole book, not a diff.",
  });
  assert.ok(lost.includes("the pages below are the whole book"));
});
