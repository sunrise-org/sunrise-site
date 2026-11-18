import assert from "node:assert/strict";
import { test } from "node:test";
import { calendarDate, revocationOf, withoutRevoked, type ModProject } from "./mods-logic.ts";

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
