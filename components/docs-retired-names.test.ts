import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

// The hand-written docs pages (content/docs/*.md; the synced modding book under modding/ is checked where it is
// written, in sunrise-org/sunrise) must not name what Sunrise no longer ships. Each entry says what replaced it.
const RETIRED: [RegExp, string][] = [
  [/\bhorizon-(server|prepare|client|launcher)\b/, "the program is sunrise-$1"],
  [/\bhorizon-ctl\b/, "there is no horizon-ctl"],
  [/\bhorizon-[a-z]+\.txt\b/, "settings files are sunrise-*.txt"],
  [/\bHORIZON_[A-Z_]+/, "environment variables are SUNRISE_*"],
  [/(share|Application Support|APPDATA%)[/\\]horizon\b/, "the game folder is <data dir>/sunrise/game"],
  [/\bmod\.wasm\b|--wasm\b|\[wasm\]|\bwasm32\b/, "Sunrise has no WebAssembly mods"],
  [/\[\[inject\]\]/, "Sunrise has no injection points"],
];

const DIR = new URL("../content/docs/", import.meta.url);

test("hand-written docs name only what Sunrise ships", () => {
  const found: string[] = [];
  for (const name of readdirSync(DIR).filter((n) => n.endsWith(".md"))) {
    readFileSync(new URL(name, DIR), "utf8")
      .split("\n")
      .forEach((line, i) => {
        for (const [pattern, now] of RETIRED) {
          const hit = pattern.exec(line);
          if (hit) found.push(`${name}:${i + 1}: "${hit[0]}": ${hit[0].replace(pattern, now)}`);
        }
      });
  }
  assert.deepEqual(found, []);
});
