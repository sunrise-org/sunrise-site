import { GAME_REPO } from "@/components/game-repo";
import { githubFetch } from "@/components/github-api";
import { cached } from "@/lib/cache";
import { COMMIT, sdkBuilds, type Release, type SdkBuild } from "@/components/sdk-builds";

// The SDK builds a native mod can pin, read from the game's releases while the site is built (the page's CSP lets the
// browser reach only the site itself): the rolling `nightly` release, which `sdk.json` ties to one commit, and an
// `sdk-<commit>` release per build (components/sdk-builds.ts). The first is the build `new --template native` pins.
const PAGES = 3;

async function getSdkBuildsUncached(): Promise<SdkBuild[] | null> {
  try {
    const index = await fetch(`https://github.com/${GAME_REPO}/releases/download/nightly/sdk.json`, { signal: AbortSignal.timeout(20_000) });
    if (!index.ok) throw new Error(`the nightly's sdk.json: ${index.status} ${index.statusText}`);
    const { build } = (await index.json()) as { build: { commit: string; date: string } };
    if (!COMMIT.test(build.commit) || !/^\d{4}-\d{2}-\d{2}$/.test(build.date)) throw new Error("the nightly's sdk.json names no build");
    const releases: Release[] = [];
    for (let page = 1; page <= PAGES; page++) {
      const res = await githubFetch(`/repos/${GAME_REPO}/releases?per_page=100&page=${page}`);
      if (!res.ok) throw new Error(`GitHub responded ${res.status} ${res.statusText}`);
      const batch: Release[] = await res.json();
      releases.push(...batch);
      if (batch.length < 100) break;
    }
    return sdkBuilds(releases, build);
  } catch (error) {
    // The build still passes: the generator page then offers content mods only.
    console.warn(`WARNING: couldn't list the SDK builds of ${GAME_REPO} (${error instanceof Error ? error.message : error}); the mod generator will not offer native mods.`);
    return null;
  }
}
export const getSdkBuilds = cached("getSdkBuilds", getSdkBuildsUncached);
