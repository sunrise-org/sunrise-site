// Which SDK builds a native mod can pin, grouped by the Minecraft version each SDK's own data names. The list comes from
// the signed release index; without it, from the game's release list and each SDK's sdk.json (components/mod-sdks.ts).
import type { ReleaseIndex } from "./release-index.ts";

export type SdkBuild = { commit: string; short: string; date: string; game: string; nightly: boolean };
export type SdkLine = { game: string; builds: SdkBuild[] };
export type Sdk = { commit: string; game: string; date: string; published: string };
export type Release = { tag_name: string; target_commitish: string; draft: boolean; published_at: string | null };

export const COMMIT = /^[0-9a-f]{40}$/;
export const GAME_VERSION = /^\d+\.\d+(\.\d+)?$/;
const NIGHTLY_TAG = /^nightly(-\d+\.\d+(\.\d+)?)?(-\d{4}-\d{2}-\d{2})?$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const LIMIT = 25;

const newestGame = (a: string, b: string) => {
  const [x, y] = [a, b].map((game) => game.split(".").map(Number));
  return y[0] - x[0] || y[1] - x[1] || (y[2] ?? 0) - (x[2] ?? 0);
};
const newestPublished = (a: { published: string }, b: { published: string }) => b.published.localeCompare(a.published);

// `nightlies` gives a version's Nightly commits, newest first; the first that has an SDK leads its line.
function sdkLines(sdks: Sdk[], nightlies: (game: string) => string[]): SdkLine[] {
  return [...new Set(sdks.map((s) => s.game))].sort(newestGame).map((game) => {
    const line = sdks.filter((s) => s.game === game).sort(newestPublished);
    const nightly = nightlies(game).find((commit) => line.some((s) => s.commit === commit));
    const ordered = [...line.filter((s) => s.commit === nightly), ...line.filter((s) => s.commit !== nightly)];
    const builds = ordered.slice(0, LIMIT).map(({ commit, date }) => ({ commit, short: commit.slice(0, 7), date, game, nightly: commit === nightly }));
    return { game, builds };
  });
}

export function sdkLinesFromIndex(index: Pick<ReleaseIndex, "lines" | "sdks">): SdkLine[] {
  return sdkLines(index.sdks, (game) => index.lines.find((l) => l.game === game)?.nightly.builds.map((b) => b.commit) ?? []);
}

/** The published `sdk-<commit>` releases, newest first. */
export function sdkReleases(releases: Release[]): { commit: string; published: string }[] {
  return releases
    .filter((r) => !r.draft && r.published_at && r.tag_name.startsWith("sdk-") && COMMIT.test(r.tag_name.slice(4)))
    .map((r) => ({ commit: r.tag_name.slice(4), published: r.published_at! }))
    .sort(newestPublished);
}

/** The published Nightly releases: rolling and dated tags, with or without a Minecraft version. */
export function nightlyReleases(releases: Release[]): Release[] {
  return releases.filter((r) => !r.draft && r.published_at && NIGHTLY_TAG.test(r.tag_name));
}

/** What an SDK's own sdk.json says it is. Throws when it names no build, or another one. */
export function sdkFromJson(json: unknown, { commit, published }: { commit: string; published: string }): Sdk {
  const build = (json as { build?: { commit?: unknown; game?: unknown; date?: unknown } } | null)?.build;
  if (build?.commit !== commit) throw new Error(`its sdk.json names commit ${build?.commit}`);
  if (typeof build.game !== "string" || !GAME_VERSION.test(build.game)) throw new Error(`its sdk.json names Minecraft version ${build.game}`);
  if (typeof build.date !== "string" || !DATE.test(build.date)) throw new Error(`its sdk.json names date ${build.date}`);
  return { commit, game: build.game, date: build.date, published };
}

// Ordered by the SDK's commit date: a rolling Nightly release can keep the publication date of an older build.
export function sdkLinesFromReleases(sdks: Sdk[], nightlyCommits: string[]): SdkLine[] {
  const nightlies = sdks
    .filter((s) => nightlyCommits.includes(s.commit))
    .sort((a, b) => b.date.localeCompare(a.date) || newestPublished(a, b))
    .map((s) => s.commit);
  return sdkLines(sdks, () => nightlies);
}
