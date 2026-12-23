import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, mock, test } from "node:test";
import { badgeIds, findLauncher, findReleases, getReleaseNotes, listedReleases, newestStable, type GitHubRelease } from "./github-releases.ts";
import { loadReleaseIndex, type IndexSource } from "./release-index-load.ts";
import { parseReleaseIndex, TRUSTED_KEYS, verifyReleaseIndex } from "./release-index.ts";

// A real index of 2026-12-23, signed here with a key made for this run.
const SAMPLE = new Uint8Array(readFileSync(new URL("fixtures/release-index-sample.json", import.meta.url)));
const text = new TextDecoder().decode(SAMPLE);
const other = Buffer.alloc(64, 7).toString("base64");
const { key: SAMPLE_KEY, sign: signSample } = await signer();
const SAMPLE_SIG = `${await signSample(text)}\n`;
// The same 64 bytes written with stray bits in the last character: not canonical base64.
const strayBits = SAMPLE_SIG.replace(/(.)==/, (_, last: string) => `${String.fromCharCode(last.charCodeAt(0) + 1)}==`);

type Draft = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const edited = (change: (index: Draft) => void) => {
  const index: Draft = JSON.parse(text);
  change(index);
  return JSON.stringify(index);
};

let warnings: string[] = [];
beforeEach(() => {
  warnings = [];
  mock.method(console, "warn", (...args: unknown[]) => void warnings.push(args.join(" ")));
  mock.method(console, "error", (...args: unknown[]) => void warnings.push(args.join(" ")));
});
afterEach(() => mock.restoreAll());

async function signer() {
  const pair = (await crypto.subtle.generateKey("Ed25519", true, ["sign", "verify"])) as CryptoKeyPair;
  const key = Buffer.from(await crypto.subtle.exportKey("raw", pair.publicKey)).toString("base64");
  const sign = async (json: string) => Buffer.from(await crypto.subtle.sign("Ed25519", pair.privateKey, Buffer.from(`sunrise release-index v1\n${json}`))).toString("base64");
  return { key, sign };
}

type Answer = Uint8Array | string | number;
// Serves each path's answers in order (the last one again and again); a number is a status.
function source(json: Answer[], sig: Answer[], extra: Partial<IndexSource> = {}) {
  const asked: string[] = [];
  const waits: number[] = [];
  const next = (answers: Answer[]) => (answers.length > 1 ? answers.shift()! : answers[0]);
  const it: IndexSource = {
    base: "/base",
    fetch: async (url, init) => {
      asked.push(`${url} ${init.cache}`);
      const answer = next(url.endsWith(".sig") ? sig : json);
      return typeof answer === "number" ? new Response("", { status: answer }) : new Response(answer as BodyInit);
    },
    delay: async (ms) => void waits.push(ms),
    serials: null,
    keys: [SAMPLE_KEY],
    ...extra,
  };
  return { it, asked, waits };
}

test("the trusted keys are public/release-keys.txt's", () => {
  const lines = readFileSync(new URL("../public/release-keys.txt", import.meta.url), "utf8").split("\n");
  assert.deepEqual(TRUSTED_KEYS, lines.filter((line) => line && !line.startsWith("#")));
});

test("one good line under one trusted key signs the exact bytes, and nothing else does", async () => {
  assert.equal(await verifyReleaseIndex(SAMPLE, SAMPLE_SIG, [SAMPLE_KEY]), true);
  assert.equal(await verifyReleaseIndex(SAMPLE, `not base64!\n${other}\n${SAMPLE_SIG}`, [...TRUSTED_KEYS, SAMPLE_KEY]), true);
  assert.equal(await verifyReleaseIndex(SAMPLE, SAMPLE_SIG), false);
  assert.equal(await verifyReleaseIndex(SAMPLE.slice(0, -1), SAMPLE_SIG, [SAMPLE_KEY]), false);
  for (const sig of ["", other, SAMPLE_SIG.replace("==", ""), ` ${SAMPLE_SIG}`, strayBits]) {
    assert.equal(await verifyReleaseIndex(SAMPLE, sig, [SAMPLE_KEY]), false, JSON.stringify(sig));
  }
});

