// What a release of sunrise-org/sunrise is, by its tag alone: titles and GitHub's pre-release flag prove nothing.

export type ReleaseKind = "stable" | "nightly" | "launcher" | "tools";

// A stable game release: the Minecraft version it plays, then its release number (26.3-0.1.0).
const STABLE_TAG = /^\d+\.\d+-(\d+\.\d+\.\d+)$/;
// The mod SDK (sdk-<commit>), the mod tool, the mixins tool and the release verifier.
const TOOL_TAG = /^(?:sdk-[0-9a-f]{40}$|mod-tool$|mixins-tool-|verifier@)/;

export function kindOf(tag: string): ReleaseKind {
  if (tag.startsWith("launcher@")) return "launcher";
  if (STABLE_TAG.test(tag)) return "stable";
  if (TOOL_TAG.test(tag)) return "tools";
  return "nightly";
}

/** A stable release's number (0.1.0 for 26.3-0.1.0), or null for any other tag. */
export const stableNumber = (tag: string) => STABLE_TAG.exec(tag)?.[1] ?? null;
