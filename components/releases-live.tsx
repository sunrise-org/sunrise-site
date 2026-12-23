"use client";

import { useEffect, useState } from "react";
import { DownloadIcon, ExternalLinkIcon, MoonIcon } from "@/components/icons";
import { getReleaseNotes, RELEASES_URL, type Release, type ReleaseKind } from "@/components/github-releases";
import { gameOf, stableNumber } from "@/components/release-kind";
import type { Messages } from "@/components/i18n";
import { format, rich } from "@/components/i18n-text";
import { ReleaseItem, ReleaseList, ReleaseViews } from "@/components/release-seen";
import { liveReleases, useLive } from "@/lib/live";

type T = Messages["releases"];

function Dot() {
  return (
    <span aria-hidden className="mx-2 text-muted">
      ·
    </span>
  );
}

const KINDS: { kind: ReleaseKind; chip: string }[] = [
  { kind: "stable", chip: "bg-brand/25 text-accent-ink ring-1 ring-accent/40 ring-inset" },
  { kind: "dev", chip: "bg-lavender text-muted" },
  { kind: "launcher", chip: "bg-lavender text-muted" },
  { kind: "tools", chip: "bg-lavender/60 text-muted" },
  {
    kind: "nightly",
    chip: "bg-[linear-gradient(100deg,#3a1233,#7a2350)] text-accent-ink shadow-[0_0_12px_-2px_rgba(242,166,94,0.45)] ring-1 ring-accent/25 ring-inset",
  },
];

function KindChip({ kind, tag, t }: { kind: ReleaseKind; tag: string; t: T }) {
  const { chip } = KINDS.find((k) => k.kind === kind)!;
  const label = [t.kinds[kind], gameOf(tag), stableNumber(tag)].filter(Boolean).join(" · ");
  return (
    <span className={`inline-flex w-fit items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${chip}`}>
      {kind === "nightly" && <MoonIcon fill="currentColor" strokeWidth={0} className="size-3 text-warning-ink" />}
      {label}
    </span>
  );
}

const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
const when = (numberLocale: string, iso: string) => {
  const day = new Intl.DateTimeFormat(numberLocale, { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  return `${day.format(new Date(iso))} · ${clock.format(new Date(iso))} UTC`;
};

const fileSize = (bytes: number) =>
  bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : bytes >= 1e3 ? `${Math.round(bytes / 1e3)} KB` : `${bytes} B`;

function splitTitle(title: string) {
  const i = title.indexOf(": ");
  return i > 0 ? { name: title.slice(0, i), headline: title.slice(i + 2) } : { name: title, headline: null };
}


function ReleaseSummary({ release, numberLocale, t }: { release: Release; numberLocale: string; t: T }) {
  const { name, headline } = splitTitle(release.title);
  return (
    <>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <KindChip kind={release.kind} tag={release.tag} t={t} />
        <span className="min-w-0 [overflow-wrap:anywhere] text-[17px] font-medium text-foreground transition-colors group-data-seen:text-muted">{name}</span>
      </span>
      {headline && (
        <span className="mt-1.5 block [overflow-wrap:anywhere] text-[15px] text-pretty text-muted group-data-seen:text-muted">{headline}</span>
      )}
      <span className="mt-1.5 block [overflow-wrap:anywhere] text-sm text-muted">
        <time dateTime={release.published}>{when(numberLocale, release.published)}</time>
        <Dot />
        {release.tag}
        <ReleaseViews id={release.id} t={t.list} numberLocale={numberLocale} />
      </span>
    </>
  );
}

function Notes({ html, t }: { html: string; t: T }) {
  if (!html) return <p className="text-[15px] text-muted">{t.noNotes}</p>;
  return <div className="release-notes" dangerouslySetInnerHTML={{ __html: html }} />;
}

// Reads one release's notes when it is mounted, so only an opened release mounts it.
function FetchedNotes({ tag, t }: { tag: string; t: T }) {
  const [notes, setNotes] = useState<{ html: string | null }>();
  useEffect(() => {
    let current = true;
    void getReleaseNotes(tag).then((html) => {
      if (current) setNotes({ html });
    });
    return () => {
      current = false;
    };
  }, [tag]);
  if (notes && notes.html !== null) return <Notes html={notes.html} t={t} />;
  return (
    <p role="status" className="text-[15px] text-muted">
      {notes ? t.notesFailed : t.notesLoading}
    </p>
  );
}

function ReleaseBody({ release, opened, t, newTab }: { release: Release; opened: boolean; t: T; newTab: string }) {
  return (
    <>
      {release.notesHtml !== null ? <Notes html={release.notesHtml} t={t} /> : opened && <FetchedNotes tag={release.tag} t={t} />}

      {release.assets.length > 0 && (
        <div className="mt-7">
          <h3 className="text-sm font-medium text-muted">{t.downloads}</h3>
          <ul className="mt-3 flex flex-wrap gap-2">
            {release.assets.map((a) => (
              <li key={a.name} className="min-w-0 max-w-full">
                <a
                  href={a.url}
                  className="inline-flex max-w-full items-center gap-2 rounded-lg bg-lavender px-3 py-2 text-sm text-muted transition-colors hover:bg-sky-surface hover:text-foreground"
                >
                  <DownloadIcon className="size-4 shrink-0" />
                  <span className="min-w-0 [overflow-wrap:anywhere]">{a.name}</span>
                  {a.size !== undefined && <span className="shrink-0 text-muted">{fileSize(a.size)}</span>}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <a
        href={release.url}
        target="_blank"
        rel="noreferrer"
        className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-accent-ink underline decoration-accent/40 underline-offset-4 transition-colors hover:text-accent-ink"
      >
        {t.viewOnGitHub}
        <ExternalLinkIcon className="size-3.5" />
        <span className="sr-only">{newTab}</span>
      </a>
    </>
  );
}

// The page's changelog: the releases at build time, then the newest through the site service.
export function ReleasesLive({ releases: prerendered, numberLocale, t, newTab }: { releases: Release[] | null; numberLocale: string; t: T; newTab: string }) {
  const releases = useLive(prerendered, liveReleases);
  return (
  <section id="all-releases" aria-labelledby="all-releases-title" className="scroll-mt-20 pt-16 pb-24 sm:pt-24 sm:pb-32">
    <div className="mx-auto w-full max-w-6xl px-6 lg:px-10">
      <p className="text-sm font-medium text-muted">{t.changelog}</p>
      <h2
        id="all-releases-title"
        className="mt-5 font-display text-[clamp(2rem,3.6vw,3rem)] leading-[1.08] font-semibold tracking-[-0.03em] text-balance text-foreground"
      >
        {releases ? format(t.latest, { n: releases.length }) : t.latestFallback}
      </h2>

      {releases ? (
        <div className="mt-10">
          <ReleaseList t={t.list} entries={releases.map((r) => ({ id: r.id, kind: r.kind }))}>
            {releases.map((r) => (
              <li key={r.id} data-kind={r.kind} className="border-b border-line">
                <ReleaseItem id={r.id} t={t.list} summary={<ReleaseSummary release={r} numberLocale={numberLocale} t={t} />}>
                  {(opened) => <ReleaseBody release={r} opened={opened} t={t} newTab={newTab} />}
                </ReleaseItem>
              </li>
            ))}
          </ReleaseList>
        </div>
      ) : (
        <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted">
          {rich(t.unreachable, {
            link: (chunks) => (
              <a href={RELEASES_URL} className="text-accent-ink underline underline-offset-4">
                {chunks}
              </a>
            ),
          })}
        </p>
      )}
    </div>
  </section>
  );
}
