import assert from "node:assert/strict";
import { test } from "node:test";
import { parsePost } from "./news.ts";

test("a news post reads its front matter and keeps colons in values", () => {
  const post = parsePost("hello", "---\ntitle: Hello\ndate: 2026-11-16\nsummary: Minecraft: Java Edition, in Rust.\n---\n\nBody text.\n");
  assert.deepEqual(post, { slug: "hello", title: "Hello", date: "2026-11-16", summary: "Minecraft: Java Edition, in Rust.", body: "Body text." });
});

test("a post without a date or with a bad one stops the build", () => {
  assert.throws(() => parsePost("x", "---\ntitle: X\nsummary: Y\n---\nZ"), /needs a date/);
  assert.throws(() => parsePost("x", "---\ntitle: X\ndate: 16/11/2026\nsummary: Y\n---\nZ"), /YYYY-MM-DD/);
});
