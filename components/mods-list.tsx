"use client";

import Link from "@/components/link";
import { useEffect, useMemo, useState } from "react";
import type { Messages } from "@/components/i18n";
import { format } from "@/components/i18n-text";
import { SearchIcon } from "@/components/icons";
import {
  CATEGORIES,
  KINDS,
  SORTS,
  SUBMIT_URL,
  categoryLabel,
  count,
  matches,
  ratingOf,
  sorted,
  type ModSummary,
  type Ratings,
  type Sort,
} from "@/components/mods-logic";
import { GitHubStars, ModIcon, Stars } from "@/components/mods-ui";
import { liveMods, liveRatings, useLive } from "@/lib/live";

const SEGMENT = "min-h-8 max-w-full rounded-md px-3 py-1 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent";
const segment = (on: boolean) => `${SEGMENT} ${on ? "bg-sky-surface text-foreground" : "text-muted hover:text-foreground"}`;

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
    category: CATEGORIES[kind]?.includes(category) ? category : "",
    text: q.get("q") ?? "",
    order: isSort(q.get("sort")) ? (q.get("sort") as Sort) : "downloads",
  };
}

function toAddress(kind: string, category: string, text: string, order: Sort) {
  const q = new URLSearchParams();
  if (kind !== "all") q.set("kind", kind);
  if (category) q.set("category", category);
  if (text.trim()) q.set("q", text.trim());
  if (order !== "downloads") q.set("sort", order);
  const search = q.toString();
  const url = `${window.location.pathname}${search ? `?${search}` : ""}${window.location.hash}`;
  if (url !== `${window.location.pathname}${window.location.search}${window.location.hash}`) window.history.replaceState(window.history.state, "", url);
}

type T = Messages["mods"]["list"];

