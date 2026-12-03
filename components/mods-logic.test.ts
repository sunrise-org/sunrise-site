import assert from "node:assert/strict";
import { test } from "node:test";
import { calendarDate, collectionsByMember, matches, portsName, portsOf, ratingsOpen, readCollections, revocationOf, sorted, sortsFor, summarize, withDependencyPages, withoutRevoked, withPortGroups, type ModDependency, type ModProject } from "./mods-logic.ts";

const version = (v: string, sha256: string) => ({
  version: v,
  sunrise: "nightly-2026-11-20-9425651",
  fits: [],
  dependencies: [] as ModDependency[],
  file: { name: `x-${v}.smod`, url: "", size: 1, sha256, attestation: "" },
});
const project = (id: string, ...versions: ReturnType<typeof version>[]): ModProject => ({ id, slug: `${id}-page`, mod: id, kind: "mod", name: id, license: "MIT", repository: "a/b", versions });

test("a taken-down file leaves its version out, and a project with nothing left goes", () => {
  const projects = [project("a", version("2.0.0", "AA"), version("1.0.0", "bb")), project("b", version("1.0.0", "cc")), project("c", version("1.0.0", "dd"))];
  const kept = withoutRevoked(projects, [{ project: "a", sha256: "aa" }, { project: "b", sha256: null }, { project: "x", sha256: "dd" }]);
  assert.deepEqual(
    kept.map((p) => [p.id, p.versions.map((v) => v.version)]),
    [
      ["a", ["1.0.0"]],
      ["c", ["1.0.0"]],
    ],
  );
  assert.equal(revocationOf([{ project: "c", sha256: "DD", reason: "malware" }], "c", "dd")?.reason, "malware");
});

test("a dependency links to its project's page only when that project is listed", () => {
  const needs = { ...version("1.0.0", "aa"), dependencies: [
    { mod: "lib", version: "^1", project: "b", required: true },
    { mod: "gone", version: "^1", project: "x", required: true },
    { mod: "outside", version: "*", required: false },
  ] };
  const [a, b] = withDependencyPages([project("a", needs), project("b", version("1.0.0", "bb"))]);
  assert.deepEqual(a.versions[0].dependencies.map((d) => [d.mod, d.page]), [["lib", "b-page"], ["gone", undefined], ["outside", undefined]]);
  assert.deepEqual(b.versions[0].dependencies, []);
});

test("only a real calendar day counts as a date", () => {
  assert.equal(calendarDate("2026-02-28"), "2026-02-28");
  assert.equal(calendarDate("2026-13-01"), "");
  assert.equal(calendarDate("2026-02-30"), "");
  assert.equal(calendarDate("26-1-1"), "");
  assert.equal(calendarDate(undefined), "");
  assert.equal(calendarDate("0042-01-31"), "0042-01-31");
});

test("Best rated is offered only once some project has a rating", () => {
  const names = (r: Parameters<typeof sortsFor>[0]) => sortsFor(r).map(([v]) => v);
  assert.deepEqual(names(null), ["updated", "name"]);
  assert.deepEqual(names({}), ["updated", "name"]);
  assert.deepEqual(names({ a: { average: 0, count: 0 } }), ["updated", "name"]);
  assert.equal(ratingsOpen({ a: { average: 4.5, count: 2 } }), true);
  assert.deepEqual(names({ a: { average: 4.5, count: 2 } }), ["updated", "rating", "name"]);
});

test("collections keep their listed members, and one with none is left out", () => {
  const raw = [
    {
      id: "Pack0001",
      name: "Pack",
      summary: "S",
      icon: `pages/Pack0001/${"ab".repeat(32)}.png`,
      members: [{ project: "a" }, { project: "gone" }, { project: "a" }, { project: "b", default: true }, 7],
    },
    { id: "Empty001", name: "Empty", members: [{ project: "gone" }] },
    { id: "Badicon1", name: "Bad icon", icon: "pages/../x.png", members: [{ project: "b" }] },
    { id: "bad id", name: "Bad", members: [{ project: "a" }] },
    { id: "Noname01", members: [{ project: "a" }] },
    null,
  ];
  assert.deepEqual(readCollections(raw, [{ id: "a" }, { id: "b" }]), [
    { id: "Pack0001", name: "Pack", summary: "S", description: "", icon: `https://sunrise-org.github.io/sunrise-mods/v2/pages/Pack0001/${"ab".repeat(32)}.png`, members: ["a", "b"] },
    { id: "Badicon1", name: "Bad icon", summary: "", description: "", icon: "", members: ["b"] },
  ]);
  assert.deepEqual(readCollections(undefined, [{ id: "a" }]), []);
});

