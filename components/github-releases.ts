import { cached } from "../lib/cache.ts";
import { GAME_REPO, GAME_URL } from "./game-repo.ts";
import { githubFetch } from "./github-api.ts";
import { indexedLauncher, newer, newestLauncher, type LauncherRelease } from "./launcher-release.ts";
import { getReleaseIndex } from "./release-index-load.ts";
import { INDEX_REPOSITORY, releaseFile, releasePage, type IndexChannel, type ReleaseIndex } from "./release-index.ts";
import { gameOf, INDEX_TAG, kindOf, stableNumber, type ReleaseKind } from "./release-kind.ts";

export type { LauncherRelease } from "./launcher-release.ts";
// "none": there is no launcher release with Sunrise's files yet; null: the releases couldn't be read.
export type LauncherLookup = LauncherRelease | "none" | null;

const REPO = GAME_REPO;

export const RELEASES_URL = `${GAME_URL}/releases`;

export type { ReleaseKind } from "./release-kind.ts";
export type ReleaseAsset = { name: string; size: number; url: string };
// The index names an SDK's archives without their sizes.
export type ListedAsset = { name: string; size?: number; url: string };
export type Release = {
  id: number;
  tag: string;
  title: string;
  kind: ReleaseKind;
  published: string;
  url: string;
  notesHtml: string | null; // null: not fetched (getReleaseNotes reads them); "": it has none
  assets: ListedAsset[];
};

export type GitHubRelease = {
  id: number;
  tag_name: string;
  name: string | null;
  draft: boolean;
  prerelease: boolean;
  published_at: string | null;
  html_url: string;
  body?: string | null;
  body_html?: string;
  assets: { name: string; size: number; browser_download_url: string }[];
};

const PAGE_SIZE = 100;
const LIST_PAGES = 3;
type ReadPage = (page: number) => Promise<GitHubRelease[]>;

async function readList(path: string, full = false): Promise<GitHubRelease[]> {
  const res = await githubFetch(`/repos/${REPO}/releases${path}`, { full });
  if (!res.ok) throw new Error(`GitHub responded ${res.status} ${res.statusText}`);
  return res.json();
}
const readPage: ReadPage = cached("releasePage", (page: number) => readList(`?per_page=${PAGE_SIZE}&page=${page}`));

const newestFirst = (releases: Release[]) => releases.sort((a, b) => b.published.localeCompare(a.published));

/** Every release the index lists, newest published first. */
export function indexedReleases({ lines, sdks, launcher }: ReleaseIndex): Release[] {
  const page = (id: number, tag: string, title: string, kind: ReleaseKind, published: string, assets: [string, number?][]): Release => ({
    id,
    tag,
    title,
    kind,
    published,
    url: releasePage(INDEX_REPOSITORY, tag),
    notesHtml: null,
    assets: assets.map(([name, size]) => ({ name, size, url: releaseFile(INDEX_REPOSITORY, tag, name) })),
  });
  const builds = (kind: ReleaseKind, { builds }: IndexChannel) => builds.map((b) => page(b.id, b.tag, b.title, kind, b.published, Object.entries(b.assets)));
  return newestFirst([
    ...lines.flatMap((line) => [...builds("stable", line.stable), ...builds("nightly", line.nightly), ...builds("dev", line.dev)]),
    ...sdks.map((sdk) => {
      const archives = Object.entries(sdk.targets).flatMap(([target, kinds]) => kinds.map((kind): [string] => [`${kind}-${target}.tar.xz`]));
      return page(sdk.id, `sdk-${sdk.commit}`, `Mod SDK ${sdk.commit.slice(0, 10)}`, "tools", sdk.published, archives.sort());
    }),
    ...launcher.releases.map((r) => page(r.id, r.tag, `Sunrise Launcher ${r.version}`, "launcher", r.published, Object.entries(r.assets))),
  ]);
}

/** GitHub's own list as the site shows it: published releases of a known kind, newest first. */
export function listedReleases(releases: GitHubRelease[]): Release[] {
  return newestFirst(
    releases.flatMap((r) => {
      if (r.draft || r.published_at === null || r.tag_name === INDEX_TAG) return [];
      const kind = kindOf(r.tag_name);
      if (!kind) {
        console.warn(`WARNING: ${REPO}'s release ${r.tag_name} is of no known kind; the site leaves it out.`);
        return [];
      }
      return {
        id: r.id,
        tag: r.tag_name,
        title: r.name || r.tag_name,
        kind,
        published: r.published_at,
        url: r.html_url,
        notesHtml: r.body ? null : "",
        assets: r.assets.map((a) => ({ name: a.name, size: a.size, url: a.browser_download_url })),
      };
    }),
  );
}

/** The releases the site lists: the index's, or without the index the newest of GitHub's own list. */
export async function findReleases(index: ReleaseIndex | null, read: ReadPage = readPage): Promise<Release[] | null> {
  if (index) return indexedReleases(index);
  console.warn(`WARNING: no release index; listing ${REPO}'s releases from GitHub's API instead.`);
  const releases: GitHubRelease[] = [];
  try {
    for (let page = 1; page <= LIST_PAGES; page++) {
      const batch = await read(page);
      releases.push(...batch);
      if (batch.length < PAGE_SIZE) return listedReleases(releases);
    }
  } catch (error) {
    console.error(`Couldn't load releases for ${REPO}:`, error);
    return null;
  }
  console.warn(`WARNING: only the ${releases.length} newest releases of ${REPO} were read; older ones are missing from the list.`);
  return listedReleases(releases);
}
export const getReleases = cached("getReleases", async () => findReleases(await getReleaseIndex()));

