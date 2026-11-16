import { GAME_URL } from "@/components/game-repo";

// Where the curated mod API issues live; code, commits and files are linked in Sunrise's own repository.
export const REPO = "arismoko/horizon";
export const BOARD_URL = `${GAME_URL}/issues`;

export const repoUrl = `https://github.com/${REPO}`;
export const commitUrl = (commit: string) => `${GAME_URL}/commit/${commit}`;
export const refUrl = (number: number) => `${repoUrl}/issues/${number}`;
export const shortCommit = (commit: string) => commit.slice(0, 12);

export function blobUrl(commit: string, path: string, line?: number): string {
  return `${GAME_URL}/blob/${commit}/${path}${line === undefined ? "" : `#L${line}`}`;
}

// Source paths show without the tree the page's rows mostly live in.
const ROOTS = ["crates/horizon-mod-vocab/src/", "docs/modding/src/"];

export function sourceLabel(path: string): string {
  const root = ROOTS.find((r) => path.startsWith(r));
  return root ? path.slice(root.length) : path;
}