test("each mod maps to every collection it is in, in the index's order", () => {
  const c = (id: string, members: string[]) => ({ id, name: id, summary: "", description: "", icon: "", members });
  const byMember = collectionsByMember([c("one", ["a", "b"]), c("two", ["b"])]);
  assert.deepEqual(
    [...byMember].map(([id, cs]) => [id, cs.map((x) => x.id)]),
    [
      ["a", ["one"]],
      ["b", ["one", "two"]],
    ],
  );
  assert.equal(byMember.has("z"), false);
});

test("projects that share a mod id fold into one card of ports, by publisher, as the launcher groups them", () => {
  const port = (id: string, mod: string, name: string, repository: string, published: string, kind = "native-mod"): ModProject => ({
    ...project(id),
    versions: [{ ...version("1.0.0", id), published }],
    mod,
    name,
    repository,
    kind,
    categories: [id === "ours" ? "utility" : "technology"],
  });
  // Out of publisher order, and the newest date is not the first port's.
  const listed = [
    port("theirs", "jade", "Jade", "Joeypc6/jade-sunrise", "2026-11-24"),
    port("alone", "minimap", "Minimap", "sunrise-org/sunrise-minimap", "2026-11-20"),
    port("third", "jade", "Jade Three", "zed/jade", "2026-11-21", "mod"),
    port("ours", "jade", "Jade (arismoko)", "arismoko/Jade", "2026-11-23"),
    // A shader pack that happens to carry the same id is no port of the mod.
    port("pack", "jade", "Jade shaders", "someone/jade-shaders", "2026-11-22", "shader"),
    // Projects with no mod id are never each other's ports.
    port("blank1", "", "Blank one", "a/one", "2026-11-19"),
    port("blank2", "", "Blank two", "a/two", "2026-11-19"),
  ];
  const [theirs, alone, , , pack, blank] = listed;
  assert.deepEqual(portsOf(listed, theirs).map((p) => p.id), ["ours", "theirs", "third"]);
  assert.deepEqual(portsOf(listed, alone), []);
  assert.deepEqual(portsOf(listed, pack), []);
  assert.deepEqual(portsOf(listed, blank), []);
  assert.equal(portsName(portsOf(listed, theirs)), "Jade");
  assert.equal(portsName([]), "");

  const cards = withPortGroups(listed.map(summarize));
  assert.deepEqual(cards.map((c) => [c.id, c.name, c.ports?.map((p) => p.repository)]), [
    ["ours", "Jade", ["arismoko/Jade", "Joeypc6/jade-sunrise", "zed/jade"]],
    ["alone", "Minimap", undefined],
    ["pack", "Jade shaders", undefined],
    ["blank1", "Blank one", undefined],
    ["blank2", "Blank two", undefined],
  ]);
  const [jade] = cards;
  assert.equal(jade.updated, "2026-11-24");
  assert.deepEqual(jade.categories, ["utility", "technology"]);
  // The card matches when any of its ports does: by category, by either mod kind, and by a later port's publisher.
  assert.equal(matches(jade, "all", "", "technology"), true);
  assert.equal(matches(jade, "all", "", "food"), false);
  assert.equal(matches(jade, "mod", ""), true);
  assert.equal(matches(jade, "native-mod", ""), true);
  assert.equal(matches(jade, "shader", ""), false);
  assert.equal(matches(jade, "all", "zed"), true);
  assert.equal(matches(jade, "all", "nobody"), false);
  // Best rated places the card by its best-rated port, whichever port that is.
  const ratings = { third: { average: 5, count: 1 }, alone: { average: 4, count: 9 } };
  assert.deepEqual(sorted(cards, "rating", ratings).slice(0, 2).map((c) => c.id), ["ours", "alone"]);
});
