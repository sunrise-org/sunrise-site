"use client";

import Link from "@/components/link";
import { useEffect, useState } from "react";
import { ModSkeleton, ModView } from "@/components/mod-view";
import { getModRatings, getMods } from "@/components/mods-data";
import { KIND_NAMES, ratingOf, type ModProject, type Rating } from "@/components/mods-logic";
import NotFound from "@/routes/not-found";

type Shown = { state: "loading" } | { state: "unreachable" } | { state: "missing" } | { state: "found"; p: ModProject; rating: Rating | null };

// The page for a mod listed since the last build: Caddy serves this file for a /mods/<id> with no page of its own
// (scripts/caddyfile.mjs), and it reads the registry now. An id the registry doesn't have either gets the 404 page's text.
export function ModLive() {
  const [shown, setShown] = useState<Shown>({ state: "loading" });
  useEffect(() => {
    const id = decodeURIComponent(window.location.pathname.split("/")[2] ?? "");
    void Promise.all([getMods(), getModRatings()]).then(([mods, ratings]) => {
      if (!mods) return setShown({ state: "unreachable" });
      const p = mods.find((m) => m.id === id);
      if (!p) {
        document.title = "A little lost? | Sunrise";
        return setShown({ state: "missing" });
      }
      document.title = `${p.name}: ${(KIND_NAMES[p.kind] ?? "Mod").toLowerCase()} for Sunrise`;
      setShown({ state: "found", p, rating: ratingOf(ratings, p.id) });
    });
  }, []);

  if (shown.state === "found") return <ModView p={shown.p} rating={shown.rating} />;
  if (shown.state === "missing") return <NotFound />;
  if (shown.state === "unreachable")
    return (
      <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-6 pt-32 pb-24 sm:pt-40 lg:px-10">
        <h1 className="font-display text-[clamp(2.25rem,6vw,4rem)] leading-[1.04] font-semibold tracking-[-0.035em] text-foreground">
          The mod registry didn&apos;t answer
        </h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
          This mod&apos;s page reads the registry, which couldn&apos;t be reached just now. Try again in a moment, or{" "}
          <Link href="/mods" className="text-accent-ink underline underline-offset-4 hover:text-foreground">
            see every mod
          </Link>
          .
        </p>
      </main>
    );
  return <ModSkeleton />;
}
