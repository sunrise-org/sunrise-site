"use client";

import Link from "@/components/link";
import { useMemo, useSyncExternalStore } from "react";
import { readStaffHint, staffDashboards, subscribeStaffHint, type Dashboard } from "@/components/staff/api";

export const TABS = [
  { id: "overview", label: "Overview" },
  { id: "roadmap", label: "Roadmap" },
  { id: "board", label: "Kanban" },
  { id: "journal", label: "Journal" },
  { id: "contribute", label: "Contribute" },
  { id: "people", label: "People" },
] as const;

const TAB_CLASS =
  "inline-flex h-9 shrink-0 items-center rounded-lg px-3.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent";
const TAB_ON = "bg-sky-surface text-foreground";
const TAB_OFF = "text-muted hover:bg-lavender hover:text-foreground";
const BAR = "glass-panel glass-chrome sticky top-18 z-30 border-b border-line";
const BAR_ROW = "mx-auto flex w-full max-w-6xl flex-col gap-3 px-6 py-3 sm:flex-row sm:items-center sm:justify-between lg:px-10";
export const STAFF_TABS: Record<Dashboard, string> = { team: "Team", mod: "Moderation" };

// The staff's own tabs (/hub/team, /hub/mod), after the public ones: only in a browser that signed in to them.
export function useStaffTabs(): Dashboard[] {
  const hint = useSyncExternalStore(subscribeStaffHint, readStaffHint, () => "");
  return useMemo(() => staffDashboards(hint), [hint]);
}

function StaffTabs({ dashboards, current }: { dashboards: Dashboard[]; current?: string }) {
  if (!dashboards.length) return null;
  return (
    <nav aria-label="Staff" className="flex shrink-0 gap-1 border-l border-line pl-2">
      {dashboards.map((d) => (
        <Link key={d} href={`/hub/${d}`} aria-current={d === current ? "page" : undefined} className={`${TAB_CLASS} ${d === current ? TAB_ON : TAB_OFF}`}>
          {STAFF_TABS[d]}
        </Link>
      ))}
    </nav>
  );
}

// The hub's tab bar on the staff pages: the public tabs lead back to /hub.
export function HubStaffBar({ dashboards, current }: { dashboards: Dashboard[]; current?: string }) {
  return (
    <div className={BAR}>
      <div className={BAR_ROW}>
        <div className="flex min-w-0 items-center gap-1">
          <nav aria-label="Hub" className="-mx-1 flex min-w-0 gap-1 overflow-x-auto px-1">
            {TABS.map((t) => (
              <a key={t.id} href={`/hub#${t.id}`} className={`${TAB_CLASS} ${TAB_OFF}`}>
                {t.label}
              </a>
            ))}
          </nav>
          <StaffTabs dashboards={dashboards} current={current} />
        </div>
      </div>
    </div>
  );
}
