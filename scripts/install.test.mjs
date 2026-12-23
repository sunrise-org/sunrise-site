// public/install.sh and public/install.ps1 against a fake GitHub: the release /releases/latest redirects to, its
// SHA256SUMS signed (SHA256SUMS.sig, Ed25519 over "sunrise-launcher release v<version>\n" + SHA256SUMS) by a test key the
// scripts are told to trust, the file checked against SHA256SUMS, and a per-user install. A missing, wrongly signed or
// mismatched release installs nothing. shellcheck and pwsh run when they are installed (SHELLCHECK and PWSH name them
// otherwise); without them those tests are skipped. scripts/install-endpoints.mjs, the live check, runs against it too.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { checkEndpoints, readInstallers, readSums, versionOf } from "./install-endpoints.mjs";

const here = new URL("../public/", import.meta.url).pathname;
const SH = join(here, "install.sh");
const PS1 = join(here, "install.ps1");
const FILES = ["sunrise-launcher-linux-x86_64.AppImage", "sunrise-launcher-macos-arm64.dmg", "sunrise-launcher-setup.exe"];
// The fake AppImage is a script: --appimage-extract 'usr/share/icons/*' writes the icons the real one ships (some
// sizes and the SVG), plus a badly named folder and a symlink the installer must skip; with FAKE_NO_ICONS it fails.
const APPIMAGE = [
  "#!/bin/sh",
  '[ "$1" = --appimage-extract ] || exit 0',
  '[ -z "${FAKE_NO_ICONS:-}" ] || exit 1',
  "d=squashfs-root/usr/share/icons/hicolor",
  'for s in 24x24 48x48 256x256; do mkdir -p "$d/$s/apps"; printf "png %s\\n" "$s" >"$d/$s/apps/sunrise.png"; done',
  'mkdir -p "$d/scalable/apps" "$d/a..b/apps" "$d/32x32/apps"',
  'printf "<svg/>\\n" >"$d/scalable/apps/sunrise.svg"',
  'printf "x\\n" >"$d/a..b/apps/sunrise.png"',
  'ln -s /etc/hostname "$d/32x32/apps/sunrise.png"',
].join("\n");
const body = (version, name) => (name.endsWith(".AppImage") ? `${APPIMAGE}\n# fake ${name} ${version}\n` : `fake ${name} ${version}\n`);
const sha = (text) => createHash("sha256").update(text).digest("hex");

// The test release key the scripts trust (SUNRISE_RELEASE_KEYS), and another key nobody trusts.
const rawKey = (k) => k.export({ format: "der", type: "spki" }).subarray(-32).toString("base64");
const release = generateKeyPairSync("ed25519");
const stranger = generateKeyPairSync("ed25519");
const KEYS = rawKey(release.publicKey);

