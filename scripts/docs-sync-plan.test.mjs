import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { commitExists, pickTarget, parseDiff, renderBody, tagCommit } from "./docs-sync-plan.mjs";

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

const target = { sha: SHA, short: "520fc48", nightlyDate: "2026-11-19", nightlyTag: "nightly" };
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
