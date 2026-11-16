import type { CSSProperties } from "react";
import { getReleases, RELEASES_URL } from "@/components/github-releases";
import { GAME_REPO } from "@/components/game-repo";
import { WindowScene } from "@/components/window-scene";
import { getMessages, NUMBER_LOCALE, type Locale } from "@/components/i18n";
import { GitHubIcon } from "@/components/icons";
import { ReleasesLive } from "@/components/releases-live";

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

function Dot() {
  return (
    <span aria-hidden className="mx-2 text-muted">
      ·
    </span>
  );
}

// /releases in each language: app/(en)/releases/page.tsx and app/es/releases/page.tsx. Release names and notes stay as
// GitHub has them (English).
export async function ReleasesPage({ locale }: { locale: Locale }) {
  const { common, releases: t } = getMessages(locale);
  const releases = await getReleases();

  return (
    <main>
      <section className="relative isolate flex min-h-[max(85svh,44rem)] flex-col overflow-hidden max-[56rem]:min-h-[max(100svh,58rem)]">
        <WindowScene className="absolute inset-0 -z-10 [mask-image:linear-gradient(#000_88%,transparent)]" />
        <div aria-hidden className="h-18 shrink-0" />

        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 pt-12 pb-10 max-[56rem]:justify-start lg:px-10 lg:pt-28">
          <div className="@container max-w-[25rem]">
            <p className="rise flex items-center text-sm font-medium text-muted" style={delay(0)}>
              {t.eyebrow}
              <Dot />
              <span className="inline-flex items-center gap-2">
                <GitHubIcon className="size-3.5" />
                {GAME_REPO}
              </span>
            </p>
            <h1
              className="rise mt-5 font-display text-[clamp(2.25rem,10.4cqi,3.6rem)] leading-[1.04] font-semibold tracking-[-0.035em] text-foreground"
              style={delay(80)}
            >
              <span className="block">{t.title}</span>
              <span className="text-accent block pb-1">{t.titleAccent}</span>
            </h1>
            <p className="rise mt-6 max-w-xl text-lg leading-relaxed text-muted" style={delay(160)}>
              {t.lead}
            </p>
            <div className="rise mt-9 flex flex-col gap-3 sm:flex-row sm:items-center" style={delay(240)}>
              <a
                href="#all-releases"
                className="inline-flex h-12 items-center justify-center gap-2.5 rounded-[10px] bg-brand px-5 text-[15px] font-medium text-white transition-colors hover:bg-brand-hover"
              >
                {t.browse}
              </a>
              <a
                href={RELEASES_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-12 items-center justify-center gap-2.5 rounded-[10px] bg-lavender px-5 text-[15px] font-medium text-foreground backdrop-blur-sm transition-colors hover:bg-sky-surface"
              >
                <GitHubIcon className="size-[17px]" />
                {t.allOnGitHub}
                <span className="sr-only">{common.newTab}</span>
              </a>
            </div>
          </div>
        </div>

        <div aria-hidden className="h-[clamp(180px,30svh,320px)] shrink-0 lg:h-[clamp(130px,16svh,220px)]" />
      </section>

      <ReleasesLive releases={releases} numberLocale={NUMBER_LOCALE[locale]} t={t} newTab={common.newTab} />
    </main>
  );
}
