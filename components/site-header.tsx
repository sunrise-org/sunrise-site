"use client";

import Link from "@/components/link";
import { usePathname } from "@/lib/navigation";
import { Suspense, useEffect, useState, useSyncExternalStore, useRef } from "react";
import { DiscordIcon, GitHubIcon, MenuIcon, UserIcon, XIcon } from "@/components/icons";
import { HeaderExtras } from "@/components/header-extras";
import { LogoLink } from "@/components/logo-link";
import type { LauncherBuild } from "@/components/github-releases";
import type { Messages } from "@/components/i18n";
import { format, localePath, type Locale } from "@/components/i18n-text";
import { LauncherLink } from "@/components/launcher-download";
import { DISCORD_URL, GITHUB_URL } from "@/components/links";
import { useUnseenBadge, useUnseenCount } from "@/components/release-seen";
import { liveReleaseIds, useLive } from "@/lib/live";

type NavKey = keyof Messages["header"]["nav"];

const NAV: { key: NavKey; href: string }[] = [
  { key: "mods", href: "/mods" },
  { key: "docs", href: "/docs" },
  { key: "development", href: "/development" },
  { key: "releases", href: "/releases" },
  { key: "news", href: "/news" },
  { key: "faq", href: "/faq" },
];

const NAV_LINK = "nav-link inline-flex items-center gap-1.5 transition-colors hover:text-foreground";

const subscribe = (onChange: () => void) => {
  window.addEventListener("scroll", onChange, { passive: true });
  return () => window.removeEventListener("scroll", onChange);
};

type SiteHeaderProps = { locale: Locale; t: Messages["header"]; disclaimer: string; releaseIds?: number[]; launcher?: LauncherBuild | null };

// While the path isn't known the header marks no link as current (the prerender and the browser both know it).
export function SiteHeader(props: SiteHeaderProps) {
  return (
    <Suspense fallback={<SiteHeaderView {...props} pathname="" />}>
      <SiteHeaderAtPath {...props} />
    </Suspense>
  );
}

function SiteHeaderAtPath(props: SiteHeaderProps) {
  return <SiteHeaderView {...props} pathname={usePathname()} />;
}

const NO_IDS: number[] = [];

