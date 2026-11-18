"use client";

import { useEffect, useState } from "react";

export type ModTab = { id: string; label: string; count?: number };

// The panels are server-rendered beside this bar (data-mod-panel), so every tab's text is in the built page; this only
// shows one at a time, keeps it in the address (#gallery) and marks the container so the CSS hides the others.
export function ModTabs({ tabs }: { tabs: ModTab[] }) {
  const [active, setActive] = useState(tabs[0]?.id ?? "");

  useEffect(() => {
    const fromHash = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      if (!id || tabs.some((t) => t.id === id)) return setActive(id || tabs[0].id);
      // A heading's anchor (#install, from a changelog's Markdown) opens the tab it is in rather than hiding it.
      const panel = document.getElementById(id)?.closest<HTMLElement>("[data-mod-panel]")?.dataset.modPanel;
      if (panel && tabs.some((t) => t.id === panel)) setActive(panel);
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

  return (
    <div role="tablist" aria-label="Project" className="-mb-px flex gap-1 overflow-x-auto">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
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
