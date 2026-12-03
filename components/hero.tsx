import Image from "@/components/image";
import type { CSSProperties } from "react";
import { WindowScene } from "@/components/window-scene";
import { GitHubIcon, RustIcon } from "@/components/icons";
import { getLauncherRelease, launcherBuild } from "@/components/github-releases";
import { getMessages, rich, type Locale } from "@/components/i18n";
import { LauncherMeta } from "@/components/launcher-download";
import { InstallBox } from "@/components/install-box";
import { GITHUB_URL, RUST_WIKI_URL } from "@/components/links";

const delay = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;

function Dot({ className = "mx-2" }: { className?: string }) {
  return (
    <span aria-hidden className={`text-muted ${className}`}>
      ·
    </span>
  );
}

export async function Hero({ locale }: { locale: Locale }) {
  const { home, footer } = getMessages(locale);
  const t = home.hero;
  const release = await getLauncherRelease();
  const launcher = launcherBuild(release);
  return (
    <section className="relative isolate flex min-h-[max(100svh,46rem)] flex-col overflow-hidden max-[56rem]:min-h-[max(100svh,62rem)]">
      <WindowScene locale={locale} className="absolute inset-0 z-0" />
      <div aria-hidden className="h-18 shrink-0" />

      <div className="pointer-events-none relative z-10 mx-auto w-full max-w-7xl flex-1 px-6 pt-14 pb-10 sm:pt-24 min-[56.001rem]:grid min-[56.001rem]:items-center min-[56.001rem]:py-10 lg:px-12">
        <div className="@container pointer-events-auto relative isolate max-w-[27rem] text-center before:absolute before:-inset-x-16 before:-inset-y-12 before:-z-10 before:bg-[radial-gradient(closest-side,#1e181cc4,#1e181c8c_55%,transparent)]">
          <p className="rise flex flex-wrap items-center justify-center gap-x-2 gap-y-1.5 text-sm font-medium text-muted" style={delay(0)}>
            <span className="inline-flex items-center gap-2">
              <Image src="https://cdn.playsunrise.net/site/minecraft.webp" alt="" width={64} height={71} className="h-[18px] w-auto" />
              Minecraft: Java Edition 26.3
            </span>
            <Dot className="hidden sm:inline" />
            <span className="inline-flex items-center gap-2">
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
            className="rise mt-5 font-display text-[clamp(2rem,10.4cqi,3.4rem)] leading-[1.03] font-semibold tracking-[-0.035em] text-foreground"
            style={delay(80)}
          >
            <span className="sr-only">Sunrise: </span>
            <span className="block">{t.title}</span>
            <span className="text-accent block pb-1">{t.titleAccent}</span>
          </h1>

          <p className="rise mx-auto mt-6 max-w-xl text-lg leading-relaxed text-muted" style={delay(160)}>
            {t.lead}
          </p>

          {/* The install box (Isloka, 2026-11-23): one command per system, the visitor's system picked, and the file to
              download by hand under it. */}
          <div className="rise mt-9" style={delay(240)}>
            <InstallBox build={launcher} t={t.install}>
              <a href={GITHUB_URL} className="glass-panel soft-press inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-[10px] border border-line px-4 text-sm font-medium whitespace-nowrap text-foreground sm:flex-1">
                <GitHubIcon className="size-4" />
                {t.github}
              </a>
            </InstallBox>
          </div>

          <p className="rise mt-5 text-sm font-medium leading-relaxed text-accent-ink" style={delay(280)}>{t.promise}</p>

          {launcher && (
            <p className="rise mt-3 text-sm text-muted" style={delay(300)}>
              <LauncherMeta build={launcher} label={t.launcher} dot={<Dot />} />
            </p>
          )}
          <p className="mx-auto mt-4 max-w-sm text-xs leading-relaxed text-muted">{footer.disclaimer}</p>
        </div>
      </div>
      <div aria-hidden className="h-[min(90vw,26rem)] shrink-0 min-[56.001rem]:hidden" />
    </section>
  );
}
