// The game's repository and the branch the site reads its README, docs, roadmap, links and tokens from.
export const GAME_REPO = process.env.GAME_REPO?.trim() || "sunrise-org/sunrise";
export const GAME_REF = process.env.GAME_REF?.trim() || "main";
export const GAME_URL = `https://github.com/${GAME_REPO}`;
export const ISSUES_URL = `${GAME_URL}/issues`;
// Licence links follow current main even when a build pins its data to another ref.
export const GAME_LICENSE_URL = `${GAME_URL}/blob/main/LICENSE`;
export const gameBlob = (path: string) => `${GAME_URL}/blob/${GAME_REF}/${path}`;
