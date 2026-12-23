"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { ReleaseKind } from "@/components/github-releases";
import type { Messages } from "@/components/i18n";
import { format } from "@/components/i18n-text";
import { CheckIcon, ChevronDownIcon } from "@/components/icons";

type ListText = Messages["releases"]["list"];

const KEY = "horizon:seen-releases";
const listeners = new Set<() => void>();
let fallback = "";

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

function read() {
  try {
    return localStorage.getItem(KEY) ?? fallback;
  } catch {
    return fallback;
  }
}

const parse = (raw: string) => new Set(raw.split(",").filter(Boolean).map(Number));

function update(change: (seen: Set<number>) => void) {
  const seen = parse(read());
  const before = seen.size;
  change(seen);
  if (seen.size === before) return;
  fallback = [...seen].join(",");
  try {
    localStorage.setItem(KEY, fallback);
  } catch {
  }
  listeners.forEach((onChange) => onChange());
}

const markSeen = (ids: number[]) => update((seen) => ids.forEach((id) => seen.add(id)));
const markUnseen = (id: number) => update((seen) => seen.delete(id));

function useSeen() {
  const raw = useSyncExternalStore(subscribe, read, () => null);
  return useMemo(() => (raw === null ? null : parse(raw)), [raw]);
}

const viewListeners = new Set<() => void>();
let views: Record<string, number> | null = null;
let loadingViews = false;
// The releases this browser has counted: the server keeps only numbers, so a browser counts each release once itself.
const COUNTED_KEY = "sunrise:counted-releases";
const counted = new Set<number>(storedCounted());

function storedCounted(): number[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(COUNTED_KEY) ?? "[]");
    return Array.isArray(list) ? list.filter(Number.isSafeInteger) : [];
  } catch {
    return [];
  }
}

function storeCounted() {
  try {
    localStorage.setItem(COUNTED_KEY, JSON.stringify([...counted].slice(-200)));
  } catch {}
}

function notifyViews() {
  viewListeners.forEach((onChange) => onChange());
}

function subscribeViews(onChange: () => void) {
  viewListeners.add(onChange);
  if (!views && !loadingViews) {
    loadingViews = true;
    fetch("/api/releases/views")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json && typeof json.views === "object") {
          views = { ...json.views, ...views };
          notifyViews();
        }
      })
      .catch(() => {})
      .finally(() => {
        loadingViews = false;
      });
  }
  return () => {
    viewListeners.delete(onChange);
  };
}

function countView(id: number) {
  if (counted.has(id)) return;
  counted.add(id);
  fetch("/api/releases/views", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id }) })
    .then((r) => (r.ok ? r.json() : null))
    .then((json) => {
      if (json && Number.isSafeInteger(json.views)) {
        storeCounted();
        views = { ...views, [id]: json.views };
        notifyViews();
      }
    })
    .catch(() => counted.delete(id));
}

export function ReleaseViews({ id, t, numberLocale }: { id: number; t: ListText; numberLocale: string }) {
  const all = useSyncExternalStore(subscribeViews, () => views, () => null);
  // No number for a release without one: the site service counts only some of the listed releases.
  const n = all?.[id];
  if (n === undefined) return null;
  return (
    <>
      <span aria-hidden className="mx-2 text-muted">
        ·
      </span>
      <span className="tabular-nums">
        {n === 1 ? t.oneView : format(t.views, { n: n.toLocaleString(numberLocale) })}
      </span>
    </>
  );
}

export function useUnseenCount(ids: number[]) {
  const seen = useSeen();
  return seen ? ids.filter((id) => !seen.has(id)).length : 0;
}

// Keeps the header badge (drawn by CSS from <html data-unseen>, set first by public/unseen.js) in step once React knows.
export function useUnseenBadge(ids: number[]) {
  const seen = useSeen();
  useEffect(() => {
    if (!seen) return;
    const n = ids.filter((id) => !seen.has(id)).length, root = document.documentElement;
    if (n > 0) {
      root.dataset.unseen = n > 9 ? "9+" : String(n);
      root.style.setProperty("--unseen", String(Math.min(n, 9)));
    } else {
      delete root.dataset.unseen;
      root.style.removeProperty("--unseen");
    }
  }, [seen, ids]);
}