export function ModsList({ projects: listed, ratings: rated, t, numberLocale }: { projects: ModSummary[]; ratings: Ratings | null; t: T; numberLocale: string }) {
  const projects = useLive(listed, liveMods);
  const ratings = useLive(rated, liveRatings);
  const comma = numberLocale !== "en-US";
  const kindName = (kind: string) => t.kindNames[kind as keyof T["kindNames"]] as string | undefined;
  const label = (slug: string) => t.categories[slug as keyof T["categories"]] ?? categoryLabel(slug);
  const downloads = (n: number) => format(n === 1 ? t.download : t.downloads, { n: count(n, comma) });
  const [kind, setKind] = useState("all");
  const [category, setCategory] = useState("");
  const [text, setText] = useState("");
  const [order, setOrder] = useState<Sort>("downloads");
  const [read, setRead] = useState(false);
  useEffect(() => {
    const f = fromAddress();
    /* eslint-disable react-hooks/set-state-in-effect -- the address is only readable in the browser */
    setKind(f.kind);
    setCategory(f.category);
    setText(f.text);
    setOrder(f.order);
    setRead(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);
  useEffect(() => {
    if (read) toAddress(kind, category, text, order);
  }, [read, kind, category, text, order]);
  const pickKind = (k: string) => {
    setKind(k);
    if (!CATEGORIES[k]?.includes(category)) setCategory("");
  };
  const shown = useMemo(
    () => sorted(projects.filter((p) => matches(p, kind, text, category)), order, ratings),
    [projects, kind, text, category, order, ratings],
  );
  const tally = useMemo(() => {
    const t: Record<string, number> = { all: projects.length };
    for (const p of projects) t[p.kind] = (t[p.kind] ?? 0) + 1;
    return t;
  }, [projects]);
  const categories = CATEGORIES[kind] ?? [];
  const inCategory = useMemo(() => {
    const t: Record<string, number> = {};
    for (const p of projects) if (p.kind === kind) for (const c of p.categories) t[c] = (t[c] ?? 0) + 1;
    return t;
  }, [projects, kind]);

  return (
    <div>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <label className="flex h-11 w-full items-center gap-2.5 rounded-lg bg-lavender px-3.5 transition-colors focus-within:bg-lavender focus-within:ring-2 focus-within:ring-accent md:max-w-sm">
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
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Link href="/mods/policy" className="inline-flex h-11 items-center px-2 text-[15px] font-medium text-muted transition-colors hover:text-foreground">
            {t.policy}
          </Link>
          <Link
            href="/docs/make-a-mod"
            className="inline-flex h-11 items-center rounded-lg bg-lavender px-4 text-[15px] font-medium text-foreground transition-colors outline-none hover:bg-sky-surface focus-visible:ring-2 focus-visible:ring-accent"
          >
            {t.make}
          </Link>
          <Link
            href="/mods/mine"
            className="inline-flex h-11 items-center rounded-lg bg-lavender px-4 text-[15px] font-medium text-foreground transition-colors outline-none hover:bg-sky-surface focus-visible:ring-2 focus-visible:ring-accent"
          >
            {t.mine}
          </Link>
          <Link
            href={SUBMIT_URL}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-sky-surface px-4 text-[15px] font-medium text-foreground transition-colors outline-none hover:bg-accent/25 focus-visible:ring-2 focus-visible:ring-accent"
          >
            {t.submit}
          </Link>
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div role="group" aria-label={t.kindGroup} className="flex flex-wrap gap-1 rounded-lg bg-lavender p-1 sm:w-fit">
          {[["all", t.all] as const, ...KINDS.map(([value]) => [value, t.kinds[value]] as const)].map(([value, label]) => (
            <button key={value} type="button" aria-pressed={kind === value} onClick={() => pickKind(value)} className={segment(kind === value)}>
              {label}{" "}
              <span className="ml-1 tabular-nums opacity-55">{tally[value] ?? 0}</span>
            </button>
          ))}
        </div>
        <div role="group" aria-label={t.orderGroup} className="flex w-fit max-w-full flex-wrap rounded-lg bg-lavender p-1">
          {SORTS.map(([value]) => (
            <button key={value} type="button" aria-pressed={order === value} onClick={() => setOrder(value)} className={segment(order === value)}>
              {t.sorts[value]}
            </button>
          ))}
        </div>
      </div>

      {categories.length > 0 && (
        <label className="mt-3 flex w-full items-center gap-2.5 text-sm text-muted sm:w-fit">
          {t.category}
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-10 min-w-0 flex-1 rounded-lg bg-lavender px-3 text-[15px] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent sm:w-64 sm:flex-none"
          >
            <option value="" className="bg-surface">
              {t.everyCategory}
            </option>
            {categories.map((c) => (
              <option key={c} value={c} className="bg-surface">
                {label(c)} ({inCategory[c] ?? 0})
              </option>
            ))}
          </select>
        </label>
      )}

      <p className="mt-5 text-sm text-muted" aria-live="polite">
        {shown.length === projects.length ? format(t.count, { n: projects.length }) : format(t.countOf, { shown: shown.length, n: projects.length })}
      </p>

      {shown.length ? (
        <ul className="glass-panel mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line">
          {shown.map((p) => {
            const rating = ratingOf(ratings, p.id);
            return (
              <li key={p.id}>
                <Link
                  href={`/mods/${p.id}`}
                  className="grid grid-cols-[3rem_minmax(0,1fr)] items-start gap-x-4 gap-y-2 px-4 py-4 transition-colors outline-none hover:bg-sky-surface/75 focus-visible:bg-sky-surface/75 sm:grid-cols-[3rem_minmax(0,1fr)_auto] sm:items-center sm:px-5"
                >
                  <ModIcon id={p.id} icon={p.icon} />
                  <span className="min-w-0">
                    <span className="block text-[16px] font-semibold text-foreground">{p.name}</span>
                    <span className="mt-0.5 line-clamp-2 block text-[14px] leading-snug text-muted">{p.summary}</span>
                  </span>
                  <span className="col-start-2 text-[13px] text-muted sm:col-start-auto sm:text-right">
                    <span className="flex flex-wrap items-center gap-x-1.5 sm:justify-end">
                      {rating && (
                        <>
                          <Stars rating={rating} className="text-muted" t={t.stars} comma={comma} />
                          <span aria-hidden>·</span>
                        </>
                      )}
                      {p.stars > 0 && (
                        <>
                          <GitHubStars stars={p.stars} className="text-muted" t={t.stars} numberLocale={numberLocale} />
                          <span aria-hidden>·</span>
                        </>
                      )}
                      <span className="tabular-nums">{downloads(p.downloads)}</span>
                    </span>
                    <span className="mt-1 block">
                      {kindName(p.kind) ?? p.kind} · {p.version}
                      {p.authors.length ? ` · ${p.authors.join(", ")}` : ""}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="mt-3 rounded-2xl bg-surface px-5 py-10 text-center">
          <p className="text-[15px] text-muted">
            {text.trim()
              ? format(t.noMatch, {
                  query: text.trim(),
                  inKind: kind !== "all" ? format(t.inKind, { kind: (t.kinds[kind as keyof T["kinds"]] ?? kind).toLowerCase() }) : "",
                  inCategory: category ? format(t.inCategory, { category: label(category).toLowerCase() }) : "",
                })
              : category
                ? format(t.noneInCategory, { kind: kindName(kind)?.toLowerCase() ?? t.project, category: label(category).toLowerCase() })
                : t.nothing}
          </p>
          <Link href={SUBMIT_URL} className="mt-3 inline-flex text-sm font-medium text-accent-ink underline underline-offset-4 hover:text-foreground">
            {t.submit}
          </Link>
        </div>
      )}
    </div>
  );
}
