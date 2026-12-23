// The game repository's signed release index (release-index.json): which releases there are, without an API call each.

export const INDEX_REPOSITORY = "sunrise-org/sunrise";
// The keys of public/release-keys.txt; components/release-index.test.ts keeps the two equal.
export const TRUSTED_KEYS = ["r53xb3cuafGxZSicLz06KC+xXp9NJdPH8snNmXo5pAc="];

const KIND = "sunrise-release-index";
const SCHEMA = 1;
const DOMAIN = "sunrise release-index v1\n";

// `assets` holds exactly the files SHA256SUMS lists, name to bytes; a platform is available when its archive is there.
export type IndexBuild = {
  id: number;
  tag: string;
  build: string;
  title: string;
  commit: string;
  published: string;
  sums: string;
  release: { contract: number; launcher_min: string; protocol: number } | null;
  sdk: string | null;
  assets: Record<string, number>;
};
export type IndexChannel = { latest: string | null; older: number; builds: IndexBuild[] };
export type IndexLine = { game: string; stable: IndexChannel; nightly: IndexChannel; dev: IndexChannel };
// `date` is the commit's UTC date; `targets` lists the kinds of the <kind>-<target>.tar.xz archives.
export type IndexSdk = {
  id: number;
  commit: string;
  game: string;
  date: string;
  published: string;
  sums: string;
  index: string;
  package_format: number;
  content_api: string;
  rust: string;
  targets: Record<string, string[]>;
};
export type IndexLauncherRelease = {
  id: number;
  version: string;
  tag: string;
  mirror: { repository: string; tag: string } | null;
  published: string;
  sums: string;
  assets: Record<string, number>;
};
// `latest` is a version, not a tag.
export type IndexLauncher = { latest: string | null; older: number; releases: IndexLauncherRelease[] };
export type ReleaseIndex = {
  serial: number;
  generated: string;
  lines: IndexLine[];
  older_lines: number;
  sdks: IndexSdk[];
  older_sdks: number;
  launcher: IndexLauncher;
  withheld: { tag: string; reason: string }[];
  withheld_more: number;
};

const COMMIT = /^[0-9a-f]{40}$/;
const SHA256 = /^[0-9a-f]{64}$/;
const GAME = /^\d+\.\d+(?:\.\d+)?$/;
const VERSION = /^\d+\.\d+\.\d+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const REPOSITORY = /^[\w.-]+\/[\w.-]+$/;

type Reader<T> = (value: unknown, at: string) => T;

function fail(at: string, expected: string): never {
  throw new Error(`the release index's ${at} is not ${expected}`);
}

const record: Reader<Record<string, unknown>> = (value, at) =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : fail(at, "an object");
const text: Reader<string> = (value, at) => (typeof value === "string" && value !== "" ? value : fail(at, "text"));
const count: Reader<number> = (value, at) => (Number.isSafeInteger(value) && (value as number) >= 0 ? (value as number) : fail(at, "a whole number"));
const like =
  (pattern: RegExp, expected: string): Reader<string> =>
  (value, at) =>
    typeof value === "string" && pattern.test(value) ? value : fail(at, expected);
const nullable =
  <T>(read: Reader<T>): Reader<T | null> =>
  (value, at) =>
    value === null ? null : read(value, at);
const list =
  <T>(read: Reader<T>): Reader<T[]> =>
  (value, at) =>
    Array.isArray(value) ? value.map((item, i) => read(item, `${at}[${i}]`)) : fail(at, "a list");
const mapOf =
  <T>(read: Reader<T>): Reader<Record<string, T>> =>
  (value, at) =>
    Object.fromEntries(Object.entries(record(value, at)).map(([key, item]) => [key, read(item, `${at}["${key}"]`)]));
// The fields an entry is read with, so the parsed value has those and no others.
const fields =
  <T extends object>(readers: { [K in keyof T]: Reader<T[K]> }): Reader<T> =>
  (value, at) => {
    const from = record(value, at);
    return Object.fromEntries(Object.entries<Reader<unknown>>(readers).map(([key, read]) => [key, read(from[key], `${at}.${key}`)])) as T;
  };

const commit = like(COMMIT, "a full commit");
const sha256 = like(SHA256, "a SHA-256");
const game = like(GAME, "a Minecraft version");
const instant: Reader<string> = (value, at) => (typeof value === "string" && TIME.test(value) && !Number.isNaN(Date.parse(value)) ? value : fail(at, "a UTC time"));

