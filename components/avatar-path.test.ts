import assert from "node:assert/strict";
import { test } from "node:test";
import { githubAvatarKey } from "./avatar-path.ts";

test("GitHub team handles and contributor ids map to local avatar keys", () => {
  assert.equal(githubAvatarKey("https://avatars.githubusercontent.com/u/123?v=4"), "id-123");
  assert.equal(githubAvatarKey("https://avatars.githubusercontent.com/Xmilon?size=128"), "login-xmilon");
  for (const source of ["http://avatars.githubusercontent.com/u/123", "https://evil.test/u/123", "https://avatars.githubusercontent.com/u/../other/path", "not a url"]) assert.equal(githubAvatarKey(source), null);
});
