"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";

export type ModTab = { id: string; label: string; count?: number };

// The panels are server-rendered beside this bar (data-mod-panel), so every tab's text is in the built page; this only
// shows one at a time, keeps it in the address (#gallery) and marks the container so the CSS hides the others.
export function ModTabs({ tabs }: { tabs: ModTab[] }) {
  const [active, setActive] = useState(tabs[0]?.id ?? "");
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fromHash = () => {
      let id = "";
      try {
        id = decodeURIComponent(window.location.hash.slice(1));
      } catch {
        return setActive(tabs[0].id); // a malformed fragment (#%E0) is no anchor
      }
      if (!id || tabs.some((t) => t.id === id)) return setActive(id || tabs[0].id);
      // A heading's anchor (#install, from a changelog's Markdown) opens the tab it is in rather than hiding it.
      const target = document.getElementById(id);
      const panel = target?.closest<HTMLElement>("[data-mod-panel]")?.dataset.modPanel;
      if (!target || !panel || !tabs.some((t) => t.id === panel)) return;
      setActive(panel);
      // The browser didn't scroll to it while its panel was hidden: wait for the panel to show, then scroll.
      requestAnimationFrame(() => requestAnimationFrame(() => target.scrollIntoView()));
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [tabs]);

  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-mod-panels]");
    if (!root) return;
    root.dataset.modPanels = "ready";
    for (const panel of root.querySelectorAll<HTMLElement>("[data-mod-panel]")) panel.hidden = panel.dataset.modPanel !== active;
  }, [active]);

  const pick = (id: string) => {
    setActive(id);
    const url = id === tabs[0].id ? window.location.pathname + window.location.search : `#${id}`;
    window.history.replaceState(window.history.state, "", url);
  };

  // Arrow keys, Home and End move between tabs, and only the active one is a Tab stop, as the staff panel's tabs do.
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = tabs.findIndex((t) => t.id === active);
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = tabs[(to + tabs.length) % tabs.length];
    pick(next.id);
    list.current?.querySelector<HTMLButtonElement>(`#tab-${next.id}`)?.focus();
  };

  return (
    <div ref={list} role="tablist" aria-label="Project" onKeyDown={onKey} className="-mb-px flex gap-1 overflow-x-auto">
      {tabs.map((t) => (
        <button
          key={t.id}
          id={`tab-${t.id}`}
          type="button"
          role="tab"
          tabIndex={active === t.id ? 0 : -1}
          aria-selected={active === t.id}
          aria-controls={`panel-${t.id}`}
          onClick={() => pick(t.id)}
          className={`inline-flex h-11 shrink-0 items-center gap-1.5 border-b-2 px-3 text-[15px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent ${
            active === t.id ? "border-accent text-foreground" : "border-transparent text-muted hover:text-foreground"
          }`}
        >
          {t.label}
          {t.count !== undefined && <span className="rounded-md bg-lavender px-1.5 text-[12px] tabular-nums text-muted">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}
