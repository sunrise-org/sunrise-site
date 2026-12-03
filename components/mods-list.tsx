"use client";

import Image from "@/components/image";
import Link from "@/components/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { Locale, Messages } from "@/components/i18n";
import { format, localePath } from "@/components/i18n-text";
import { ChevronDownIcon, GitHubIcon, SearchIcon } from "@/components/icons";
import { ThemedSelect } from "@/components/themed-select";
import {
  CATEGORIES,
  KINDS,
  SORTS,
  sortsFor,
  GENERATOR_URL,
  SUBMIT_URL,
  categoryLabel,
  collectionAnchor,
  collectionsByMember,
  matches,
  ratingOf,
  sorted,
  withPortGroups,
  type ModCollection,
  type ModSummary,
  type Ratings,
  type Sort,
} from "@/components/mods-logic";
import { CollectionCard } from "@/components/mods-collections";
import { ModIcon, Stars } from "@/components/mods-ui";
import { liveCollections, liveMods, liveRatings, useLive } from "@/lib/live";

const SEGMENT = "min-h-8 max-w-full rounded-md px-3 py-1 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent";
const segment = (on: boolean) => `${SEGMENT} ${on ? "bg-sky-surface text-foreground" : "text-muted hover:text-foreground"}`;
const RAIL_ITEM =
  "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[14px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent";
const railItem = (on: boolean) => `${RAIL_ITEM} ${on ? "bg-lavender text-accent-ink" : "text-muted hover:bg-sky-surface hover:text-foreground"}`;
// A card is one link stretched over it (the name's ::after), so a "Part of" tag inside can be a link of its own.
const CARD =
  "group relative rounded-2xl border border-line/60 bg-surface transition duration-150 hover:-translate-y-0.5 hover:border-accent/50 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-accent";
const STRETCHED = "outline-none after:absolute after:inset-0 after:rounded-2xl";

const VIEWS = ["list", "grid", "gallery"] as const;
type View = (typeof VIEWS)[number];
const VIEW_KEY = "sunrise.mods.view";
function savedView(): View {
  try {
    const v = window.localStorage.getItem(VIEW_KEY);
    return VIEWS.includes(v as View) ? (v as View) : "list";
  } catch {
    return "list";
  }
}

function RailHeading({ children }: { children: ReactNode }) {
  return <h2 className="mt-5 mb-1.5 px-2.5 text-[11px] font-semibold tracking-[0.08em] text-muted uppercase first:mt-0">{children}</h2>;
}

function ViewIcon({ view }: { view: View }) {
  const cells =
    view === "list"
      ? [
          [1, 2, 14, 3],
          [1, 7, 14, 3],
          [1, 12, 14, 3],
        ]
      : view === "grid"
        ? [
            [1, 1, 6, 6],
            [9, 1, 6, 6],
            [1, 9, 6, 6],
            [9, 9, 6, 6],
          ]
        : [
            [1, 1, 14, 9],
            [1, 12, 6, 3],
            [9, 12, 6, 3],
          ];
  return (
    <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
      {cells.map(([x, y, w, h]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width={w} height={h} rx={1} fill="currentColor" />
      ))}
    </svg>
  );
}

const isKind = (k: string | null): k is string => k === "all" || KINDS.some(([value]) => value === k);
const isSort = (s: string | null): s is Sort => SORTS.some(([value]) => value === s);

// The filters live in the address (?kind=…&category=…&q=…&sort=…) so a filtered list can be shared. The page is
// prerendered, so they are read after the first render rather than through useSearchParams.
function fromAddress() {
  const q = new URLSearchParams(window.location.search);
  const kind = isKind(q.get("kind")) ? q.get("kind")! : "all";
  const category = q.get("category") ?? "";
  return {
    kind,
    // "All" takes any kind's category, as its rail lists them.
    category: (kind === "all" ? Object.values(CATEGORIES).some((list) => list.includes(category)) : CATEGORIES[kind]?.includes(category)) ? category : "",
    text: q.get("q") ?? "",
    order: isSort(q.get("sort")) ? (q.get("sort") as Sort) : "updated",
  };
}

function toAddress(kind: string, category: string, text: string, order: Sort) {
  const q = new URLSearchParams();
  if (kind !== "all") q.set("kind", kind);
  if (category) q.set("category", category);
  if (text.trim()) q.set("q", text.trim());
  if (order !== "updated") q.set("sort", order);
  const search = q.toString();
  const url = `${window.location.pathname}${search ? `?${search}` : ""}${window.location.hash}`;
  if (url !== `${window.location.pathname}${window.location.search}${window.location.hash}`) window.history.replaceState(window.history.state, "", url);
}