test("a browser without Ed25519 says so instead of calling the index badly signed", async () => {
  mock.method(crypto.subtle, "importKey", async () => {
    throw new DOMException("Unrecognized name", "NotSupportedError");
  });
  const { it, waits } = source([SAMPLE], [SAMPLE_SIG]);
  assert.equal(await loadReleaseIndex(it), null);
  assert.deepEqual(waits, []);
  assert.match(warnings.join("\n"), /Unrecognized name/);
});

test("the sample parses, without the fields the site does not know", () => {
  const index = parseReleaseIndex(edited((i) => (i.lines[0].later = i.sdks[0].later = 1)));
  assert.equal(index.serial, 1798026322);
  assert.equal(index.lines[0].nightly.builds[0].build, "nightly-2026-11-20-9425651");
  assert.equal(index.sdks[0].package_format, 6);
  assert.equal(index.launcher.releases[0].mirror?.tag, "v1.5.0");
  assert.ok(!("later" in index.lines[0]) && !("later" in index.sdks[0]));
});

test("another document, repository or schema and a malformed field are each refused by name", () => {
  const cases: [(index: Draft) => void, RegExp][] = [
    [(i) => (i.kind = "x"), /not a release index/],
    [(i) => (i.repository = "a/b"), /is for "a\/b"/],
    [(i) => (i.schema = 2), /schema 2 and this site reads 1/],
    [(i) => (i.serial = 1.5), /document\.serial/],
    [(i) => (i.lines[0].game = "26"), /lines\[0\]\.game/],
    [(i) => (i.lines[0].nightly.latest = "nightly-2026-11-19"), /nightly\.latest/],
    [(i) => (i.lines[0].dev.builds[0].published = "2026-13-45T99:00:00Z"), /dev\.builds\[0\]\.published/],
    [(i) => (i.sdks[0].commit = "814d486"), /sdks\[0\]\.commit/],
    [(i) => (i.launcher.releases[0].assets["sunrise-launcher-setup.exe"] = "big"), /assets\["sunrise-launcher-setup\.exe"\]/],
    [(i) => (i.launcher.releases[0].mirror.repository = "evil.example/a/b"), /mirror\.repository/],
    [(i) => delete i.withheld, /document\.withheld/],
  ];
  for (const [change, reason] of cases) assert.throws(() => parseReleaseIndex(edited(change)), reason);
  assert.throws(() => parseReleaseIndex("[]"), /not an object/);
});

test("a signed index is read once, both files from the same place", async () => {
  const { it, asked, waits } = source([SAMPLE], [SAMPLE_SIG]);
  assert.equal((await loadReleaseIndex(it))?.serial, 1798026322);
  assert.deepEqual(asked, ["/base/release-index.json default", "/base/release-index.json.sig default"]);
  assert.deepEqual([waits, warnings], [[], []]);
});

test("a file absent or unmatched during a swap is asked for once more, past the cache", async () => {
  for (const [json, sig] of [[[404, SAMPLE], [SAMPLE_SIG]], [[SAMPLE], [404, SAMPLE_SIG]], [[SAMPLE], [other, SAMPLE_SIG]]] as Answer[][][]) {
    const { it, asked, waits } = source(json, sig);
    assert.equal((await loadReleaseIndex(it))?.serial, 1798026322);
    assert.deepEqual(waits, [2000]);
    assert.equal(asked.at(-1), "/base/release-index.json.sig no-cache");
    assert.deepEqual(warnings, []);
  }
});

test("a second 404 or bad signature gives up with a warning", async () => {
  for (const [json, sig, reason] of [[[404], [404], /404/], [[SAMPLE], [other], /no trusted key/]] as [Answer[], Answer[], RegExp][]) {
    warnings = [];
    const { it, waits } = source(json, sig);
    assert.equal(await loadReleaseIndex(it), null);
    assert.deepEqual(waits, [2000]);
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], reason);
  }
});

test("an oversized file, a server error and a wrong schema are refused without a second try", async () => {
  const { key, sign } = await signer();
  const next = edited((i) => (i.schema = 2));
  for (const [json, sig, reason] of [
    [new Uint8Array(262_145), SAMPLE_SIG, /release-index\.json is over 262144 bytes/],
    [SAMPLE, "a".repeat(4097), /\.sig is over 4096 bytes/],
    [500, SAMPLE_SIG, /500/],
    [next, await sign(next), /schema 2/],
  ] as [Answer, Answer, RegExp][]) {
    warnings = [];
    const { it, waits } = source([json], [sig], { keys: [SAMPLE_KEY, key] });
    assert.equal(await loadReleaseIndex(it), null);
    assert.deepEqual(waits, []);
    assert.match(warnings.join("\n"), reason);
  }
});