function SiteHeaderView({ locale, t, disclaimer, releaseIds: prerendered = NO_IDS, launcher = null, pathname }: SiteHeaderProps & { pathname: string }) {
  const releaseIds = useLive(prerendered, liveReleaseIds);
  const nav = NAV.map((item) => ({ ...item, href: localePath(locale, item.href) }));
  const scrolled = useSyncExternalStore(
    subscribe,
    () => window.scrollY > 8,
    () => false,
  );
  const unseen = useUnseenCount(releaseIds);
  useUnseenBadge(releaseIds);
  const isCurrent = (href: string) => !href.includes("#") && (pathname === href || pathname.startsWith(`${href}/`));
  const [menuOpen, setMenuOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = header.current;
    if (!element) return;
    let previous = window.scrollY,
      travel = 0,
      direction = 0,
      frame = 0;
    const show = () => {
      delete element.dataset.retracted;
    };
    const update = () => {
      frame = 0;
      const y = window.scrollY,
        delta = y - previous,
        next = Math.sign(delta);
      previous = y;
      if (next !== direction) travel = 0;
      direction = next;
      travel += Math.abs(delta);
      if (menuOpen || y < 120 || element.querySelector(":focus-visible")) show();
      else if (next < 0 && travel > 10) show();
      else if (next > 0 && travel > 32) element.dataset.retracted = "";
    };
    const scroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    show();
    window.addEventListener("scroll", scroll, { passive: true });
    element.addEventListener("focusin", show);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scroll);
      element.removeEventListener("focusin", show);
    };
  }, [menuOpen]);
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuOpen && menuPath !== pathname) {
    setMenuOpen(false);
    setMenuPath(pathname);
  }

  useEffect(() => {
    if (!menuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const background = [...document.querySelectorAll<HTMLElement>("main, footer, #cat-visitors")];
    const previousInert = background.map((node) => node.inert);
    background.forEach((node) => (node.inert = true));
    const desktop = matchMedia("(min-width: 64rem)");
    const resize = () => {
      if (desktop.matches) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        header.current?.querySelector<HTMLButtonElement>('[aria-controls="mobile-menu"]')?.focus();
      }
      if (event.key === "Tab") {
        const controls = [...(header.current?.querySelectorAll<HTMLElement>("a[href], button:not([disabled])") ?? [])].filter(
          (node) => node.getClientRects().length,
        );
        const first = controls[0],
          last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    desktop.addEventListener("change", resize);
    return () => {
      window.removeEventListener("keydown", onKey);
      desktop.removeEventListener("change", resize);
      document.body.style.overflow = previousOverflow;
      background.forEach((node, i) => (node.inert = previousInert[i]));
    };
  }, [menuOpen]);

  return (
    <header
      ref={header}
      className="site-header glass-panel fixed inset-x-3 top-3 z-50 border border-line/70"
      data-scrolled={scrolled || undefined}
      data-menu-open={menuOpen || undefined}
    >
      <HeaderExtras />
      <div className="mx-auto flex h-16 w-full items-center gap-4 px-4 xl:gap-8 lg:px-6">
        <LogoLink href={localePath(locale, "/")}>
          <span className="font-display text-[19px] font-semibold tracking-[-0.02em]">Sunrise</span>
        </LogoLink>

        <nav aria-label={t.mainNav} className={`hidden items-center text-sm text-muted lg:flex gap-0.5`}>
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isCurrent(item.href) ? "page" : undefined}
              className={isCurrent(item.href) ? `${NAV_LINK} text-foreground` : NAV_LINK}
            >
              {t.nav[item.key]}
              {item.key === "releases" && (
                <>
                  {/* The Download button's colour (--brand, white text; Isloka, 2026-11-23), in every theme. */}
                  <span
                    aria-hidden
                    className="unseen-badge -ml-0.5 h-4 min-w-4 -translate-y-2 items-center justify-center self-start rounded-full bg-brand px-1 text-[10px] leading-none font-semibold text-white tabular-nums shadow-[0_0_10px_rgba(242,166,94,0.7)]"
                  />
                  {unseen > 0 && <span className="sr-only">{format(t.unseen, { n: unseen })}</span>}
                </>
              )}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          {DISCORD_URL && (
            <a
              href={DISCORD_URL}
              target="_blank"
              rel="noreferrer"
              aria-label={t.discord}
              title={t.discord}
              className="inline-flex size-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface/80 hover:text-[#8f9bff]"
            >
              <DiscordIcon className="size-[18px]" />
            </a>
          )}
          <Link
            href="/account"
            aria-label={t.account}
            title={t.account}
            aria-current={pathname === "/account" ? "page" : undefined}
            className="hidden size-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface/80 hover:text-foreground min-[400px]:inline-flex aria-[current=page]:bg-lavender aria-[current=page]:text-foreground"
          >
            <UserIcon className="size-[18px]" />
          </Link>
          <a
            href={GITHUB_URL}
            className="hidden h-9 items-center gap-2 px-3 text-sm text-muted transition-colors hover:text-foreground sm:inline-flex lg:hidden xl:inline-flex"
          >
            <GitHubIcon className="size-4" />
            GitHub
          </a>
          <LauncherLink build={launcher} className="sun-button soft-press inline-flex h-10 items-center rounded-full px-4 text-sm font-medium text-white">
            {t.download}
          </LauncherLink>
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? t.closeMenu : t.openMenu}
            onClick={() => {
              setMenuOpen((o) => !o);
              setMenuPath(pathname);
            }}
            className="ml-1 inline-flex size-9 items-center justify-center rounded-lg bg-lavender text-muted transition-colors hover:bg-lavender hover:text-foreground lg:hidden"
          >
            {menuOpen ? <XIcon className="size-[18px]" /> : <MenuIcon className="size-[18px]" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav id="mobile-menu" aria-label={t.mainNav} className="mobile-menu mx-auto max-h-[calc(100dvh-6rem)] w-full overflow-y-auto px-6 pt-2 pb-6 lg:hidden">
          <ul className="grid gap-0.5">
            {nav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  aria-current={isCurrent(item.href) ? "page" : undefined}
                  className={`flex h-12 items-center justify-between rounded-lg px-3 text-[17px] transition-colors hover:bg-surface/80 ${
                    isCurrent(item.href) ? "bg-lavender text-foreground" : "text-muted"
                  }`}
                >
                  {t.nav[item.key]}
                  {item.key === "releases" && unseen > 0 && (
                    <span className="text-sm text-accent-ink">{format(t.unseenMenu, { n: unseen > 9 ? "9+" : unseen })}</span>
                  )}
                </Link>
              </li>
            ))}
            {DISCORD_URL && (
              <li>
                <a
                  href={DISCORD_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="flex h-12 items-center gap-2.5 rounded-lg px-3 text-[17px] text-muted transition-colors hover:bg-surface/80"
                >
                  <DiscordIcon className="size-4" />
                  Discord
                </a>
              </li>
            )}
            <li>
              <Link
                href="/account"
                onClick={() => setMenuOpen(false)}
                className="flex h-12 items-center gap-2.5 rounded-lg px-3 text-[17px] text-muted transition-colors hover:bg-surface/80"
              >
                <UserIcon className="size-4" />
                {t.account}
              </Link>
            </li>
            <li>
              <a href={GITHUB_URL} className="flex h-12 items-center gap-2.5 rounded-lg px-3 text-[17px] text-muted transition-colors hover:bg-surface/80">
                <GitHubIcon className="size-4" />
                GitHub
              </a>
            </li>
          </ul>
          <p className="mt-5 px-3 text-xs leading-relaxed text-muted">{disclaimer}</p>
        </nav>
      )}
    </header>
  );
}
