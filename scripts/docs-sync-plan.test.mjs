import assert from "node:assert/strict";
import { test } from "node:test";
import { pickTarget, parseDiff, renderBody } from "./docs-sync-plan.mjs";

const SHA = "520fc4882de3abb8ecd8b98293f4d7263bc88181";
const UNANNOUNCED = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
const OLD = "57b3c8c185e650c366850ee5d9c2f01e97076302";

// The real list's shape, newest last release kinds mixed in: SDK tags carry the full commit sha, and the
// Nightly's title names the commit it built as a seven-character token.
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

test("the newest SDK whose commit a Nightly announces wins, whatever order the list came in", () => {
  const target = pickTarget(releases);
  assert.equal(target.sha, SHA);
  assert.equal(target.short, "520fc48");
  assert.equal(target.nightlyDate, "2026-11-19");
  assert.equal(target.nightlyTag, "nightly");
});

test("an SDK whose Nightly is not out yet waits; without any pair there is no target", () => {
  const [{ created_at }] = releases;
  const sdkFirst = [{ tag_name: `sdk-${SHA}`, name: "Mod SDK 520fc4882d", created_at }];
  assert.equal(pickTarget(sdkFirst), null);
  // The Nightly names a different commit: `520fc48f` contains the seven characters but is longer, so no pair.
  assert.equal(
    pickTarget([...sdkFirst, { tag_name: "nightly", name: "Nightly 2026-11-19 · 520fc48f", created_at: "2026-11-19T10:00:00Z" }]),
    null,
  );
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
