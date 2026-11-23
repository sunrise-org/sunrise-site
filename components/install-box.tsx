"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import type { DesktopOs, LauncherBuild } from "@/components/github-releases";
import { CheckIcon, CopyIcon, DownloadIcon } from "@/components/icons";
import { liveLauncher, useLive } from "@/lib/live";

// The one-line install command per system (Isloka, 2026-11-23, after Ollama's install box). The scripts are this
// site's own (public/install.sh, public/install.ps1): they fetch the newest launcher release, check it against the
// release's SHA256SUMS and install it for this user.
export const INSTALL_COMMANDS: Record<DesktopOs, string> = {
  macos: "curl -fsSL https://playsunrise.net/install.sh | sh",
  linux: "curl -fsSL https://playsunrise.net/install.sh | sh",
  windows: "irm https://playsunrise.net/install.ps1 | iex",
};
const ORDER: DesktopOs[] = ["macos", "linux", "windows"];

export type InstallText = { title: string; tabs: Record<DesktopOs, string>; tabsLabel: string; copy: string; copied: string; manual: Record<DesktopOs, string> };

function detect(): DesktopOs | null {
  const ua = navigator.userAgent;
  if (/Android|iPhone|iPad|iPod/i.test(ua)) return null;
  if (/Windows/i.test(ua)) return "windows";
  if (/Macintosh|Mac OS X/i.test(ua)) return navigator.maxTouchPoints > 1 ? null : "macos";
  if (/Linux|X11|CrOS/i.test(ua)) return "linux";
  return null;
}
const never = () => () => {};

export function InstallBox({ build: prerendered, t, initial = "windows", children }: { build: LauncherBuild | null; t: InstallText; initial?: DesktopOs; children?: ReactNode }) {
  const build = useLive(prerendered, liveLauncher);
  const detected = useSyncExternalStore(never, detect, () => null);
  const [picked, setPicked] = useState<DesktopOs | null>(null);
  const os = picked ?? detected ?? initial;
  const command = INSTALL_COMMANDS[os];
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);
  const file = build?.files[os];
  return (
    <div data-install-box="" className="text-left">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-medium text-foreground">{t.title}</h2>
        <div role="tablist" aria-label={t.tabsLabel} className="flex rounded-full border border-line/70 bg-surface/70 p-0.5 text-[13px]">
          {ORDER.map((o) => (
            <button
              key={o}
              type="button"
              role="tab"
              aria-selected={o === os}
              onClick={() => setPicked(o)}
              className="rounded-full px-3 py-1 text-muted transition-colors hover:text-foreground aria-selected:bg-lavender aria-selected:text-foreground"
            >
              {t.tabs[o]}
            </button>
          ))}
        </div>
      </div>
      <div role="tabpanel" aria-label={t.tabs[os]} className="glass-panel mt-3 flex items-center gap-1 rounded-[10px] border border-line py-1.5 pr-1.5 pl-3.5">
        {/* One line; it scrolls on a narrow phone, so it takes focus for the keyboard. */}
        <code tabIndex={0} className="min-w-0 flex-1 overflow-x-auto py-1 font-mono text-[12px] whitespace-nowrap text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent">{command}</code>
        <button
          type="button"
          aria-label={t.copy}
          title={t.copy}
          onClick={async () => setCopied(await navigator.clipboard.writeText(command).then(() => true, () => false))}
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-lavender hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent"
        >
          {copied ? <CheckIcon className="size-4 text-emerald-300" /> : <CopyIcon className="size-4" />}
          <span className="sr-only" aria-live="polite">{copied ? t.copied : ""}</span>
        </button>
      </div>
      {/* The file to download by hand, beside GitHub: the .dmg, the installer or the AppImage. */}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        {file ? (
          <a href={file.url} className="glass-panel soft-press inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-[10px] border border-line px-4 text-sm font-medium whitespace-nowrap text-foreground sm:flex-1">
            <DownloadIcon className="size-4" />
            {t.manual[os]}
          </a>
        ) : null}
        {children}
      </div>
    </div>
  );
}
