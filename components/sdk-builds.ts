// Which builds a native mod can pin, from the game's release list: the rolling `nightly` release, which `sdk.json` ties
// to one commit, and an `sdk-<commit>` release per build.
export type SdkBuild = { commit: string; short: string; date: string; nightly: boolean };
export type Release = { tag_name: string; draft: boolean; published_at: string | null };

export const COMMIT = /^[0-9a-f]{40}$/;
const LIMIT = 25;

export function sdkBuilds(releases: Release[], nightly: { commit: string; date: string }): SdkBuild[] {
  const builds: SdkBuild[] = [{ commit: nightly.commit, short: nightly.commit.slice(0, 7), date: nightly.date, nightly: true }];
  const tagged = releases
    .filter((r) => !r.draft && r.published_at && r.tag_name.startsWith("sdk-") && COMMIT.test(r.tag_name.slice(4)) && r.tag_name.slice(4) !== nightly.commit)
    .sort((a, b) => b.published_at!.localeCompare(a.published_at!));
  for (const r of tagged.slice(0, LIMIT - 1)) {
    const commit = r.tag_name.slice(4);
    builds.push({ commit, short: commit.slice(0, 7), date: r.published_at!.slice(0, 10), nightly: false });
  }
  return builds;
}