type Filter = "all" | ReleaseKind;

const TABS: Filter[] = ["all", "stable", "nightly", "dev", "launcher", "tools"];

export function ReleaseList({ t, entries, children }: { t: ListText; entries: { id: number; kind: ReleaseKind }[]; children: ReactNode }) {
  const [filter, setFilter] = useState<Filter>("all");
  const seen = useSeen();
  const shown = filter === "all" ? entries : entries.filter((e) => e.kind === filter);
  const unseen = seen ? shown.filter((e) => !seen.has(e.id)) : [];

  return (
    <>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((tab) => {
            const count = tab === "all" ? entries.length : entries.filter((e) => e.kind === tab).length;
            const active = filter === tab;
            return (
              <button
                key={tab}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(tab)}
                className={`inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none ${
                  active ? "bg-sky-surface text-foreground" : "bg-lavender text-muted hover:bg-lavender hover:text-foreground"
                }`}
              >
                {t.tabs[tab]}
                <span className={`tabular-nums ${active ? "text-muted" : "text-muted"}`}>{count}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-4 text-sm">
          {seen && (
            <span aria-live="polite" className={unseen.length ? "font-medium text-accent-ink" : "text-muted"}>
              {unseen.length ? format(t.newCount, { n: unseen.length }) : t.caughtUp}
            </span>
          )}
          <button
            type="button"
            disabled={!unseen.length}
            onClick={() => markSeen(unseen.map((e) => e.id))}
            className="rounded-md text-muted underline decoration-accent/40 underline-offset-4 transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
          >
            {t.markAllSeen}
          </button>
        </div>
      </div>

      <ul data-filter={filter} className="release-list mt-6 border-t border-line">
        {children}
      </ul>
    </>
  );
}

export function ReleaseItem({ id, t, summary, children }: { id: number; t: ListText; summary: ReactNode; children: (opened: boolean) => ReactNode }) {
  const seen = useSeen();
  const isSeen = seen?.has(id) ?? false;
  const ref = useRef<HTMLDetailsElement>(null);
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    const openFromHash = () => {
      if (ref.current && window.location.hash === `#release-${id}`) ref.current.open = true;
    };
    // Opened before React was here to hear it: tell onToggle now.
    if (ref.current?.open) ref.current.dispatchEvent(new Event("toggle"));
    openFromHash();
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, [id]);

  return (
    <details
      ref={ref}
      id={`release-${id}`}
      data-seen={isSeen || undefined}
      onToggle={(e) => {
        setOpened(e.currentTarget.open);
        if (e.currentTarget.open) {
          markSeen([id]);
          countView(id);
        }
      }}
      className="group scroll-mt-24"
    >
      <summary className="flex cursor-pointer list-none items-start gap-4 rounded-md py-5 outline-none focus-visible:ring-2 focus-visible:ring-accent [&::-webkit-details-marker]:hidden">
        <span
          aria-hidden
          className={`mt-2 size-2 shrink-0 rounded-full transition-colors ${seen && !isSeen ? "bg-lavender shadow-[0_0_10px_#f2a65e]" : "bg-lavender"}`}
        />
        <span className="min-w-0 flex-1">{summary}</span>
        {seen &&
          (isSeen ? (
            <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 text-xs text-muted">
              <CheckIcon className="size-3.5" />
              {t.seen}
            </span>
          ) : (
            <span className="mt-0.5 shrink-0 rounded-md bg-lavender/15 px-2 py-0.5 text-xs font-medium text-accent-ink">
              {t.new}
            </span>
          ))}
        <ChevronDownIcon className="mt-1 size-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
      </summary>

      <div className="pb-8 pl-6">
        {children(opened)}
        {isSeen && (
          <button
            type="button"
            onClick={() => markUnseen(id)}
            className="mt-4 block rounded-md text-sm text-muted underline decoration-accent/40 underline-offset-4 transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
          >
            {t.markUnseen}
          </button>
        )}
      </div>
    </details>
  );
}