let server, base;
let wrongSums = false;
// "good", "stranger" (signed by another key), "otherTag" (signed for v1.9.0), "oldDomain" (as launcher@ releases were), "missing" or "garbage".
let sigMode = "good";
const sums = (version) => FILES.map((f) => `${wrongSums ? sha("tampered") : sha(body(version, f))}  ${f}`).join("\n") + "\n";
const signature = (text, key, domain) => sign(null, Buffer.concat([Buffer.from(`${domain}\n`), Buffer.from(text)]), key).toString("base64");
const REPO = "/sunrise-org/sunrise-launcher";
const GOOD_LATEST = `${REPO}/releases/tag/v1.10.0`;
// Where /releases/latest redirects to (null: no such repository), and every path asked for.
let latest = GOOD_LATEST;
const requests = [];
before(async () => {
  server = createServer((req, res) => {
    const { pathname } = new URL(req.url, "http://x");
    requests.push(pathname);
    if (pathname === `${REPO}/releases/latest` && latest) {
      res.writeHead(302, { location: latest });
      return res.end();
    }
    if (latest && pathname === new URL(latest, base).pathname) return res.end("<!doctype html>a release page\n");
    const m = /^\/sunrise-org\/sunrise-launcher\/releases\/download\/v(1\.9\.0|1\.10\.0)\/([^/]+)$/.exec(pathname);
    if (m) {
      const [, version, name] = m;
      if (name === "SHA256SUMS") return res.end(sums(version));
      if (name === "SHA256SUMS.sig" && sigMode !== "missing") {
        if (sigMode === "garbage") return res.end("not a signature\n");
        const domain = { otherTag: "sunrise-launcher release v1.9.0", oldDomain: `horizon release launcher@${version}` }[sigMode] ?? `sunrise-launcher release v${version}`;
        return res.end(`${signature(sums(version), (sigMode === "stranger" ? stranger : release).privateKey, domain)}\n`);
      }
      if (FILES.includes(name)) return res.end(body(version, name));
    }
    res.statusCode = 404;
    res.end("not found");
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
// A test that fails halfway leaves nothing set for the next one.
beforeEach(() => {
  wrongSums = false;
  sigMode = "good";
  latest = GOOD_LATEST;
});
after(() => {
  server.close();
  for (const h of homes) rmSync(h, { recursive: true, force: true });
});

// The scripts run in a child process, so the fake server must answer while it waits.
const run = (cmd, args, env) =>
  new Promise((resolve) => {
    const child = spawnSync(cmd, args, { env: { PATH: process.env.PATH, ...env }, encoding: "utf8", timeout: 30_000 });
    resolve(child);
  });
const runAsync = async (cmd, args, env) => {
  const { spawn } = await import("node:child_process");
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { env: { PATH: process.env.PATH, ...env } });
    let stdout = "", stderr = "";
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr += d));
    child.on("close", (status) => resolve({ status, stdout, stderr }));
  });
};
const homes = [];
const home = () => {
  homes.push(mkdtempSync(join(tmpdir(), "sunrise-install-")));
  return homes.at(-1);
};

test("install.sh installs the latest release's AppImage for this user, with a menu entry", async () => {
  wrongSums = false;
  sigMode = "good";
  const h = home();
  const r = await runAsync("sh", [SH], { HOME: h, SUNRISE_GITHUB: base, SUNRISE_RELEASE_KEYS: KEYS, SUNRISE_OS: "linux", SUNRISE_ARCH: "x86_64" });
  assert.equal(r.status, 0, r.stderr);
  const bin = join(h, ".local/bin/sunrise-launcher");
  assert.equal(readFileSync(bin, "utf8"), body("1.10.0", FILES[0]), "the release latest redirects to");
  assert.equal(statSync(bin).mode & 0o777, 0o755);
  const desktop = readFileSync(join(h, ".local/share/applications/sunrise-launcher.desktop"), "utf8");
  assert.match(desktop, new RegExp(`Exec="${bin}"`));
  assert.match(desktop, /^Name=Sunrise$/m);
  assert.match(desktop, /^Comment=Minecraft: Java Edition, rebuilt in Rust$/m, "no version that goes stale");
  assert.match(desktop, /^Icon=net\.playsunrise\.launcher$/m, "its own icon name, not a bare 'sunrise' another app may own");
  assert.match(desktop, /^StartupWMClass=net\.playsunrise\.launcher$/m, "the window groups under the entry");
  const icons = join(h, ".local/share/icons/hicolor");
  for (const size of ["24x24", "48x48", "256x256"]) assert.equal(readFileSync(join(icons, size, "apps/net.playsunrise.launcher.png"), "utf8"), `png ${size}\n`);
  assert.equal(readFileSync(join(icons, "scalable/apps/net.playsunrise.launcher.svg"), "utf8"), "<svg/>\n");
  assert.ok(!existsSync(join(icons, "a..b")), "a folder not named like a size is skipped");
  assert.ok(!existsSync(join(icons, "32x32/apps/net.playsunrise.launcher.png")), "a symlink in the AppImage is skipped");
  assert.match(r.stdout, /Checked: SHA256 [0-9a-f]{64}/);
  assert.match(r.stdout, new RegExp(`Installed Sunrise launcher 1\\.10\\.0 to ${bin}`), "it says where it went");
  assert.doesNotMatch(r.stdout, /no icon/);
});

