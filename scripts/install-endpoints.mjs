// A live check of what the one-line installers depend on: node scripts/install-endpoints.mjs
// It reads the repository, file names, trusted keys and signed message out of public/install.sh and public/install.ps1,
// finds the latest release as they do, and checks that each installer file is listed in SHA256SUMS and can be
// downloaded (HEAD only) and that SHA256SUMS.sig is signed by a trusted key. Exits 1 with a line per failure.
import { createPublicKey, verify } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
/* global AbortSignal */

const TIMEOUT_MS = 10_000;
const RETRIES = 2;

const one = (text, re) => re.exec(text)?.slice(1, 2) ?? [];
const all = (text, re) => [...text.matchAll(re)].map((m) => m[1]);

// What both installers use. Throws when a value can't be found, or when the two scripts don't agree on it.
export function readInstallers(sh, ps1) {
  const scripts = {
    "install.sh": {
      github: one(sh, /^GITHUB="\$\{SUNRISE_GITHUB:-([^}]+)\}"/m),
      repo: one(sh, /^REPO="\$\{SUNRISE_REPO:-([^}]+)\}"/m),
      keys: one(sh, /^TRUSTED_KEYS="([^"]+)"/m).flatMap((k) => k.split(/\s+/).filter(Boolean)),
      domain: one(sh, /printf '([^'%]+)%s\\n' "\$version"; cat "\$tmp\/SHA256SUMS"/),
      files: all(sh, /\bfile=(sunrise-launcher-[\w.-]+)/g),
    },
    "install.ps1": {
      github: one(ps1, /^\$github = .*else \{ '([^']+)' \}/m),
      repo: one(ps1, /^\$repo = .*else \{ '([^']+)' \}/m),
      keys: one(ps1, /^\$trustedKeys = @\(([^)]+)\)/m).flatMap((k) => all(k, /'([^']+)'/g)),
      domain: one(ps1, /GetBytes\("([^"$]+)\$version`n"\)/),
      files: all(ps1, /^\$file = '([^']+)'/gm),
    },
  };
  for (const [name, values] of Object.entries(scripts)) {
    for (const [what, found] of Object.entries(values)) if (!found.length) throw new Error(`${name}: couldn't find ${what} in the script`);
  }
  const { "install.sh": a, "install.ps1": b } = scripts;
  for (const what of ["github", "repo", "keys", "domain"]) {
    if (a[what].join(" ") !== b[what].join(" ")) throw new Error(`install.sh and install.ps1 disagree on ${what}: ${a[what].join(" ")} and ${b[what].join(" ")}`);
  }
  return { github: a.github[0], repo: a.repo[0], keys: a.keys, domain: a.domain[0], files: [...new Set([...a.files, ...b.files])] };
}

// The version in a release page's address, or null unless it is exactly <github>/<repo>/releases/tag/v<N.N.N>.
export function versionOf(url, github, repo) {
  const prefix = `${github}/${repo}/releases/tag/v`;
  const version = url.startsWith(prefix) ? url.slice(prefix.length) : "";
  return /^[0-9]+\.[0-9]+\.[0-9]+$/.test(version) ? version : null;
}

// SHA256SUMS as a map of file name to hash.
export const readSums = (text) => new Map([...text.matchAll(/^([0-9a-fA-F]{64}) [ *](.+)$/gm)].map((m) => [m[2].trim(), m[1].toLowerCase()]));

// Whether a line of SHA256SUMS.sig is a signature of <domain><version>\n + SHA256SUMS by one of the keys.
export function signedBy(keys, domain, version, sums, sig) {
  const message = Buffer.concat([Buffer.from(`${domain}${version}\n`), sums]);
  // An Ed25519 public key's DER: the fixed SubjectPublicKeyInfo header, then its 32 bytes.
  const publicKeys = keys.map((k) => createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), Buffer.from(k, "base64")]), format: "der", type: "spki" }));
  const signatures = sig.split("\n").map((l) => Buffer.from(l.trim(), "base64")).filter((s) => s.length === 64);
  return signatures.some((s) => publicKeys.some((k) => verify(null, message, k, s)));
}

// One request, its body read only when asked for; a network error, a 429 or a 5xx is tried again at most RETRIES times.
async function request(url, { method = "GET", read = false } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { method, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if ((res.status === 429 || res.status >= 500) && attempt < RETRIES) {
        await res.body?.cancel();
        console.error(`retrying ${url}: answered ${res.status}`);
        continue;
      }
      if (url.startsWith("https:") && !res.url.startsWith("https:")) throw new Error(`was sent on to ${res.url}, which isn't https`);
      const body = read ? Buffer.from(await res.arrayBuffer()) : null;
      if (!read) await res.body?.cancel();
      if (res.status !== 200) return { error: `${url}: answered ${res.status}` };
      return { url: res.url, body };
    } catch (e) {
      const why = e.cause?.message ?? e.message;
      if (attempt >= RETRIES) return { error: `${url}: ${why}` };
      console.error(`retrying ${url}: ${why}`);
    }
  }
}

// Checks the latest release; returns a line per endpoint that is fine and per failure.
export async function checkEndpoints({ github, repo, keys, domain, files }) {
  const ok = [], failures = [];
  const latest = await request(`${github}/${repo}/releases/latest`);
  if (latest.error) return { ok, failures: [latest.error] };
  const version = versionOf(latest.url, github, repo);
  if (!version) return { ok, failures: [`the latest release of ${repo} isn't a launcher version (GitHub sent ${latest.url})`] };
  ok.push(`${github}/${repo}/releases/latest is v${version}`);

  const at = (name) => `${github}/${repo}/releases/download/v${version}/${name}`;
  const [sums, sig, ...heads] = await Promise.all([
    request(at("SHA256SUMS"), { read: true }),
    request(at("SHA256SUMS.sig"), { read: true }),
    ...files.map((f) => request(at(f), { method: "HEAD" })),
  ]);
  if (sums.error) failures.push(sums.error);
  else ok.push(at("SHA256SUMS"));
  if (sig.error) failures.push(sig.error);
  else if (!sums.error) {
    if (signedBy(keys, domain, version, sums.body, sig.body.toString())) ok.push(`${at("SHA256SUMS.sig")} is signed by a trusted key`);
    else failures.push(`${at("SHA256SUMS.sig")} isn't a valid signature of v${version} by a key the installers trust`);
  }
  const listed = sums.error ? null : readSums(sums.body.toString());
  files.forEach((f, i) => {
    const unlisted = listed && !listed.has(f);
    if (unlisted) failures.push(`v${version}'s SHA256SUMS doesn't list ${f}`);
    if (heads[i].error) failures.push(heads[i].error);
    else if (!unlisted) ok.push(at(f));
  });
  return { ok, failures };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const read = (name) => readFileSync(new URL(`../public/${name}`, import.meta.url), "utf8");
  try {
    const { ok, failures } = await checkEndpoints(readInstallers(read("install.sh"), read("install.ps1")));
    for (const line of ok) console.log(`OK ${line}`);
    for (const line of failures) console.error(`FAIL ${line}`);
    if (failures.length) process.exitCode = 1;
  } catch (e) {
    console.error(`FAIL ${e.message}`);
    process.exitCode = 1;
  }
}
