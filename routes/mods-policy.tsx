import Link from "@/components/link";
import { markdown } from "@/components/docs-markdown";
import { DocsProse } from "@/components/docs-page-tools";
import { getModPolicy } from "@/components/mods-data";
import { DISCORD_URL } from "@/components/links";
import { pageMetadata } from "@/components/site";

export const metadata = pageMetadata({
  title: "Mod policy · Sunrise mods",
  description:
    "Who owns and answers for the projects in Sunrise's registry, what authors promise, and how to ask for a takedown.",
  path: "/mods/policy",
});

const REGISTRY = "https://github.com/sunrise-org/sunrise-mods";
const SOURCE = `${REGISTRY}/blob/main/MOD-POLICY.md`;

// The registry's text as the site shows it: its draft note said plainly, its own files linked on GitHub, and Discord linked directly.
function forSite(policy: string) {
  return policy
    .replace(/^#\s.*\n+/, "")
    .replace(/^>\s*\*\*Draft:[^\n]*\n+/m, "")
    .replace(/\]\((?!https?:|#|\/)([^)]+)\)/g, `](${REGISTRY}/blob/main/$1)`)
    .replace(/\[Discord\]\(https:\/\/playsunrise\.net\/?\)/g, `[Discord](${DISCORD_URL})`);
}
const LINK = "text-accent-ink underline decoration-accent-ink/40 underline-offset-4 transition-colors hover:text-foreground";

export default async function PolicyPage() {
  const policy = await getModPolicy();
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-3xl px-6 pt-32 pb-24 sm:pt-36 lg:px-10">
      <Link href="/mods" className="text-sm font-medium text-muted transition-colors hover:text-foreground">
        ← Every mod
      </Link>
      <h1 className="mt-5 font-display text-[clamp(2rem,5vw,3.25rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-foreground">Mod policy</h1>
      {policy && /\*\*Draft:/.test(policy) && (
        <p className="mt-4 text-sm text-muted">This policy is still being reviewed by the Sunrise team, and may change before it is final.</p>
      )}
      <div className="mt-8">
        {policy ? (
          <DocsProse html={markdown(forSite(policy))} />
        ) : (
          <p className="text-lg text-muted">
            Read it in the registry:{" "}
            <a href={SOURCE} className={LINK}>
              MOD-POLICY.md
            </a>
            .
          </p>
        )}
      </div>
      <p className="mt-10 text-sm leading-relaxed text-muted">
        The source of this page:{" "}
        <a href={SOURCE} className={LINK}>
          MOD-POLICY.md
        </a>
        . To ask for a takedown:{" "}
        <a href="https://github.com/sunrise-org/sunrise-mods/issues/new?template=takedown.yml" className={LINK}>
          the takedown form
        </a>
        , or privately through the Sunrise team on{" "}
        <a href={DISCORD_URL} className={LINK}>
          Discord
        </a>
        .
      </p>
    </main>
  );
}