// The header's badge counts among this many releases.
const BADGE_RELEASES = 40;
export const badgeIds = (releases: Release[]) => releases.slice(0, BADGE_RELEASES).map((release) => release.id);

/** The stable release with the highest Minecraft version, then number: a fix to an older line can be published later. */
export function newestStable(releases: Release[]): Release | undefined {
  const order = ({ tag }: Release) => {
    const [major, minor, patch = 0] = gameOf(tag)!.split(".").map(Number);
    return [major, minor, patch, ...stableNumber(tag)!.split(".").map(Number)];
  };
  return releases.filter((r) => r.kind === "stable").reduce<Release | undefined>((best, r) => (!best || newer(order(r), order(best)) ? r : best), undefined);
}

// GitHub's own sanitized HTML of a release's notes; "" when it has none.
function notesOf(release: GitHubRelease): string {
  if (typeof release.body_html === "string") return release.body_html;
  if (release.body) throw new Error(`GitHub sent ${release.tag_name}'s notes without their HTML`);
  return "";
}

const FULL_LIST = "?per_page=50";
const readFullList = cached("fullReleases", () => readList(FULL_LIST, true));

// Throws when neither read has the notes, so cached() keeps only notes that were read.
const readReleaseNotes = cached("getReleaseNotes", async (tag: string): Promise<string> => {
  try {
    const res = await githubFetch(`/repos/${REPO}/releases/tags/${encodeURIComponent(tag)}`, { full: true });
    if (!res.ok) throw new Error(`GitHub responded ${res.status} ${res.statusText}`);
    return notesOf(await res.json());
  } catch (error) {
    console.warn(`WARNING: couldn't read ${tag}'s notes on their own; looking in ${REPO}'s newest releases instead:`, error);
  }
  const release = (await readFullList()).find((r) => r.tag_name === tag);
  if (!release) throw new Error("it is not among them");
  return notesOf(release);
});

/** A release's notes as GitHub's HTML, or null when they couldn't be read; asking again then tries again. */
export async function getReleaseNotes(tag: string): Promise<string | null> {
  try {
    return await readReleaseNotes(tag);
  } catch (error) {
    console.warn(`WARNING: couldn't find ${tag}'s notes in ${REPO}'s newest releases:`, error);
    return null;
  }
}

export type DesktopOs = "windows" | "macos" | "linux";
// A system's own launcher build: the OS, or an OS on its other processor (Intel Macs, Windows on ARM).
export type LauncherTarget = DesktopOs | "macos-x64" | "windows-arm64";
export type LauncherBuild = { version: string; files: Partial<Record<LauncherTarget, { url: string; size: number }>> };

const LAUNCHER_PAGES = 10;

async function launcherFromGitHub(read: ReadPage): Promise<LauncherLookup> {
  try {
    for (let page = 1; page <= LAUNCHER_PAGES; page++) {
      const batch = await read(page);
      const found = newestLauncher(batch);
      if (found) return found;
      if (batch.length < PAGE_SIZE) return "none";
    }
  } catch (error) {
    console.error(`Couldn't find the newest launcher release of ${REPO}:`, error);
    return null;
  }
  console.warn(`WARNING: ${REPO}'s ${LAUNCHER_PAGES * PAGE_SIZE} newest releases have no launcher; older ones were not read, so the site links to GitHub instead.`);
  return null;
}

/** The newest launcher: the index's, or without the index the first one found in GitHub's release list. */
export async function findLauncher(index: ReleaseIndex | null, read: ReadPage = readPage): Promise<LauncherLookup> {
  if (index) return indexedLauncher(index.launcher) ?? "none";
  console.warn(`WARNING: no release index; looking for the newest launcher in ${REPO}'s release list on GitHub.`);
  return launcherFromGitHub(read);
}
export const getLauncherRelease = cached("getLauncherRelease", async () => findLauncher(await getReleaseIndex()));

// The download buttons' builds. Windows gets the per-user setup: it installs into %LOCALAPPDATA%, where the launcher
// can update itself (a copy run from inside a ZIP or a protected folder can't, horizon#9287). Linux gets the AppImage,
// one file to run, or the archive when a release has no AppImage.
export function launcherBuild(launcher: LauncherLookup): LauncherBuild | null {
  if (!launcher || launcher === "none") return null;
  const { windowsSetup, linuxAppImage, linuxTar, macosDmg } = launcher.files;
  const files: LauncherBuild["files"] = {};
  for (const [target, asset] of [["windows", windowsSetup], ["linux", linuxAppImage ?? linuxTar], ["macos", macosDmg]] as const) {
    if (asset) files[target] = { url: asset.url, size: asset.size };
  }
  return { version: launcher.version, files };
}
