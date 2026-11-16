import assert from "node:assert/strict";
import { test } from "node:test";
import { githubAvatarKey, localAvatar } from "./avatar-path.ts";

test("GitHub contributor ids and team handles map to local avatars", () => {
  assert.equal(localAvatar("https://avatars.githubusercontent.com/u/123?v=4"), "/avatars/id-123.webp");
  assert.equal(localAvatar("https://avatars.githubusercontent.com/Xmilon?size=128"), "/avatars/login-xmilon.webp");
  for (const source of ["http://avatars.githubusercontent.com/u/123", "https://evil.test/u/123", "https://avatars.githubusercontent.com/u/../other/path", "not a url"]) assert.equal(githubAvatarKey(source), null);
});