const build = fields<IndexBuild>({
  id: count,
  tag: text,
  build: text,
  title: text,
  commit,
  published: instant,
  sums: sha256,
  release: nullable(fields<NonNullable<IndexBuild["release"]>>({ contract: count, launcher_min: text, protocol: count })),
  sdk: nullable(sha256),
  assets: mapOf(count),
});
const channel: Reader<IndexChannel> = (value, at) => {
  const read = fields<IndexChannel>({ latest: nullable(text), older: count, builds: list(build) })(value, at);
  return read.latest === (read.builds[0]?.tag ?? null) ? read : fail(`${at}.latest`, "its first build");
};
const launcher: Reader<IndexLauncher> = (value, at) => {
  const release = fields<IndexLauncherRelease>({
    id: count,
    version: like(VERSION, "a version"),
    tag: text,
    mirror: nullable(fields<NonNullable<IndexLauncherRelease["mirror"]>>({ repository: like(REPOSITORY, "a repository"), tag: text })),
    published: instant,
    sums: sha256,
    assets: mapOf(count),
  });
  const read = fields<IndexLauncher>({ latest: nullable(text), older: count, releases: list(release) })(value, at);
  return read.latest === (read.releases[0]?.version ?? null) ? read : fail(`${at}.latest`, "its first release");
};
const index = fields<ReleaseIndex>({
  serial: count,
  generated: instant,
  lines: list(fields<IndexLine>({ game, stable: channel, nightly: channel, dev: channel })),
  older_lines: count,
  sdks: list(
    fields<IndexSdk>({
      id: count,
      commit,
      game,
      date: like(DATE, "a date"),
      published: instant,
      sums: sha256,
      index: sha256,
      package_format: count,
      content_api: text,
      rust: text,
      targets: mapOf(list(text)),
    }),
  ),
  older_sdks: count,
  launcher,
  withheld: list(fields<ReleaseIndex["withheld"][number]>({ tag: text, reason: text })),
  withheld_more: count,
});

/** The index in `text`, whose bytes verifyReleaseIndex has accepted. Throws with the reason; ignores unknown fields. */
export function parseReleaseIndex(json: string): ReleaseIndex {
  const value = record(JSON.parse(json), "document");
  if (value.kind !== KIND) throw new Error(`this is not a release index (kind ${JSON.stringify(value.kind)})`);
  if (value.repository !== INDEX_REPOSITORY) throw new Error(`the release index is for ${JSON.stringify(value.repository)}, not ${INDEX_REPOSITORY}`);
  if (value.schema !== SCHEMA) throw new Error(`the release index has schema ${JSON.stringify(value.schema)} and this site reads ${SCHEMA}: update the site`);
  return index(value, "document");
}

// The bytes of one canonical padded base64 line, or null.
function base64(line: string): Uint8Array<ArrayBuffer> | null {
  try {
    const raw = atob(line);
    return btoa(raw) === line ? Uint8Array.from(raw, (c) => c.charCodeAt(0)) : null;
  } catch {
    return null;
  }
}

/** Whether a line of `sig` signs exactly these bytes with a trusted key. Throws where WebCrypto has no Ed25519. */
export async function verifyReleaseIndex(json: Uint8Array, sig: string, keys: string[] = TRUSTED_KEYS): Promise<boolean> {
  if (!globalThis.crypto?.subtle) throw new Error("there is no WebCrypto here to check the release index's signature");
  const domain = new TextEncoder().encode(DOMAIN);
  const message = new Uint8Array(domain.length + json.length);
  message.set(domain);
  message.set(json, domain.length);
  const signatures = sig.split("\n").flatMap((line) => {
    const bytes = base64(line);
    return bytes?.length === 64 ? [bytes] : [];
  });
  for (const key of keys) {
    const raw = base64(key);
    if (raw?.length !== 32) throw new Error(`${key} is not an Ed25519 public key`);
    const trusted = await crypto.subtle.importKey("raw", raw, "Ed25519", false, ["verify"]);
    for (const signature of signatures) if (await crypto.subtle.verify("Ed25519", trusted, signature, message)) return true;
  }
  return false;
}

/** A release's page on GitHub. */
export const releasePage = (repository: string, tag: string) => `https://github.com/${repository}/releases/tag/${encodeURIComponent(tag)}`;

/** A release's file on GitHub, which answers with a redirect. */
export const releaseFile = (repository: string, tag: string, name: string) =>
  `https://github.com/${repository}/releases/download/${encodeURIComponent(tag)}/${encodeURIComponent(name)}`;
