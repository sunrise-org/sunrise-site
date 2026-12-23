import { useEffect, useState } from "react";
import { badgeIds, getLauncherRelease, getReleases, launcherBuild, type LauncherBuild, type Release } from "@/components/github-releases";
import { getCollections, getModRatings, getMods } from "@/components/mods-data";
import { summarize, type ModCollection, type ModSummary, type Ratings } from "@/components/mods-logic";

// The prerendered value first, so hydration matches the page; then what the site service has now, if it answers.
export function useLive<T>(initial: T, load: () => Promise<T | null>): T {
  const [value, setValue] = useState(initial);
  useEffect(() => {
    let current = true;
    load()
      .then((fresh) => {
        if (current && fresh !== null && JSON.stringify(fresh) !== JSON.stringify(initial)) setValue(fresh);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [initial, load]);
  return value;
}

// The loaders below run in the browser against the site service; each is read once per page however many islands ask.
export const liveReleases = (): Promise<Release[] | null> => getReleases();

export async function liveReleaseIds(): Promise<number[] | null> {
  const releases = await getReleases();
  return releases && badgeIds(releases);
}

export const liveLauncher = async (): Promise<LauncherBuild | null> => launcherBuild(await getLauncherRelease());

export const liveMods = async (): Promise<ModSummary[] | null> => (await getMods())?.map(summarize) ?? null;

export const liveRatings = (): Promise<Ratings | null> => getModRatings();

export const liveCollections = async (): Promise<ModCollection[] | null> => (await getMods()) && (await getCollections());
