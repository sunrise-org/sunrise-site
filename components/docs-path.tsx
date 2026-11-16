import Link from "@/components/link";
import { PixelCritter } from "@/components/pixel-critter";

// The docs home's two learning paths, in the order a newcomer reads them; each title is its page's own title.
const TRACKS = [
  {
    id: "play",
    title: "Play",
    lead: "From nothing installed to a world with friends and mods.",
    steps: [
      { href: "/docs/install", title: "Install and first launch", note: "A few minutes, with your own copy of Java Edition." },
      { href: "/docs/settings", title: "Settings worth knowing", note: "Graphics, distant terrain, resource packs and controllers." },
      { href: "/docs/multiplayer", title: "Multiplayer", note: "Play from your own world, your network or a server." },
      { href: "/docs/mods", title: "Mods and data packs", note: "What runs today: Sunrise mods and data packs." },
    ],
  },
  {
    id: "mod",
    title: "Make a mod",
    lead: "From an empty folder to a mod other people can install.",
    steps: [
      { href: "/docs/make-a-mod", title: "Make a mod: quickstart", note: "Install the mod tool and pack your first .hmod." },
      { href: "/docs/how-mods-work", title: "How a mod works", note: "One file, ids, registries and when each part runs." },
      { href: "/docs/build-your-first-block", title: "Build your first block", note: "A glowing block, crafted and mined, with no code." },
      { href: "/docs/mod-code", title: "Add code to your mod", note: "A Rust hook that greets each player who joins." },
      { href: "/docs/recipes", title: "Modding recipes", note: "Short answers for blocks, items, entities and more." },
      { href: "/docs/test-a-mod", title: "Test a mod", note: "The file checker, your unit tests, then the game." },
      { href: "/docs/publish-a-mod", title: "Publish a mod", note: "Send it to the mod registry for review." },
    ],
  },
] as const;

const MORE = [
  { href: "/docs/modding", title: "The modding book" },
  { href: "/docs/hosting", title: "Host a server" },
  { href: "/docs/apis", title: "APIs at a glance" },
  { href: "/docs/troubleshooting", title: "Logs, crashes and bug reports" },
] as const;

export function DocsPath() {
  return (
    <section className="mt-10" aria-labelledby="docs-path">
      <h2 id="docs-path" className="scroll-mt-28 font-display text-2xl font-semibold text-foreground">
        Pick where to start
      </h2>
      <div className="relative mt-12 grid gap-4 md:grid-cols-2">
        <PixelCritter kind="crab" seed={11} scale={2.5} className="absolute right-5 bottom-[calc(100%-3px)]" />
        {TRACKS.map((track) => (
          <div key={track.id} className="rounded-2xl border border-line bg-surface p-6">
            <h3 className="font-display text-xl font-semibold text-foreground">{track.title}</h3>
            <p className="mt-1 text-[15px] text-muted">{track.lead}</p>
            <ol className="mt-5 space-y-1">
              {track.steps.map((step, i) => (
                <li key={step.href}>
                  <Link href={step.href} className="group -mx-2 flex gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-white/[0.04]">
                    <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border border-line font-mono text-xs text-accent-ink">
                      {i + 1}
                    </span>
                    <span>
                      <span className="block font-medium text-foreground group-hover:text-accent-ink">{step.title}</span>
                      <span className="block text-sm text-muted">{step.note}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </div>
      <p className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
        <span>Also:</span>
        {MORE.map((m) => (
          <Link key={m.href} href={m.href} className="text-accent-ink underline decoration-accent/40 underline-offset-4">
            {m.title}
          </Link>
        ))}
      </p>
    </section>
  );
}