test("install.sh run again replaces the old icons, and without icons it still installs and says so in one line", async () => {
  wrongSums = false;
  sigMode = "good";
  const h = home();
  const env = { HOME: h, SUNRISE_GITHUB: base, SUNRISE_RELEASE_KEYS: KEYS, SUNRISE_OS: "linux", SUNRISE_ARCH: "x86_64" };
  assert.equal((await runAsync("sh", [SH], env)).status, 0);
  const icons = join(h, ".local/share/icons/hicolor");
  // A size an older release had and this one doesn't.
  mkdirSync(join(icons, "16x16/apps"), { recursive: true });
  writeFileSync(join(icons, "16x16/apps/net.playsunrise.launcher.png"), "old\n");
  writeFileSync(join(icons, "16x16/apps/someone-else.png"), "theirs\n");
  assert.equal((await runAsync("sh", [SH], env)).status, 0);
  assert.ok(!existsSync(join(icons, "16x16/apps/net.playsunrise.launcher.png")), "the old size is gone");
  assert.ok(existsSync(join(icons, "16x16/apps/someone-else.png")), "other apps' icons stay");
  assert.ok(existsSync(join(icons, "48x48/apps/net.playsunrise.launcher.png")));
  const r = await runAsync("sh", [SH], { ...env, FAKE_NO_ICONS: "1" });
  assert.equal(r.status, 0, r.stderr);
  const desktop = readFileSync(join(h, ".local/share/applications/sunrise-launcher.desktop"), "utf8");
  assert.doesNotMatch(desktop, /^Icon=/m, "no icon line pointing at nothing");
  assert.match(desktop, /^StartupWMClass=net\.playsunrise\.launcher$/m);
  assert.ok(!existsSync(join(icons, "48x48/apps/net.playsunrise.launcher.png")), "the old icons went with the old install");
  assert.equal(r.stdout.split("\n").filter((l) => /no icon/.test(l)).length, 1, r.stdout);
});

test("install.sh refuses a file that doesn't match the release's SHA256SUMS and installs nothing", async () => {
  wrongSums = true;
  const h = home();
  const r = await runAsync("sh", [SH], { HOME: h, SUNRISE_GITHUB: base, SUNRISE_RELEASE_KEYS: KEYS, SUNRISE_OS: "linux", SUNRISE_ARCH: "x86_64" });
  wrongSums = false;
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /doesn't match the release's SHA256SUMS/);
  assert.equal(existsSync(join(h, ".local/bin/sunrise-launcher")), false);
});

test("install.sh on a Mac checks the disk image in a dry run, and refuses a system there is no build for", async () => {
  const dry = await runAsync("sh", [SH], { HOME: home(), SUNRISE_GITHUB: base, SUNRISE_RELEASE_KEYS: KEYS, SUNRISE_OS: "macos", SUNRISE_ARCH: "arm64", SUNRISE_DRY_RUN: "1" });
  assert.equal(dry.status, 0, dry.stderr);
  assert.match(dry.stdout, /Downloading Sunrise launcher 1\.10\.0 \(sunrise-launcher-macos-arm64\.dmg\)/);
  assert.match(dry.stdout, /Dry run: downloaded and checked, nothing installed\./);
  const arm = await runAsync("sh", [SH], { HOME: home(), SUNRISE_GITHUB: base, SUNRISE_RELEASE_KEYS: KEYS, SUNRISE_OS: "linux", SUNRISE_ARCH: "aarch64" });
  assert.notEqual(arm.status, 0);
  assert.match(arm.stderr, /x86_64 Linux only/);
  const intel = await runAsync("sh", [SH], { HOME: home(), SUNRISE_GITHUB: base, SUNRISE_RELEASE_KEYS: KEYS, SUNRISE_OS: "macos", SUNRISE_ARCH: "x86_64" });
  assert.match(intel.stderr, /Apple Silicon Macs only/);
});

const tool = (name, env) => {
  const cmd = process.env[env] || name;
  return run(cmd, ["--version"], {}).then((r) => (r.status === 0 ? cmd : null));
};

