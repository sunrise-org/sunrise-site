import assert from "node:assert/strict";
import { test } from "node:test";
import type { ReleaseIndex } from "./release-index.ts";
import { nightlyReleases, sdkFromJson, sdkLinesFromIndex, sdkLinesFromReleases, sdkReleases, type SdkLine } from "./sdk-builds.ts";

const sha = (c: string) => c.repeat(40);
const sdk = (c: string, game: string, published: string) => ({ commit: sha(c), game, date: published.slice(0, 10), published });
const line = (game: string, nightlies: string[] = []) => ({ game, nightly: { builds: nightlies.map((c) => ({ commit: sha(c) })) } });
// Only the fields the grouping reads.
const index = (lines: ReturnType<typeof line>[], sdks: ReturnType<typeof sdk>[]) => ({ lines, sdks }) as unknown as ReleaseIndex;
const release = (tag_name: string, published_at: string | null, { draft = false, target_commitish = "main" } = {}) => ({ tag_name, draft, published_at, target_commitish });
const shape = (lines: SdkLine[]) => lines.map((l) => [l.game, l.builds.map((b) => `${b.short[0]}${b.nightly ? "*" : ""}`).join(" ")]);

test("SDKs are grouped by their own version, versions newest first by number, and versions without an SDK are left out", () => {
  const lines = sdkLinesFromIndex(
    index(
      [line("26.10"), line("26.5"), line("26.4.1"), line("26.4"), line("26.3")],
      [
        sdk("a", "26.3", "2026-12-23T00:00:00Z"),
        sdk("b", "26.4", "2026-12-20T00:00:00Z"),
        sdk("c", "26.10", "2026-12-19T00:00:00Z"),
        sdk("d", "26.4.1", "2026-12-18T00:00:00Z"),
        sdk("e", "26.4", "2026-12-21T00:00:00Z"),
      ],
    ),
  );
  assert.deepEqual(shape(lines), [["26.10", "c"], ["26.4.1", "d"], ["26.4", "e b"], ["26.3", "a"]]);
  assert.deepEqual(lines[2].builds[0], { commit: sha("e"), short: "eeeeeee", date: "2026-12-21", game: "26.4", nightly: false });
  assert.deepEqual(sdkLinesFromIndex(index([line("26.4", ["a"])], [])), []);
});

test("each version's newest Nightly that has an SDK comes first, and only that one is marked", () => {
  const sdks = [
    sdk("a", "26.4", "2026-12-20T00:00:00Z"),
    sdk("b", "26.4", "2026-12-22T00:00:00Z"),
    sdk("c", "26.4", "2026-12-19T00:00:00Z"),
    sdk("d", "26.3", "2026-12-18T00:00:00Z"),
  ];
  assert.deepEqual(shape(sdkLinesFromIndex(index([line("26.4", ["f", "a", "c"]), line("26.3", ["f"])], sdks))), [["26.4", "a* b c"], ["26.3", "d"]]);
});

test("a version lists at most 25 builds, its Nightly among them however old", () => {
  const sdks = Array.from({ length: 30 }, (_, i) => ({ ...sdk("a", "26.4", `2026-11-${String(i + 1).padStart(2, "0")}T00:00:00Z`), commit: String(i).padStart(40, "0") }));
  const lines = { lines: [{ game: "26.4", nightly: { builds: [{ commit: sdks[0].commit }] } }], sdks } as unknown as ReleaseIndex;
  const [{ builds }] = sdkLinesFromIndex(lines);
  assert.equal(builds.length, 25);
  assert.deepEqual([builds[0].commit, builds[0].nightly, builds[1].commit], [sdks[0].commit, true, sdks[29].commit]);
});

test("without the index, releases give the published SDKs newest first and the Nightlies of every tag form", () => {
  const releases = [
    release(`sdk-${sha("a")}`, "2026-11-20T02:00:00Z"),
    release(`sdk-${sha("b")}`, "2026-11-26T02:00:00Z"),
    release(`sdk-${sha("c")}`, "2026-11-27T02:00:00Z", { draft: true }),
    release("launcher@1.3.10", "2026-11-28T01:00:00Z"),
    release("sdk-short", "2026-11-28T01:00:00Z"),
    ...["nightly", "nightly-26.4", "nightly-26.4.1", "nightly-2026-11-19", "nightly-26.4-2026-12-20", "nightly-26.4.1-2026-12-20"].map((tag) => release(tag, "2026-12-20T00:00:00Z")),
    release("nightly-next", "2026-12-20T00:00:00Z"),
    release("nightly-26.5", null),
  ];
  assert.deepEqual(sdkReleases(releases).map((r) => r.commit), [sha("b"), sha("a")]);
  assert.deepEqual(nightlyReleases(releases).map((r) => r.tag_name), ["nightly", "nightly-26.4", "nightly-26.4.1", "nightly-2026-11-19", "nightly-26.4-2026-12-20", "nightly-26.4.1-2026-12-20"]);
});

test("without the index, each version still marks its own newest Nightly", () => {
  const sdks = [sdk("a", "26.4", "2026-12-20T00:00:00Z"), sdk("b", "26.4", "2026-12-22T00:00:00Z"), sdk("c", "26.3", "2026-12-01T00:00:00Z"), sdk("d", "26.3", "2026-11-01T00:00:00Z")];
  assert.deepEqual(shape(sdkLinesFromReleases(sdks, [sha("d"), sha("a"), sha("c"), sha("f")])), [["26.4", "a* b"], ["26.3", "c* d"]]);
});

test("an sdk.json that names another commit, no version or no date is refused", () => {
  const wanted = { commit: sha("a"), published: "2026-12-20T00:00:00Z" };
  const build = { commit: sha("a"), game: "26.4.1", date: "2026-12-19" };
  assert.deepEqual(sdkFromJson({ build }, wanted), { ...build, published: wanted.published });
  assert.throws(() => sdkFromJson({ build: { ...build, commit: sha("b") } }, wanted), /names commit b/);
  assert.throws(() => sdkFromJson({ build: { ...build, game: undefined } }, wanted), /Minecraft version undefined/);
  assert.throws(() => sdkFromJson({ build: { ...build, game: "26.4-pre1" } }, wanted), /Minecraft version 26\.4-pre1/);
  assert.throws(() => sdkFromJson({ build: { ...build, date: "" } }, wanted), /names date/);
  assert.throws(() => sdkFromJson(null, wanted), /names commit undefined/);
});
