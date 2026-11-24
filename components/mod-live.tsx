"use client";

import Link from "@/components/link";
import { useEffect, useState } from "react";
import type { Messages } from "@/components/i18n";
import { format, rich } from "@/components/i18n-text";
import { ModSkeleton, ModView } from "@/components/mod-view";
import { getModRatings, getMods } from "@/components/mods-data";
import { KIND_NAMES, portsOf, ratingOf, type ModProject, type Rating } from "@/components/mods-logic";
import NotFound from "@/routes/not-found";

type Shown = { state: "loading" } | { state: "unreachable" } | { state: "missing" } | { state: "found"; p: ModProject; ports: ModProject[]; rating: Rating | null };

// The page for a mod listed since the last build: Caddy serves this file for a /mods/<slug> with no page of its own
// (scripts/caddyfile.mjs), and it reads the registry now. An address the registry doesn't have either gets the 404 page's text.
export function ModLive({ t, lostTitle }: { t: Messages["mods"]["live"]; lostTitle: string }) {
  const [shown, setShown] = useState<Shown>({ state: "loading" });
  useEffect(() => {
    const slug = window.location.pathname.split("/")[2] ?? "";
    void Promise.all([getMods(), getModRatings()]).then(([mods, ratings]) => {
      if (!mods) return setShown({ state: "unreachable" });
      const p = mods.find((m) => m.slug === slug);
      if (!p) {
        document.title = lostTitle;
        return setShown({ state: "missing" });
      }
      document.title = format(t.pageTitle, { name: p.name, kind: (KIND_NAMES[p.kind] ?? "Mod").toLowerCase() });
      setShown({ state: "found", p, ports: portsOf(mods, p.mod), rating: ratingOf(ratings, p.id) });
    });
  }, [t, lostTitle]);

  if (shown.state === "found") return <ModView p={shown.p} ports={shown.ports} rating={shown.rating} />;
  if (shown.state === "missing") return <NotFound />;
  if (shown.state === "unreachable")
    return (
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-6 pt-32 pb-24 sm:pt-40 lg:px-10">
        <h1 className="font-display text-[clamp(2.25rem,6vw,4rem)] leading-[1.04] font-semibold tracking-[-0.035em] text-foreground">
          {t.unreachable.title}
        </h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
          {rich(t.unreachable.body, {
            link: (text) => (
              <Link href="/mods" className="text-accent-ink underline underline-offset-4 hover:text-foreground">
                {text}
              </Link>
            ),
          })}
        </p>
      </main>
    );
  return <ModSkeleton />;
}
