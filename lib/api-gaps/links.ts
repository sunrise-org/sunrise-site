import { GAME_REPO, GAME_URL } from "@/components/game-repo";

// Sunrise's repository: the page reads main's commit, tree and files from it, and links them there.
export const REPO = GAME_REPO;
// The curated rows' issue and pull request numbers are arismoko/horizon's, where they were filed before development moved.
export const ISSUES_REPO = "arismoko/horizon";
export const BOARD_URL = `${GAME_URL}/issues`;

export const commitUrl = (commit: string) => `${GAME_URL}/commit/${commit}`;
export const refUrl = (number: number) => `https://github.com/${ISSUES_REPO}/issues/${number}`;
export const shortCommit = (commit: string) => commit.slice(0, 12);

export function blobUrl(commit: string, path: string, line?: number): string {
  return `${GAME_URL}/blob/${commit}/${path}${line === undefined ? "" : `#L${line}`}`;
}

// Source paths show without the tree the page's rows mostly live in.
const ROOTS = ["crates/sunrise-mod-vocab/src/", "docs/modding/src/"];

export function sourceLabel(path: string): string {
  const root = ROOTS.find((r) => path.startsWith(r));
  return root ? path.slice(root.length) : path;
}
