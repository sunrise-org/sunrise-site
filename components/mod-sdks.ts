import { GAME_REPO } from "@/components/game-repo";
import { githubFetch } from "@/components/github-api";
import { getReleaseIndex } from "@/components/release-index-load";
import { COMMIT, LIMIT, nightlyReleases, sdkFromJson, sdkLinesFromIndex, sdkLinesFromReleases, sdkReleases, type Release, type Sdk, type SdkLine } from "@/components/sdk-builds";
import { cached } from "@/lib/cache";

// The SDK builds a native mod can pin, by Minecraft version, read while the site is built (the page's CSP lets the
// browser reach only the site itself): from the signed release index, or from the releases themselves without it.
const PAGES = 3;
const CONCURRENCY = 6;
const TIMEOUT = 20_000;

const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

async function readSdk(release: { commit: string; published: string }): Promise<Sdk | null> {
  try {
    const res = await fetch(`https://github.com/${GAME_REPO}/releases/download/sdk-${release.commit}/sdk.json`, { signal: AbortSignal.timeout(TIMEOUT) });
    if (!res.ok) throw new Error(`its sdk.json: ${res.status} ${res.statusText}`);
    return sdkFromJson(await res.json(), release);
  } catch (error) {
    console.warn(`WARNING: the mod generator leaves out sdk-${release.commit} (${reason(error)}).`);
    return null;
  }
}

async function linesFromReleases(): Promise<SdkLine[]> {
  const releases: Release[] = [];
  for (let page = 1; ; page++) {
    const res = await githubFetch(`/repos/${GAME_REPO}/releases?per_page=100&page=${page}`);
    if (!res.ok) throw new Error(`GitHub responded ${res.status} ${res.statusText}`);
    const batch: Release[] = await res.json();
    releases.push(...batch);
    if (batch.length < 100) break;
    if (page === PAGES) {
      console.warn(`WARNING: the mod generator read only the first ${releases.length} releases of ${GAME_REPO}; SDK builds after those are left out.`);
      break;
    }
  }

  const listed = sdkReleases(releases);
  if (listed.length > LIMIT) console.warn(`WARNING: the mod generator reads the newest ${LIMIT} of ${listed.length} SDK releases; the older ones are left out.`);
  const wanted = listed.slice(0, LIMIT);
  const sdks: Sdk[] = [];
  const queue = wanted.values();
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      for (const release of queue) {
        const sdk = await readSdk(release);
        if (sdk) sdks.push(sdk);
      }
    }),
  );

  const nightlies = nightlyReleases(releases).flatMap((r) => {
    if (COMMIT.test(r.target_commitish)) return [r.target_commitish];
    console.warn(`WARNING: the mod generator can't mark the SDK of ${r.tag_name}: its release targets ${r.target_commitish}, not a commit.`);
    return [];
  });
  return sdkLinesFromReleases(sdks, nightlies);
}

async function getSdkBuildsUncached(): Promise<SdkLine[] | null> {
  try {
    const index = await getReleaseIndex();
    if (!index) console.warn(`WARNING: no release index; the mod generator lists SDK builds from the releases of ${GAME_REPO} instead.`);
    for (const { game } of index?.lines ?? []) {
      const listed = index!.sdks.filter((s) => s.game === game).length;
      if (listed > LIMIT) console.warn(`WARNING: the mod generator offers ${LIMIT} of the ${listed} SDK builds for Minecraft ${game}; the older ones are left out.`);
    }
    const lines = index ? sdkLinesFromIndex(index) : await linesFromReleases();
    if (!lines.length) throw new Error("no usable SDK release");
    return lines;
  } catch (error) {
    // The build still passes: the generator page then offers content mods only.
    console.warn(`WARNING: couldn't list the SDK builds of ${GAME_REPO} (${reason(error)}); the mod generator will not offer native mods.`);
    return null;
  }
}
export const getSdkBuilds = cached("getSdkBuilds", getSdkBuildsUncached);