test("install.sh passes shellcheck as POSIX sh", async (t) => {
  const shellcheck = await tool("shellcheck", "SHELLCHECK");
  if (!shellcheck) return t.skip("shellcheck isn't installed");
  const r = spawnSync(shellcheck, ["-s", "sh", SH], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout);
});

test("install.ps1 picks the latest release's setup and checks it, and refuses a mismatch", async (t) => {
  const pwsh = (await tool("pwsh", "PWSH")) ?? null;
  if (!pwsh) return t.skip("pwsh isn't installed");
  const args = ["-NoLogo", "-NoProfile", "-NonInteractive", "-File", PS1];
  wrongSums = false;
  const ok = await runAsync(pwsh, args, { HOME: home(), SUNRISE_GITHUB: base, SUNRISE_RELEASE_KEYS: KEYS, SUNRISE_DRY_RUN: "1" });
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.match(ok.stdout, /Downloading Sunrise launcher 1\.10\.0 \(sunrise-launcher-setup\.exe\)/);
  assert.match(ok.stdout, new RegExp(`Checked: SHA256 ${sha(body("1.10.0", FILES[2]))}`));
  wrongSums = true;
  const bad = await runAsync(pwsh, args, { HOME: home(), SUNRISE_GITHUB: base, SUNRISE_RELEASE_KEYS: KEYS, SUNRISE_DRY_RUN: "1" });
  wrongSums = false;
  assert.notEqual(bad.status, 0);
  assert.match(bad.stdout + bad.stderr, /doesn't match the release's SHA256SUMS/);
});

