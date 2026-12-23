// Reads the signed release index: from GitHub's release files at build time, through the site service in the browser.
import { cached } from "../lib/cache.ts";
import { GAME_REPO } from "./game-repo.ts";
import { INDEX_REPOSITORY, parseReleaseIndex, verifyReleaseIndex, type ReleaseIndex } from "./release-index.ts";

const NAME = "release-index.json";
const GITHUB = `https://github.com/${INDEX_REPOSITORY}/releases/download/release-index`;
// The browser may read only the site itself (CSP), so the site service passes the two files on.
const SERVICE = "/api/release-index";
const INDEX_LIMIT = 262_144;
const SIGNATURE_LIMIT = 4096;
const TIMEOUT = 20_000;
const RETRY_AFTER = 2000;
// The highest serial this browser has accepted; an older index is refused. The build keeps no state, so it can't check.
const SERIAL_KEY = "sunrise:release-index-serial";

type SerialStore = Pick<Storage, "getItem" | "setItem">;
export type IndexSource = {
  base: string;
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  delay: (ms: number) => Promise<void>;
  serials: (() => SerialStore) | null;
  keys?: string[];
};

// The publisher renames each file into place, so for a moment one is absent or the pair doesn't match.
class Swapping extends Error {}

async function read(source: IndexSource, name: string, limit: number, cache: RequestCache): Promise<Uint8Array> {
  const res = await source.fetch(`${source.base}/${name}`, { cache, redirect: "follow", signal: AbortSignal.timeout(TIMEOUT) });
  if (res.status === 404) throw new Swapping(`${name} is not there (404)`);
  if (!res.ok) throw new Error(`${name}: ${res.status} ${res.statusText}`);
  if (!res.body) throw new Error(`${name} came without a body`);
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (let part = await reader.read(); !part.done; part = await reader.read()) {
    size += part.value.length;
    if (size > limit) {
      await reader.cancel();
      throw new Error(`${name} is over ${limit} bytes`);
    }
    chunks.push(part.value);
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.length;
  }
  return bytes;
}

// The index's text once its bytes are verified. The second try asks past the browser's cache, which may hold half a swap.
async function verified(source: IndexSource, cache: RequestCache): Promise<string> {
  const json = await read(source, NAME, INDEX_LIMIT, cache);
  const sig = await read(source, `${NAME}.sig`, SIGNATURE_LIMIT, cache);
  if (!(await verifyReleaseIndex(json, new TextDecoder().decode(sig), source.keys))) throw new Swapping("no trusted key signed it");
  return new TextDecoder("utf-8", { fatal: true }).decode(json);
}

const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

function acceptSerial(serials: () => SerialStore, serial: number) {
  let highest = 0;
  try {
    highest = Number(serials().getItem(SERIAL_KEY) ?? 0);
  } catch (error) {
    console.warn(`WARNING: couldn't read the last release index's serial (${reason(error)}); an older index would not be noticed.`);
  }
  if (serial < highest) throw new Error(`its serial ${serial} is older than ${highest}, accepted before`);
  try {
    serials().setItem(SERIAL_KEY, String(serial));
  } catch (error) {
    console.warn(`WARNING: couldn't keep the release index's serial (${reason(error)}); an older index would not be noticed.`);
  }
}

export async function loadReleaseIndex(source: IndexSource): Promise<ReleaseIndex | null> {
  try {
    let json: string;
    try {
      json = await verified(source, "default");
    } catch (error) {
      if (!(error instanceof Swapping)) throw error;
      await source.delay(RETRY_AFTER);
      json = await verified(source, "no-cache");
    }
    const index = parseReleaseIndex(json);
    if (source.serials) acceptSerial(source.serials, index.serial);
    // Releases the publisher found broken. Its age limits (the older counts) are normal and not reported.
    if (index.withheld.length) {
      const tags = index.withheld.map((w) => `${w.tag} (${w.reason})`).join(", ");
      console.warn(`WARNING: the release index withholds ${index.withheld.length + index.withheld_more} releases, which the site doesn't list: ${tags}.`);
    }
    return index;
  } catch (error) {
    console.warn(`WARNING: couldn't use the release index at ${source.base} (${reason(error)}).`);
    return null;
  }
}

async function getReleaseIndexUncached(): Promise<ReleaseIndex | null> {
  if (GAME_REPO !== INDEX_REPOSITORY) {
    console.warn(`WARNING: the release index lists ${INDEX_REPOSITORY}'s releases and this site shows ${GAME_REPO}'s, so it is not used.`);
    return null;
  }
  const browser = typeof window !== "undefined";
  return loadReleaseIndex({
    base: browser ? SERVICE : GITHUB,
    fetch: (url, init) => fetch(url, init),
    delay: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    serials: browser ? () => localStorage : null,
  });
}

/** The signed release index, or null after a warning that says why. */
export const getReleaseIndex = cached("getReleaseIndex", getReleaseIndexUncached);
