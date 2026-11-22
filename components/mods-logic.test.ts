import assert from "node:assert/strict";
import { test } from "node:test";
import { calendarDate, collectionsByMember, ratingsOpen, readCollections, revocationOf, sortsFor, withoutRevoked, type ModProject } from "./mods-logic.ts";

const version = (v: string, sha256: string) => ({ version: v, game: "26.3", file: { name: `x-${v}.smod`, url: "", size: 1, sha256 } });
const project = (id: string, ...versions: ReturnType<typeof version>[]): ModProject => ({ id, kind: "mod", name: id, license: "MIT", versions });

test("a taken-down file leaves its version out, and a project with nothing left goes", () => {
  const projects = [project("a", version("2.0.0", "AA"), version("1.0.0", "bb")), project("b", version("1.0.0", "cc")), project("c", version("1.0.0", "dd"))];
  const kept = withoutRevoked(projects, [{ id: "a", sha256: "aa" }, { id: "b" }, { id: "x", sha256: "dd" }]);
  assert.deepEqual(
    kept.map((p) => [p.id, p.versions.map((v) => v.version)]),
    [
      ["a", ["1.0.0"]],
      ["c", ["1.0.0"]],
    ],
  );
  assert.equal(revocationOf([{ id: "c", sha256: "DD", reason: "malware" }], "c", "dd")?.reason, "malware");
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
  assert.deepEqual(names(null), ["updated", "downloads", "name"]);
  assert.deepEqual(names({}), ["updated", "downloads", "name"]);
  assert.deepEqual(names({ a: { average: 0, count: 0 } }), ["updated", "downloads", "name"]);
  assert.equal(ratingsOpen({ a: { average: 4.5, count: 2 } }), true);
  assert.deepEqual(names({ a: { average: 4.5, count: 2 } }), ["updated", "downloads", "rating", "name"]);
});

test("collections keep their listed members, and one with none is left out", () => {
  const raw = [
    { id: "pack", name: "Pack", summary: "S", icon: "https://x.test/i.png", members: [{ id: "a" }, { id: "gone" }, { id: "a" }, { id: "b" }, 7] },
    { id: "empty", name: "Empty", members: [{ id: "gone" }] },
    { id: "Bad id", name: "Bad", members: [{ id: "a" }] },
    { id: "noname", members: [{ id: "a" }] },
    null,
  ];
  assert.deepEqual(readCollections(raw, [{ id: "a" }, { id: "b" }]), [
    { id: "pack", name: "Pack", summary: "S", description: "", icon: "https://x.test/i.png", members: ["a", "b"] },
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
