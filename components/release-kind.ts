// What a release of sunrise-org/sunrise is, by its tag alone: titles and GitHub's pre-release flag prove nothing.

export type ReleaseKind = "stable" | "nightly" | "dev" | "launcher" | "tools";

// The release that carries the signed release index (components/release-index.ts): metadata, never listed.
export const INDEX_TAG = "release-index";

const GAME = String.raw`\d+\.\d+(?:\.\d+)?`;
const DAY = String.raw`\d{4}-\d{2}-\d{2}`;
// A stable game release: the Minecraft version it plays, then its release number (26.3-0.1.0).
const STABLE_TAG = new RegExp(String.raw`^(${GAME})-(\d+\.\d+\.\d+)$`);
// The rolling Nightly of a Minecraft line and its dated copies; Dev builds name their day and commit.
const NIGHTLY_TAG = new RegExp(`^nightly(?:-(${GAME}))?(?:-${DAY})?$`);
const DEV_TAG = new RegExp(`^dev(?:-(${GAME}))?-${DAY}-[0-9a-f]{7}$`);
// The Minecraft version of the Nightly and Dev tags that don't name one.
const UNVERSIONED_GAME = "26.3";
// The mod SDK (sdk-<commit>), the mod tool, the mixins tool and the release verifier.
const TOOL_TAG = /^(?:sdk-[0-9a-f]{40}$|mod-tool$|mixins-tool-|verifier@)/;

/** A tag's kind, or null for a tag that is none of the repository's releases. */
export function kindOf(tag: string): ReleaseKind | null {
  if (tag.startsWith("launcher@")) return "launcher";
  if (STABLE_TAG.test(tag)) return "stable";
  if (NIGHTLY_TAG.test(tag)) return "nightly";
  if (DEV_TAG.test(tag)) return "dev";
  if (TOOL_TAG.test(tag)) return "tools";
  return null;
}

/** A stable release's number (0.1.0 for 26.3-0.1.0), or null for any other tag. */
export const stableNumber = (tag: string) => STABLE_TAG.exec(tag)?.[2] ?? null;

/** The Minecraft version a game release plays, or null for any other tag. */
export function gameOf(tag: string): string | null {
  const stable = STABLE_TAG.exec(tag);
  if (stable) return stable[1];
  const rolling = NIGHTLY_TAG.exec(tag) ?? DEV_TAG.exec(tag);
  return rolling ? (rolling[1] ?? UNVERSIONED_GAME) : null;
}