test("a browser refuses an index older than the last one it accepted", async () => {
  const { key, sign } = await signer();
  const kept = new Map<string, string>();
  const serials = () => ({ getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
  const load = async (serial: number) => {
    const json = edited((i) => (i.serial = serial));
    return loadReleaseIndex(source([json], [await sign(json)], { keys: [key], serials }).it);
  };
  assert.equal((await load(20))?.serial, 20);
  assert.equal((await load(20))?.serial, 20);
  assert.equal(await load(19), null);
  assert.match(warnings.join("\n"), /serial 19 is older than 20/);
  assert.equal((await load(21))?.serial, 21);
  assert.deepEqual([...kept.values()], ["21"]);
});

test("a browser without storage still reads the index, with a warning", async () => {
  const serials = () => {
    throw new DOMException("denied", "SecurityError");
  };
  assert.equal((await loadReleaseIndex(source([SAMPLE], [SAMPLE_SIG], { serials }).it))?.serial, 1798026322);
  assert.equal(warnings.length, 2);
});

const published = (tag: string, day: number, extra: Partial<GitHubRelease> = {}): GitHubRelease => ({
  id: day,
  tag_name: tag,
  name: null,
  draft: false,
  prerelease: true,
  published_at: `2026-12-${String(day).padStart(2, "0")}T00:00:00Z`,
  html_url: `https://github.com/o/r/releases/tag/${tag}`,
  body: "notes",
  assets: [],
  ...extra,
});

test("the page lists every release of the index, newest published first, with its files", async () => {
  const index = parseReleaseIndex(text);
  const releases = (await findReleases(index))!;
  assert.equal(releases.length, 6 + index.sdks.length + index.launcher.releases.length);
  assert.deepEqual(releases.map((r) => r.published), releases.map((r) => r.published).sort().reverse());
  assert.equal(new Set(releases.map((r) => r.id)).size, releases.length);
  assert.ok(releases.every((r) => r.notesHtml === null));
  const [launcher, dev, sdk] = releases;
  assert.deepEqual([launcher.id, launcher.title, launcher.url], [491037571, "Sunrise Launcher 1.5.0", "https://github.com/sunrise-org/sunrise/releases/tag/launcher%401.5.0"]);
  assert.equal(launcher.assets[0].url, `https://github.com/sunrise-org/sunrise/releases/download/launcher%401.5.0/${launcher.assets[0].name}`);
  assert.deepEqual([dev.kind, dev.title], ["dev", "Dev 2026-12-02 · 814d486"]);
  assert.deepEqual([sdk.kind, sdk.tag, sdk.title], ["tools", "sdk-814d486a73389a36d02a4e5b1e04e43edd13a439", "Mod SDK 814d486a73"]);
  assert.ok(sdk.assets.some((a) => a.name === "api-x86_64-unknown-linux-gnu-server.tar.xz" && a.size === undefined));
  assert.equal(badgeIds(releases).length, Math.min(40, releases.length));
});

test("the launcher comes from its mirror, or from the game's repository without one", async () => {
  const mirrored = await findLauncher(parseReleaseIndex(text));
  assert.ok(mirrored && mirrored !== "none");
  assert.equal(mirrored.url, "https://github.com/sunrise-org/sunrise-launcher/releases/tag/v1.5.0");
  assert.deepEqual(mirrored.files.windowsSetup, {
    name: "sunrise-launcher-setup.exe",
    size: 73383424,
    url: "https://github.com/sunrise-org/sunrise-launcher/releases/download/v1.5.0/sunrise-launcher-setup.exe",
  });
  const own = await findLauncher(parseReleaseIndex(edited((i) => (i.launcher.releases[0].mirror = null))));
  assert.ok(own && own !== "none");
  assert.equal(own.files.linuxAppImage?.url, "https://github.com/sunrise-org/sunrise/releases/download/launcher%401.5.0/sunrise-launcher-linux-x86_64.AppImage");
  assert.equal(await findLauncher(parseReleaseIndex(edited((i) => (i.launcher = { latest: null, older: 0, releases: [] })))), "none");
});

test("GitHub's list drops the index quietly and an unknown tag with a warning", () => {
  const releases = listedReleases([published("release-index", 1), published("nightly-26.4", 2), published("mystery", 3), published("26.4-0.1.0", 4, { body: "" }), published("nightly", 5, { draft: true })]);
  assert.deepEqual(releases.map((r) => [r.tag, r.notesHtml]), [["26.4-0.1.0", ""], ["nightly-26.4", null]]);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /mystery/);
});

test("without the index the list is GitHub's newest three pages, and says what it leaves out", async () => {
  const full = Array.from({ length: 100 }, () => published("nightly", 1));
  const pages: number[] = [];
  const read = (rows: GitHubRelease[][]) => async (page: number) => (pages.push(page), rows[page - 1]);
  assert.equal((await findReleases(null, read([full, [published("nightly", 2)]])))?.length, 101);
  assert.deepEqual(pages, [1, 2]);
  assert.equal(warnings.length, 1);
  assert.equal((await findReleases(null, read([full, full, full, full])))?.length, 300);
  assert.deepEqual(pages, [1, 2, 1, 2, 3]);
  assert.match(warnings.at(-1)!, /only the 300 newest/);
  assert.equal(await findReleases(null, async () => Promise.reject(new Error("offline"))), null);
  assert.match(warnings.at(-1)!, /offline/);
});

test("without the index the launcher scan stops at the first page that has one", async () => {
  const full = Array.from({ length: 100 }, () => published("nightly", 1));
  const launcher = published("launcher@1.2.3", 2, { assets: [{ name: "sunrise-launcher-setup.exe", size: 1, browser_download_url: "https://example.com/x" }] });
  const pages: number[] = [];
  const read = (at: number) => async (page: number) => (pages.push(page), page === at ? [...full.slice(1), launcher] : full);
  const found = await findLauncher(null, read(4));
  assert.ok(found && found !== "none");
  assert.equal(found.version, "1.2.3");
  assert.deepEqual(pages, [1, 2, 3, 4]);
  assert.equal(await findLauncher(null, read(11)), null);
  assert.equal(pages.length, 14);
  assert.match(warnings.at(-1)!, /1000 newest releases have no launcher/);
  assert.equal(await findLauncher(null, async () => [published("nightly", 1)]), "none");
});

test("the newest stable is the highest Minecraft version's, not the last one published", () => {
  const order = ["26.3-0.10.0", "26.4-0.2.0", "26.4.1-0.1.0", "26.4-0.10.0"];
  assert.equal(newestStable(listedReleases(order.map((tag, i) => published(tag, 20 - i))))?.tag, "26.4.1-0.1.0");
  assert.equal(newestStable(listedReleases([published("26.3-0.9.0", 9), published("26.3-0.10.0", 1), published("nightly", 10)]))?.tag, "26.3-0.10.0");
  assert.equal(newestStable([]), undefined);
});

test("notes come from the release itself, else from the newest releases, else null", async () => {
  const asked: string[] = [];
  let up = false;
  mock.method(globalThis, "fetch", async (url: string) => {
    asked.push(String(url).split("/releases")[1]);
    if (up && url.endsWith("/tags/dev-2026-12-02-814d486")) return Response.json(published("dev-2026-12-02-814d486", 1, { body_html: "<p>three</p>" }));
    if (url.endsWith("/tags/launcher%401.5.0")) return Response.json(published("launcher@1.5.0", 1, { body_html: "<p>one</p>" }));
    if (url.endsWith("?per_page=50")) return Response.json([published("nightly", 1, { body_html: "<p>two</p>" })]);
    return new Response("", { status: 404 });
  });
  assert.equal(await getReleaseNotes("launcher@1.5.0"), "<p>one</p>");
  assert.deepEqual(warnings, []);
  assert.equal(await getReleaseNotes("nightly"), "<p>two</p>");
  assert.equal(warnings.length, 1);
  assert.equal(await getReleaseNotes("dev-2026-12-02-814d486"), null);
  assert.equal(warnings.length, 3);
  // A failure is not kept: opening the release again asks again, and gets notes that are there by then.
  up = true;
  assert.equal(await getReleaseNotes("dev-2026-12-02-814d486"), "<p>three</p>");
  assert.equal(await getReleaseNotes("dev-2026-12-02-814d486"), "<p>three</p>");
  assert.deepEqual(asked, ["/tags/launcher%401.5.0", "/tags/nightly", "?per_page=50", "/tags/dev-2026-12-02-814d486", "/tags/dev-2026-12-02-814d486"]);
});
