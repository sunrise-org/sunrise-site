"use client";

import Image from "next/image";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronDownIcon, GitHubIcon, SearchIcon } from "@/components/icons";
import type { Messages } from "@/components/i18n";
import { format, type Locale } from "@/components/i18n-text";

const PAGE_SIZE = 6;
const AVATAR_LABEL_WIDTH = 176;

function containsTarget(element: HTMLElement | null, target: EventTarget | null) {
  return target instanceof Node && element?.contains(target);
}

export type Contributor = {
  login: string;
  name?: string;
  avatar: string;
  url: string;
  commits: number;
};

export function ContributorDirectory({ contributors, locale, labels, newTab }: {
  contributors: Contributor[];
  locale: Locale;
  labels: Messages["home"]["contributors"];
  newTab: string;
}) {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [showAvatars, setShowAvatars] = useState(false);
  const avatarGridId = useId();
  const avatarGrid = useRef<HTMLDivElement>(null);
  const activeAvatar = useRef<HTMLAnchorElement | null>(null);
  const avatarPopup = useRef<HTMLDivElement>(null);
  const hoverDismissed = useRef(false);
  const profileList = useRef<HTMLUListElement>(null);
  const focusProfileIndex = useRef<number | null>(null);
  const [avatarLabel, setAvatarLabel] = useState<{ login: string; commits: number; left: number; top: number } | null>(null);
  const term = query.trim().replace(/^@/, "").toLowerCase();
  const matching = contributors.filter(({ login, name }) =>
    login.toLowerCase().includes(term) || name?.toLowerCase().includes(term)
  );
  const visible = matching.slice(0, limit);
  const number = (n: number) => n.toLocaleString(locale);
  const commitCount = useCallback((n: number) => n === 1
    ? labels.oneCommit
    : format(labels.commits, { n: n.toLocaleString(locale) }), [labels.commits, labels.oneCommit, locale]);

  const showAvatarLabel = useCallback((target: HTMLAnchorElement, login: string, commits: number) => {
    const grid = avatarGrid.current?.getBoundingClientRect();
    if (!grid) return;
    activeAvatar.current = target;
    const photo = target.getBoundingClientRect();
    const centered = photo.left - grid.left + (photo.width - AVATAR_LABEL_WIDTH) / 2;
    setAvatarLabel({
      login,
      commits,
      left: Math.max(0, Math.min(centered, grid.width - AVATAR_LABEL_WIDTH)),
      top: photo.top - grid.top,
    });
  }, []);

  const avatarLinks = useMemo(() => showAvatars ? (
    <ul className="mt-3 flex flex-wrap gap-2 border border-line bg-surface p-4">
      {contributors.map(({ login, avatar, url, commits }) => (
        <li key={login}>
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            onPointerEnter={(event) => {
              if (event.pointerType !== "touch" && !hoverDismissed.current) {
                showAvatarLabel(event.currentTarget, login, commits);
              }
            }}
            onPointerLeave={(event) => {
              if (!containsTarget(avatarPopup.current, event.relatedTarget) && document.activeElement !== event.currentTarget) {
                setAvatarLabel(null);
              }
            }}
            onFocus={(event) => showAvatarLabel(event.currentTarget, login, commits)}
            onBlur={(event) => {
              if (!event.currentTarget.matches(":hover") && !avatarPopup.current?.matches(":hover")) {
                setAvatarLabel(null);
              }
            }}
            className="block rounded-full focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <Image src={avatar} alt="" width={36} height={36} loading="lazy" className="size-9 rounded-full border border-line object-cover hover:border-accent-ink" />
            <span className="sr-only">@{login} · {commitCount(commits)} {newTab}</span>
          </a>
        </li>
      ))}
    </ul>
  ) : null, [showAvatars, contributors, showAvatarLabel, commitCount, newTab]);

  useEffect(() => {
    if (!showAvatars) return;
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !avatarPopup.current) return;
      hoverDismissed.current = true;
      setAvatarLabel(null);
    };
    document.addEventListener("keydown", dismissOnEscape);
    return () => document.removeEventListener("keydown", dismissOnEscape);
  }, [showAvatars]);

  useLayoutEffect(() => {
    const index = focusProfileIndex.current;
    if (index === null) return;
    focusProfileIndex.current = null;
    profileList.current?.querySelectorAll<HTMLAnchorElement>("a")[index]?.focus();
  }, [limit]);

  const updateQuery = (value: string) => {
    focusProfileIndex.current = null;
    setQuery(value);
    setLimit(PAGE_SIZE);
  };

  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex min-h-11 w-full max-w-md items-center gap-2.5 border border-[#73737e] bg-surface px-3.5 focus-within:border-accent-ink">
          <SearchIcon className="size-4 shrink-0 text-accent-ink" aria-hidden />
          <span className="sr-only">{labels.search}</span>
          <input
            type="search"
            value={query}
            onChange={(event) => updateQuery(event.target.value)}
            placeholder={labels.search}
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent py-2.5 text-base text-foreground outline-none placeholder:text-muted"
          />
        </label>
        <p role="status" className="text-sm text-muted">
          {format(labels.results, { shown: number(visible.length), total: number(matching.length) })}
        </p>
      </div>

      {visible.length ? (
        <ul ref={profileList} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map(({ login, name, avatar, commits, url }) => (
            <li key={login} className="flex min-w-0 flex-col border border-line bg-surface p-4">
              <div className="flex min-w-0 items-center gap-3">
                <Image src={avatar} alt="" width={52} height={52} className="size-13 shrink-0 border border-line object-cover" />
                <div className="min-w-0">
                  <h3 className="truncate font-display text-base font-semibold text-foreground">{name ?? login}</h3>
                  <p className="truncate font-mono text-sm text-accent-ink">@{login}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-sm">
                <span className="text-muted tabular-nums">
                  {commitCount(commits)}
                </span>
                <a href={url} target="_blank" rel="noreferrer" className="sun-link inline-flex items-center gap-1.5 font-medium text-accent-ink focus-visible:outline-2 focus-visible:outline-offset-2">
                  <GitHubIcon className="size-4" aria-hidden />
                  {labels.profile}
                  <span className="sr-only"> · {login} {newTab}</span>
                </a>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 border border-line bg-surface p-4 text-muted">{labels.empty}</p>
      )}

      {limit < matching.length && (
        <button
          type="button"
          onClick={() => {
            focusProfileIndex.current = visible.length;
            setLimit((count) => count + PAGE_SIZE);
          }}
          className="sun-button-secondary mt-4 min-h-11 px-4 py-2 text-sm"
        >
          {labels.more}
        </button>
      )}

      <button
        type="button"
        aria-expanded={showAvatars}
        aria-controls={avatarGridId}
        onClick={() => {
          hoverDismissed.current = false;
          setAvatarLabel(null);
          setShowAvatars((open) => !open);
        }}
        className="sun-button-secondary mt-4 flex min-h-11 w-full items-center justify-between gap-3 px-4 py-2 text-left text-sm"
      >
        <span>{showAvatars ? labels.hideAvatars : format(labels.showAvatars, { n: number(contributors.length) })}</span>
        <ChevronDownIcon
          className={`size-4 shrink-0 motion-safe:transition-transform ${showAvatars ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>

      <div
        ref={avatarGrid}
        id={avatarGridId}
        hidden={!showAvatars}
        onPointerMoveCapture={() => { hoverDismissed.current = false; }}
        className="relative"
      >
        {avatarLinks}
        {showAvatars && avatarLabel && (
          <div
            key={avatarLabel.login}
            ref={avatarPopup}
            aria-hidden="true"
            onPointerLeave={(event) => {
              if (!containsTarget(activeAvatar.current, event.relatedTarget) && document.activeElement !== activeAvatar.current) {
                setAvatarLabel(null);
              }
            }}
            className="contributor-avatar-label absolute z-10 max-w-full -translate-y-full border border-line bg-sky-surface px-2.5 py-1.5 text-sm shadow-lg"
            style={{ width: AVATAR_LABEL_WIDTH, left: avatarLabel.left, top: avatarLabel.top }}
          >
            <div className="break-all font-medium text-foreground">@{avatarLabel.login}</div>
            <div className="text-xs text-muted tabular-nums">{commitCount(avatarLabel.commits)}</div>
          </div>
        )}
      </div>
    </div>
  );
}
