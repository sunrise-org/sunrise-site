import Image from "next/image";
import type { CSSProperties } from "react";
import { HorizonScene } from "@/components/horizon-scene";
import { DownloadIcon, GitHubIcon, RustIcon } from "@/components/icons";
import { getLauncherRelease, launcherBuild } from "@/components/github-releases";
import { getMessages, rich, type Locale } from "@/components/i18n";
import { LauncherLink } from "@/components/launcher-download";
import { GITHUB_URL, RUST_WIKI_URL } from "@/components/links";

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

export async function Hero({ locale }: { locale: Locale }) {
  const { home } = getMessages(locale);
  const t = home.hero;
  const launcher = launcherBuild(await getLauncherRelease());
  return (
    <section className="sunrise-hero">
      <HorizonScene className="hero-landscape absolute inset-0 -z-20" />
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-12">
        <div className="max-w-2xl">
          <p className="rise flex flex-wrap items-center gap-2 text-[13px] font-medium text-muted" style={delay(0)}>
            <span className="hero-metadata">
              <Image src="https://cdn.playsunrise.net/site/minecraft.webp" alt="" width={64} height={71} className="h-[18px] w-auto" />
              Minecraft: Java Edition 26.3
            </span>
            <span className="hero-metadata">
              <RustIcon className="size-4" />
              <span>
                {rich(t.writtenIn, {
                  rust: (chunks) => (
                    <a
                      href={RUST_WIKI_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="text-muted underline decoration-accent/40 underline-offset-4 transition-colors hover:text-foreground hover:decoration-accent/40"
                    >
                      {chunks}
                    </a>
                  ),
                })}
              </span>
            </span>
          </p>

          <h1
            className="rise sunrise-headline mt-6 font-display font-bold text-foreground"
            style={delay(80)}
          >
            <span className="sr-only">Sunrise: </span>
            <span className="block">{t.title}</span>
            <span className="block text-accent-ink">{t.titleAccent}</span>
          </h1>

          <p className="rise mt-5 max-w-[32rem] text-base leading-relaxed text-pretty text-muted sm:text-lg" style={delay(160)}>
            {t.lead}
          </p>

          <div className="rise mt-8 flex flex-wrap items-center gap-2.5" style={delay(240)}>
            <LauncherLink
              build={launcher}
              className="sun-button inline-flex min-h-12 items-center justify-center gap-2.5 px-6 py-2 text-base"
            >
              <DownloadIcon className="size-[18px]" />
              {t.download}
            </LauncherLink>
            <a
              href={GITHUB_URL}
              className="sun-button-secondary inline-flex min-h-12 items-center justify-center gap-2.5 px-6 py-2 text-base"
            >
              <GitHubIcon className="size-[17px]" />
              {t.github}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
