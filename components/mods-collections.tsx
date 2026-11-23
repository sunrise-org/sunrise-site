"use client";

import Link from "@/components/link";
import { useEffect, useId, useState } from "react";
import type { Messages } from "@/components/i18n";
import { format } from "@/components/i18n-text";
import { ChevronDownIcon } from "@/components/icons";
import { collectionAnchor, type ModCollection, type ModSummary } from "@/components/mods-logic";
import { ModIcon } from "@/components/mods-ui";

type T = Messages["mods"]["list"]["collections"];

/** One registry collection as a card: its icon, name and summary, and a button that opens the list of its mods. */
export function CollectionCard({ collection, members, t }: { collection: ModCollection; members: ModSummary[]; t: T }) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  const anchor = collectionAnchor(collection.id);
  // A member's "Part of" tag links here (/mods#collection-<id>): the card it names opens, and is scrolled to in case
  // it came with the live index, after the browser looked for the anchor.
  useEffect(() => {
    const openIfNamed = () => {
      if (window.location.hash !== `#${anchor}`) return;
      setOpen(true);
      document.getElementById(anchor)?.scrollIntoView();
    };
    openIfNamed();
    window.addEventListener("hashchange", openIfNamed);
    return () => window.removeEventListener("hashchange", openIfNamed);
  }, [anchor]);
  return (
    <div id={anchor} className="scroll-mt-28 rounded-2xl border border-line/60 bg-surface transition-colors hover:border-accent/50">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen(!open)}
        className="grid w-full grid-cols-[4rem_minmax(0,1fr)_auto] items-center gap-x-4 rounded-2xl p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-accent sm:p-5"
      >
        <ModIcon id={collection.id} icon={collection.icon} size={64} className="rounded-2xl" />
        <span className="min-w-0">
          <span className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-[17px] font-semibold text-foreground">{collection.name}</span>
            <span className="text-[13px] text-muted tabular-nums">{members.length === 1 ? t.one : format(t.many, { n: members.length })}</span>
          </span>
          {collection.summary && <span className="mt-1 block text-[14px] leading-snug text-muted">{collection.summary}</span>}
        </span>
        <ChevronDownIcon aria-hidden className={`size-5 text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      <div id={panel} hidden={!open}>
        <ul className="grid gap-2 border-t border-line/60 p-3 sm:grid-cols-2 sm:p-4">
          {members.map((m) => (
            <li key={m.id} className="min-w-0">
              <Link
                href={`/mods/${m.slug}`}
                className="flex items-center gap-3 rounded-xl p-2 outline-none transition-colors hover:bg-lavender focus-visible:ring-2 focus-visible:ring-accent"
              >
                <ModIcon id={m.id} icon={m.icon} size={40} />
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-medium text-foreground">{m.name}</span>
                  {m.summary && <span className="block truncate text-[13px] text-muted">{m.summary}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