test("install.sh checks the release's signature with OpenSSL and with Perl, and refuses one that isn't by the release key for this release", async () => {
  wrongSums = false;
  for (const verifier of ["openssl", "perl"]) {
    sigMode = "good";
    const h = home();
    const ok = await runAsync("sh", [SH], { HOME: h, SUNRISE_GITHUB: base, SUNRISE_RELEASE_KEYS: KEYS, SUNRISE_OS: "linux", SUNRISE_ARCH: "x86_64", SUNRISE_VERIFIER: verifier });
    assert.equal(ok.status, 0, `${verifier}: ${ok.stderr}`);
    assert.match(ok.stdout, new RegExp(`signed by Sunrise's release key \\(checked with ${verifier === "openssl" ? "OpenSSL" : "Perl"}\\)`));
    for (const mode of ["stranger", "otherTag", "oldDomain", "garbage"]) {
      sigMode = mode;
      const bad = home();
      const r = await runAsync("sh", [SH], { HOME: bad, SUNRISE_GITHUB: base, SUNRISE_RELEASE_KEYS: KEYS, SUNRISE_OS: "linux", SUNRISE_ARCH: "x86_64", SUNRISE_VERIFIER: verifier });
      assert.notEqual(r.status, 0, `${verifier} accepted a ${mode} signature`);
      assert.match(r.stderr, /isn't a valid signature of v1\.10\.0 by Sunrise's release key; nothing was installed/, `${verifier} ${mode}`);
      assert.equal(existsSync(join(bad, ".local/bin/sunrise-launcher")), false, `${verifier} ${mode} installed`);
    }
  }
  sigMode = "missing";
  const none = home();
  const r = await runAsync("sh", [SH], { HOME: none, SUNRISE_GITHUB: base, SUNRISE_RELEASE_KEYS: KEYS, SUNRISE_OS: "linux", SUNRISE_ARCH: "x86_64" });
  sigMode = "good";
  assert.notEqual(r.status, 0, "no SHA256SUMS.sig, no install");
  assert.match(r.stderr, /couldn't download .*SHA256SUMS\.sig/);
  assert.equal(existsSync(join(none, ".local/bin/sunrise-launcher")), false);
});

test("install.ps1 refuses a release signed by another key, for another release, or not signed", async (t) => {
  const pwsh = (await tool("pwsh", "PWSH")) ?? null;
  if (!pwsh) return t.skip("pwsh isn't installed");
  const args = ["-NoLogo", "-NoProfile", "-NonInteractive", "-File", PS1];
  wrongSums = false;
  for (const mode of ["stranger", "otherTag", "oldDomain", "missing"]) {
    sigMode = mode;
    const r = await runAsync(pwsh, args, { HOME: home(), SUNRISE_GITHUB: base, SUNRISE_RELEASE_KEYS: KEYS, SUNRISE_DRY_RUN: "1", DOTNET_SYSTEM_GLOBALIZATION_INVARIANT: "1" });
    assert.notEqual(r.status, 0, `accepted ${mode}`);
    assert.match(r.stdout + r.stderr, mode === "missing" ? /couldn't download .*SHA256SUMS\.sig/ : /isn't a valid signature of v1\.10\.0 by Sunrise's release key/, mode);
  }
  sigMode = "good";
});

// Addresses that are not exactly this repository's /releases/tag/v<N.N.N>; GitHub sends /releases when there is none.
const BAD_LATEST = [
  `${REPO}/releases/tag/launcher@1.10.0`,
  `${REPO}/releases/tag/v1.10`,
  `${REPO}/releases/tag/v1.10.0-rc.1`,
  `${REPO}/releases/tag/v1.10.0/extra`,
  `${REPO}/releases/tag/v1.10.0?x=1`,
  `${REPO}/releases`,
  "/someone/else/releases/tag/v1.10.0",
  null,
];
const LATEST_ERROR = (to) => (to ? /isn't a launcher version \(GitHub sent http.*nothing was installed/ : /couldn't read the latest release of sunrise-org\/sunrise-launcher from GitHub/);

test("install.sh installs nothing when latest leads anywhere but a launcher version of this repository", async () => {
  for (latest of BAD_LATEST) {
    requests.length = 0;
    const h = home();
    const r = await runAsync("sh", [SH], { HOME: h, SUNRISE_GITHUB: base, SUNRISE_RELEASE_KEYS: KEYS, SUNRISE_OS: "linux", SUNRISE_ARCH: "x86_64" });
    assert.notEqual(r.status, 0, `accepted ${latest}`);
    assert.match(r.stderr, LATEST_ERROR(latest), String(latest));
    assert.deepEqual(readdirSync(h), [], `${latest} installed something`);
    assert.ok(!requests.some((p) => p.includes("/download/")), `${latest} downloaded something`);
  }
  latest = GOOD_LATEST;
});

test("install.ps1 refuses a latest that leads anywhere but a launcher version of this repository", async (t) => {
  const pwsh = (await tool("pwsh", "PWSH")) ?? null;
  if (!pwsh) return t.skip("pwsh isn't installed");
  for (latest of BAD_LATEST) {
    requests.length = 0;
    const r = await runAsync(pwsh, ["-NoLogo", "-NoProfile", "-NonInteractive", "-File", PS1], { HOME: home(), SUNRISE_GITHUB: base, SUNRISE_RELEASE_KEYS: KEYS, SUNRISE_DRY_RUN: "1" });
    assert.notEqual(r.status, 0, `accepted ${latest}`);
    assert.match(r.stdout + r.stderr, LATEST_ERROR(latest), String(latest));
    assert.ok(!requests.some((p) => p.includes("/download/")), `${latest} downloaded something`);
  }
  latest = GOOD_LATEST;
});

test("the scripts ask only for the latest release and that exact release's files, never an API", async (t) => {
  const expected = (file) => [`${REPO}/releases/latest`, GOOD_LATEST, ...[file, "SHA256SUMS", "SHA256SUMS.sig"].map((f) => `${REPO}/releases/download/v1.10.0/${f}`)];
  requests.length = 0;
  const env = { HOME: home(), SUNRISE_GITHUB: base, SUNRISE_RELEASE_KEYS: KEYS, SUNRISE_DRY_RUN: "1" };
  const r = await runAsync("sh", [SH], { ...env, SUNRISE_OS: "linux", SUNRISE_ARCH: "x86_64" });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(requests, expected(FILES[0]));
  for (const script of [SH, PS1]) assert.doesNotMatch(readFileSync(script, "utf8"), /api\.github\.com|SUNRISE_API|\/repos\//);
  const pwsh = await tool("pwsh", "PWSH");
  if (!pwsh) return t.diagnostic("pwsh isn't installed: install.ps1's requests weren't checked");
  requests.length = 0;
  const ps = await runAsync(pwsh, ["-NoLogo", "-NoProfile", "-NonInteractive", "-File", PS1], env);
  assert.equal(ps.status, 0, ps.stdout + ps.stderr);
  assert.deepEqual(requests, expected(FILES[2]));
});

test("install-endpoints reads what to check out of the installers, and fails when they disagree or change shape", () => {
  const sh = readFileSync(SH, "utf8"), ps1 = readFileSync(PS1, "utf8");
  const found = readInstallers(sh, ps1);
  assert.deepEqual({ ...found, files: [...found.files].sort() }, {
    github: "https://github.com",
    repo: "sunrise-org/sunrise-launcher",
    keys: ["r53xb3cuafGxZSicLz06KC+xXp9NJdPH8snNmXo5pAc="],
    domain: "sunrise-launcher release v",
    files: [...FILES].sort(),
  });
  assert.throws(() => readInstallers(sh, ps1.replace("'sunrise-org/sunrise-launcher'", "'someone/else'")), /disagree on repo/);
  assert.throws(() => readInstallers(sh.replace(/^TRUSTED_KEYS=.*$/m, ""), ps1), /install\.sh: couldn't find keys/);
  assert.equal(versionOf("https://github.com/a/b/releases/tag/v1.2.3", "https://github.com", "a/b"), "1.2.3");
  for (const url of ["https://github.com/a/b/releases", "https://github.com/a/b/releases/tag/v1.2.3-rc", "https://github.com/a/c/releases/tag/v1.2.3"]) assert.equal(versionOf(url, "https://github.com", "a/b"), null);
  assert.deepEqual([...readSums(`${"a".repeat(64)}  x.zip\n${"b".repeat(64)} *y.zip\nnot a sum\n`).keys()], ["x.zip", "y.zip"]);
});

test("install-endpoints passes a good release and names what is wrong with a bad one", async () => {
  const found = { ...readInstallers(readFileSync(SH, "utf8"), readFileSync(PS1, "utf8")), github: base, keys: [KEYS] };
  sigMode = "good";
  const good = await checkEndpoints(found);
  assert.deepEqual(good.failures, []);
  assert.equal(good.ok.length, 3 + FILES.length, "latest, SHA256SUMS, its signature and each file");
  for (const mode of ["stranger", "otherTag", "oldDomain", "garbage", "missing"]) {
    sigMode = mode;
    const { failures } = await checkEndpoints(found);
    assert.equal(failures.length, 1, `${mode}: ${failures}`);
    assert.match(failures[0], /SHA256SUMS\.sig/, mode);
  }
  sigMode = "good";
  const absent = await checkEndpoints({ ...found, files: ["sunrise-launcher-gone.zip"] });
  assert.match(absent.failures.join("\n"), /SHA256SUMS doesn't list sunrise-launcher-gone\.zip/);
  assert.match(absent.failures.join("\n"), /sunrise-launcher-gone\.zip: answered 404/);
  latest = `${REPO}/releases`;
  const none = await checkEndpoints(found);
  latest = GOOD_LATEST;
  assert.match(none.failures.join("\n"), /isn't a launcher version/);
});

test("both scripts trust exactly the release key the site publishes in release-keys.txt", () => {
  const published = readFileSync(join(here, "release-keys.txt"), "utf8").split("\n").filter((l) => l.trim() && !l.startsWith("#"));
  const sh = /^TRUSTED_KEYS="([^"]+)"/m.exec(readFileSync(SH, "utf8"))[1].split(/\s+/);
  const ps = [...readFileSync(PS1, "utf8").match(/^\$trustedKeys = @\(([^)]*)\)/m)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(sh, published);
  assert.deepEqual(ps, published);
  assert.deepEqual(published, ["r53xb3cuafGxZSicLz06KC+xXp9NJdPH8snNmXo5pAc="], "sunrise-org/sunrise's crates/sunrise-release-sign/release-keys.txt");
});