type T = Messages["mods"]["list"];

export function ModsList({
  projects: listed,
  ratings: rated,
  collections: listedCollections,
  t,
  locale,
  numberLocale,
}: {
  projects: ModSummary[];
  ratings: Ratings | null;
  collections: ModCollection[];
  t: T;
  locale: Locale;
  numberLocale: string;
}) {
  const every = useLive(listed, liveMods);
  // One card per mod: the projects that are ports of the same mod share one.
  const projects = useMemo(() => withPortGroups(every), [every]);
  const ratings = useLive(rated, liveRatings);
  const collections = useLive(listedCollections, liveCollections);
  const comma = numberLocale !== "en-US";
  const kindName = (kind: string) => t.kindNames[kind as keyof T["kindNames"]] as string | undefined;
  const label = (slug: string) => t.categories[slug as keyof T["categories"]] ?? categoryLabel(slug);
  const [kind, setKind] = useState("all");
  const [category, setCategory] = useState("");
  const [text, setText] = useState("");
  const [picked, setOrder] = useState<Sort>("updated");
  // "Best rated" is offered only once ratings are open. A stale ?sort=rating stays in the address but sorts as the default
  // until they open (the address is only rewritten when the visitor picks another sort).
  const sorts = sortsFor(ratings);
  const order: Sort = sorts.some(([value]) => value === picked) ? picked : "updated";
  const [view, setView] = useState<View>("list");
  const [read, setRead] = useState(false);
  useEffect(() => {
    const f = fromAddress();
    /* eslint-disable react-hooks/set-state-in-effect -- the address is only readable in the browser */
    setKind(f.kind);
    setCategory(f.category);
    setText(f.text);
    setOrder(f.order);
    setView(savedView());
    setRead(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);
  useEffect(() => {
    if (read) toAddress(kind, category, text, picked);
  }, [read, kind, category, text, picked]);
  const pickKind = (k: string) => {
    setKind(k);
    if (k !== "all" && !CATEGORIES[k]?.includes(category)) setCategory("");
  };
  const matching = useMemo(
    () =>
      sorted(
        projects.filter((p) => matches(p, kind, text, category)),
        order,
        ratings,
      ),
    [projects, kind, text, category, order, ratings],
  );
  // On the unfiltered "All" view a collection's card stands for its mods (its library mod included), so they aren't
  // listed again; with a search or filter they are, each tagged with the collections it is part of.
  const unfiltered = kind === "all" && !category && !text.trim();
  const partOf = useMemo(() => collectionsByMember(collections), [collections]);
  // A port that is in a collection goes with it, and the mod's other ports stay listed.
  const shown = useMemo(
    () =>
      unfiltered
        ? sorted(
            withPortGroups(every.filter((p) => !partOf.has(p.id))),
            order,
            ratings,
          )
        : matching,
    [unfiltered, every, matching, partOf, order, ratings],
  );
  // Collections show on the unfiltered "All" view, or when the search matches the collection or one of its mods.
  const byId = useMemo(() => new Map(every.map((p) => [p.id, p])), [every]);
  const shownCollections = useMemo(() => {
    if (kind !== "all" || category) return [];
    const words = text.toLowerCase().split(/\s+/).filter(Boolean);
    return collections
      .map((c) => ({ c, members: c.members.flatMap((id) => byId.get(id) ?? []) }))
      .filter(({ c, members }) => {
        if (!members.length) return false;
        const hay = `${c.id} ${c.name} ${c.summary}`.toLowerCase();
        return words.every((w) => hay.includes(w)) || members.some((m) => matches(m, "all", text));
      });
  }, [collections, byId, kind, category, text]);
  const tally = useMemo(() => {
    // By project, not by card: a mod's ports may be of both mod kinds.
    const t: Record<string, number> = { all: every.length };
    for (const p of every) t[p.kind] = (t[p.kind] ?? 0) + 1;
    return t;
  }, [every]);
  const inCategory = useMemo(() => {
    const t: Record<string, number> = {};
    for (const p of every) if (kind === "all" || p.kind === kind) for (const c of p.categories) t[c] = (t[c] ?? 0) + 1;
    return t;
  }, [every, kind]);
  // A kind lists its own categories; "All" lists the ones its projects use.
  // The picked one stays listed even when no project uses it, so it can be turned off.
  const categories = kind === "all" ? [...new Set([...Object.keys(inCategory), ...(category ? [category] : [])])].sort() : (CATEGORIES[kind] ?? []);
  const pickView = (v: View) => {
    setView(v);
    try {
      window.localStorage.setItem(VIEW_KEY, v);
    } catch {
      // A private window: the view is kept for this visit only.
    }
  };
  const date = (d: string) =>
    d
      ? format(t.updatedOn, {
          date: new Date(`${d}T00:00:00Z`).toLocaleDateString(numberLocale, {
            day: "numeric",
            month: "short",
            year: "numeric",
            timeZone: "UTC",
          }),
        })
      : "";

  const creatorLinks = (
    <div className="mt-5 border-t border-line pt-4">
      <RailHeading>{t.creators}</RailHeading>
      {[
        ["/docs/modding", t.make],
        ["/mods/mine", t.mine],
        ["/account", t.account],
        ["/mods/policy", t.policy],
      ].map(([href, label]) => (
        <Link key={href} href={href} className={railItem(false)}>
          {label}
          <span aria-hidden>→</span>
        </Link>
      ))}
    </div>
  );

  const filters = (
    <>
      <RailHeading>{t.kindGroup}</RailHeading>
      <div role="group" aria-label={t.kindGroup}>
        {[["all", t.all] as const, ...KINDS.map(([value]) => [value, t.kinds[value]] as const)].map(([value, label]) => (
          <button key={value} type="button" aria-pressed={kind === value} onClick={() => pickKind(value)} className={railItem(kind === value)}>
            <span className="min-w-0 truncate">{label}</span>
            <span className="tabular-nums opacity-60">{tally[value] ?? 0}</span>
          </button>
        ))}
      </div>
      {categories.length > 0 && (
        <>
          <RailHeading>{t.category}</RailHeading>
          <div role="group" aria-label={t.category}>
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={category === c}
                onClick={() => setCategory(category === c ? "" : c)}
                className={railItem(category === c)}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span aria-hidden className={`size-3.5 shrink-0 rounded-[4px] border ${category === c ? "border-accent bg-accent" : "border-muted/70"}`} />
                  <span className="truncate">{label(c)}</span>
                </span>
                <span className="tabular-nums opacity-60">{inCategory[c] ?? 0}</span>
              </button>
            ))}
          </div>
        </>
      )}
      {creatorLinks}
    </>
  );

  const meta = (p: ModSummary) => {
    // A card of ports shows no stars: each port has its own rating, on its own page.
    const rating = p.ports ? null : ratingOf(ratings, p.id);
    return (
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
        {rating && (
          // Raised above the card's link overlay so its tooltip shows, and a link itself so a click on it still opens the mod.
          <Link href={`/mods/${p.slug}`} tabIndex={-1} className="relative z-10">
            <Stars rating={rating} className="text-muted" t={t.stars} comma={comma} />
          </Link>
        )}
        {p.updated && <span>{date(p.updated)}</span>}
      </span>
    );
  };
  const chips = (p: ModSummary) => (
    <span className="flex flex-wrap gap-1.5">
      {[...new Set((p.ports ?? [p]).map((port) => port.kind))].map((k) => (
        <span key={k} className="inline-flex h-6 items-center gap-1.5 rounded-md bg-lavender px-2 text-[12px] font-medium text-foreground">
          <span aria-hidden className="size-1.5 rounded-[1px] bg-neon" />
          {kindName(k) ?? k}
        </span>
      ))}
      {p.categories.slice(0, 3).map((c) => (
        <span key={c} className="inline-flex h-6 items-center rounded-md bg-accent/12 px-2 text-[12px] font-medium text-accent-ink">
          {label(c)}
        </span>
      ))}
      {!unfiltered &&
        // On a card of ports, only a collection that holds every one of them.
        partOf
          .get(p.id)
          ?.filter((c) => !p.ports || p.ports.every((port) => c.members.includes(port.id)))
          .map((c) => (
          <Link
            key={c.id}
            href={localePath(locale, `/mods#${collectionAnchor(c.id)}`)}
            className="relative z-10 inline-flex h-6 items-center rounded-md border border-line px-2 text-[12px] font-medium text-muted transition-colors outline-none hover:border-accent/50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent"
          >
            {format(t.collections.partOf, { name: c.name })}
          </Link>
        ))}
    </span>
  );
  const by = (p: ModSummary) => (p.authors.length ? `${p.authors[0]}${p.authors.length > 1 ? ` +${p.authors.length - 1}` : ""}` : "");
  // A mod with several ports: each by its publisher's repository, with its newest version and a link to its own page.
  const ports = (p: ModSummary) =>
    p.ports && (
      <span className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[13px] text-muted">
        <span>{format(t.ports, { n: p.ports.length })}</span>
        {p.ports.map((port) => (
          <Link
            key={port.id}
            href={`/mods/${port.slug}`}
            className="relative z-10 inline-flex h-6 max-w-full items-center gap-1.5 rounded-md border border-line px-2 font-medium text-foreground transition-colors outline-none hover:border-accent/50 focus-visible:ring-2 focus-visible:ring-accent"
          >
            <span className="truncate">{port.repository}</span>
            <span className="text-muted tabular-nums">{port.version}</span>
          </Link>
        ))}
      </span>
    );

  return (
    <div>
      <div className="relative isolate overflow-hidden rounded-3xl border border-line/60 bg-surface px-6 py-7 sm:px-8 sm:py-9">
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(120%_140%_at_90%_130%,rgba(236,139,94,0.32),transparent_60%),radial-gradient(70%_120%_at_0%_-30%,rgba(217,99,122,0.18),transparent_60%)]"
        />
        <h2 className="font-display text-[clamp(1.9rem,4vw,2.6rem)] leading-tight font-semibold tracking-[-0.03em] text-foreground">{t.heroTitle}</h2>
        <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-muted">{t.heroBody}</p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <label className="flex h-12 w-full items-center gap-2.5 rounded-xl border border-line bg-background/70 px-4 transition-colors focus-within:ring-2 focus-within:ring-accent">
            <SearchIcon className="size-4 shrink-0 text-muted" />
            <input
              type="search"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={format(t.search, { n: projects.length })}
              aria-label={t.searchLabel}
              autoComplete="off"
              spellCheck={false}
              className="h-full w-full min-w-0 bg-transparent text-[15px] text-foreground outline-none placeholder:text-muted"
            />
          </label>
          <Link
            href="/account"
            className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-lavender px-5 text-[15px] font-medium text-foreground transition-colors outline-none hover:bg-sky-surface focus-visible:ring-2 focus-visible:ring-accent"
          >
            <GitHubIcon className="size-4" />
            {t.account}
          </Link>
          <Link
            href={GENERATOR_URL}
            className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-lavender px-5 text-[15px] font-medium text-foreground transition-colors outline-none hover:bg-sky-surface focus-visible:ring-2 focus-visible:ring-accent"
          >
            {t.create}
          </Link>
          <Link
            href={SUBMIT_URL}
            className="inline-flex h-12 shrink-0 items-center justify-center rounded-xl bg-brand px-5 text-[15px] font-medium text-white transition-colors outline-none hover:bg-brand-hover focus-visible:ring-2 focus-visible:ring-accent"
          >
            {t.submit}
          </Link>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="hidden self-start rounded-2xl border border-line/60 bg-surface p-3 lg:sticky lg:top-24 lg:block">{filters}</aside>
        <details className="group rounded-2xl border border-line/60 bg-surface p-3 lg:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between px-2.5 py-1 text-[15px] font-medium text-foreground [&::-webkit-details-marker]:hidden">
            {t.filters}
            <ChevronDownIcon className="size-4 text-muted transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-3">{filters}</div>
        </details>

        <section className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-muted" aria-live="polite">
              {matching.length === projects.length
                ? format(t.count, { n: projects.length })
                : format(t.countOf, {
                    shown: matching.length,
                    n: projects.length,
                  })}
            </p>
            <div className="ml-auto flex items-center gap-2 text-sm text-muted">
              <span id="mods-sort-label">{t.sortLabel}</span>
              <div className="w-48">
                <ThemedSelect
                  size="sm"
                  labelledBy="mods-sort-label"
                  value={order}
                  options={sorts.map(([value]) => ({ value, label: t.sorts[value] }))}
                  onChange={(v) => setOrder(v as Sort)}
                />
              </div>
            </div>
            <div role="group" aria-label={t.views.group} className="flex rounded-lg bg-surface p-1">
              {VIEWS.map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={view === v}
                  onClick={() => pickView(v)}
                  title={t.views[v]}
                  className={`${segment(view === v)} inline-flex items-center gap-1.5`}
                >
                  <ViewIcon view={v} />
                  <span className="sr-only sm:not-sr-only">{t.views[v]}</span>
                </button>
              ))}
            </div>
          </div>

          {shownCollections.length > 0 && (
            <section aria-label={t.collections.heading} className="mt-3 grid gap-3">
              {shownCollections.map(({ c, members }) => (
                <CollectionCard key={c.id} collection={c} members={members} t={t.collections} />
              ))}
            </section>
          )}

          {shown.length === 0 && shownCollections.length > 0 ? null : shown.length === 0 ? (
            <div className="mt-3 rounded-2xl bg-surface px-5 py-10 text-center">
              <p className="text-[15px] text-muted">
                {text.trim()
                  ? format(t.noMatch, {
                      query: text.trim(),
                      inKind:
                        kind !== "all"
                          ? format(t.inKind, {
                              kind: (t.kinds[kind as keyof T["kinds"]] ?? kind).toLowerCase(),
                            })
                          : "",
                      inCategory: category
                        ? format(t.inCategory, {
                            category: label(category).toLowerCase(),
                          })
                        : "",
                    })
                  : category
                    ? format(t.noneInCategory, {
                        kind: kindName(kind)?.toLowerCase() ?? t.project,
                        category: label(category).toLowerCase(),
                      })
                    : t.nothing}
              </p>
              <Link href={SUBMIT_URL} className="mt-3 inline-flex text-sm font-medium text-accent-ink underline underline-offset-4 hover:text-foreground">
                {t.submit}
              </Link>
            </div>
          ) : view === "list" ? (
            <ul className="mt-3 grid gap-3">
              {shown.map((p) => (
                <li key={p.id}>
                  <div className={`${CARD} grid grid-cols-[4rem_minmax(0,1fr)] gap-x-4 gap-y-2 p-4 sm:p-5`}>
                    <ModIcon id={p.id} icon={p.icon} size={64} className="rounded-2xl" />
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-baseline gap-x-2">
                        <Link href={`/mods/${p.slug}`} className={`${STRETCHED} text-[17px] font-semibold text-foreground`}>
                          {p.name}
                        </Link>
                        {by(p) && <span className="text-[13px] text-muted">{format(t.by, { name: by(p) })}</span>}
                        {!p.ports && <span className="ml-auto hidden text-[13px] text-muted tabular-nums sm:inline">{p.version}</span>}
                      </span>
                      <span className="mt-1 line-clamp-2 block text-[14px] leading-snug text-muted">{p.summary}</span>
                      {ports(p)}
                      <span className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        {chips(p)}
                        {meta(p)}
                      </span>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {shown.map((p) => (
                <li key={p.id} className="min-w-0">
                  <div className={`${CARD} flex h-full flex-col overflow-hidden`}>
                    {view === "gallery" &&
                      (p.cover ? (
                        <Image src={p.cover} alt="" width={640} height={360} unoptimized className="aspect-video w-full bg-lavender object-cover" />
                      ) : (
                        <span
                          aria-hidden
                          className="block aspect-video w-full bg-[radial-gradient(120%_120%_at_80%_120%,rgba(236,139,94,0.35),transparent_60%)] bg-lavender"
                        />
                      ))}
                    <span className="flex flex-1 flex-col gap-2 p-4">
                      <span className={`flex items-center gap-3 ${view === "gallery" ? "-mt-10" : ""}`}>
                        <ModIcon id={p.id} icon={p.icon} size={view === "gallery" ? 56 : 48} className={view === "gallery" ? "rounded-2xl" : ""} />
                        <span className={`min-w-0 ${view === "gallery" ? "pt-7" : ""}`}>
                          <Link href={`/mods/${p.slug}`} className={`${STRETCHED} block truncate text-[16px] font-semibold text-foreground`}>
                            {p.name}
                          </Link>
                          {by(p) && <span className="block truncate text-[13px] text-muted">{format(t.by, { name: by(p) })}</span>}
                        </span>
                      </span>
                      <span className="line-clamp-2 text-[14px] leading-snug text-muted">{p.summary}</span>
                      {ports(p)}
                      <span className="mt-auto flex flex-col gap-2 pt-1">
                        {chips(p)}
                        {meta(p)}
                      </span>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
