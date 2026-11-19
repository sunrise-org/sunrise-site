import assert from "node:assert/strict";
import { test } from "node:test";
import { book } from "../components/modding-docs.ts";
import { compare } from "./docs-sync-check.mjs";

const source = { repo: "sunrise-org/sunrise", commit: "0".repeat(40), path: "docs/modding/src" };
const old = book(
  {
    "introduction.md": "# Intro\n\nSee [moving](how-to/moving.md#the-part) and [generated](reference/tables.md).\n",
    "how-to/moving.md": "# Moving\n\n## The part\n\nText.\n",
  },
  source,
);

test("a page that leaves the book without a redirect fails, with the line to add", () => {
  const now = book({ "introduction.md": "# Intro\n\nSee [generated](reference/tables.md).\n", "how-to/moved.md": "# Moved\n" }, source);
  const { failures } = compare(old, now, {});
  assert.match(failures.join("\n"), /"\/docs\/modding\/how-to\/moving": "\/docs\/modding",/);
  assert.deepEqual(compare(old, now, { "/docs/modding/how-to/moving": "/docs/modding/how-to/moved" }).failures, []);
});

test("a new link to a missing page or anchor fails; one the old book had already is only carried", () => {
  const now = book(
    {
      "introduction.md": "# Intro\n\nSee [moving](how-to/moving.md#a-part-that-went) and [generated](reference/tables.md) and [gone](start/gone.md).\n",
      "how-to/moving.md": "# Moving\n\n## The part\n",
    },
    source,
  );
  const { failures, carried } = compare(old, now, {});
  const text = failures.join("\n");
  assert.match(text, /how-to\/moving\.md#a-part-that-went names an anchor/);
  assert.match(text, /start\/gone\.md names a page the copy doesn't have/);
  assert.doesNotMatch(text, /reference\/tables\.md/);
  assert.deepEqual(carried, ["introduction.md: reference/tables.md names a page the copy doesn't have"]);
});

test("an unchanged book passes", () => {
  assert.deepEqual(compare(old, old, {}).failures, []);
});
