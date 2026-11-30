import Image from "next/image";
import { AboutIntro } from "@/components/about-intro";
import { ChipIcon, CodeIcon, DriveIcon, ExternalLinkIcon } from "@/components/icons";
import { getMessages, type Locale } from "@/components/i18n";
import { rich } from "@/components/i18n-text";
import { CONTRIBUTORS_URL, MOD_API_AUTHOR_URL, MOD_API_REPO_URL, NEOFORGE_URL, PROFILER_HELPER_URL, UPSTREAM_URL } from "@/components/links";
import { SunriseTeam } from "@/components/sunrise-team";
import { profileUrl } from "@/components/team";

const POINTS = [
  { icon: DriveIcon, key: "copy" },
  { icon: ChipIcon, key: "native" },
  { icon: CodeIcon, key: "open" },
] as const;

const CREDIT_LINK = "underline decoration-white/25 underline-offset-4 transition-colors hover:text-white";

export function About({ locale }: { locale: Locale }) {
  const { common, home } = getMessages(locale);
  const t = home.about;
  const out = (href: string) =>
    function OutLink(text: string) {
      return (
        <a href={href} target="_blank" rel="noreferrer" className={CREDIT_LINK}>
          {text}
          <span className="sr-only"> {common.newTab}</span>
        </a>
      );
    };
  return (
    <section id="about" aria-labelledby="about-title" className="scroll-mt-20 pt-14 pb-12 sm:pt-20">
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-12">
        <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-x-10">
          <div className="reveal relative z-20 lg:col-start-1 lg:row-start-1">
            <p className="text-sm font-medium text-muted">{t.eyebrow}</p>
            <h2
              id="about-title"
              className="mt-5 font-display text-[clamp(2rem,3.6vw,3rem)] leading-[1.08] font-semibold tracking-[-0.03em] text-balance text-foreground"
            >
              {t.title}
            </h2>
          </div>

          <div className="relative z-20 mt-5 lg:col-start-1 lg:row-start-2 lg:mt-0 lg:pt-8">
            <AboutIntro lead={t.lead} fork={t.fork} newTab={common.newTab} />
            <div className="mt-6">
              <h3 className="text-[14px] font-medium text-white/70">{t.team.title}</h3>
              <SunriseTeam newTab={common.newTab} />
            </div>
            <div className="mt-6 text-[14px] leading-relaxed text-white/50">
              <h3 className="font-medium text-white/70">{t.credits.title}</h3>
              <ul className="mt-2 space-y-1">
                <li>{rich(t.credits.built, { horizon: out(UPSTREAM_URL) })}</li>
                <li>{rich(t.credits.api, { neoforge: out(NEOFORGE_URL) })}</li>
                <li>
                  {rich(t.credits.modders, {
                    ari: out(MOD_API_AUTHOR_URL),
                    xmilon: out(profileUrl("Xmilon")),
                    levzzz: out(profileUrl("levzzz5154")),
                    repo: out(MOD_API_REPO_URL),
                  })}
                </li>
                <li>{rich(t.credits.profiler, { gigger: out(PROFILER_HELPER_URL) })}</li>
              </ul>
            </div>
            <a
              href={CONTRIBUTORS_URL}
              target="_blank"
              rel="noreferrer"
              className="mt-6 inline-flex items-center gap-1.5 text-[15px] font-medium text-accent-ink underline decoration-accent-ink/40 underline-offset-4 transition-colors hover:text-[#ffd2e4] hover:decoration-[#ffd2e4]"
            >
              {t.contributors}
              <ExternalLinkIcon className="size-4" />
              <span className="sr-only">{common.newTab}</span>
            </a>
          </div>

          <div
            className="relative mt-8 aspect-video overflow-hidden border border-line bg-surface lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:self-center"
          >
            <Image
              src="https://cdn.playsunrise.net/site/media/nether.webp"
              alt={t.imageAlt}
              fill
              sizes="(min-width: 1280px) 34rem, (min-width: 1024px) 44vw, 100vw"
              className="object-cover"
            />
          </div>
        </div>

        <ul className="mt-12 grid gap-3 md:grid-cols-3">
          {POINTS.map((point) => (
            <li key={point.key} className="feature-card" style={{ borderRadius: "var(--control-radius)" }}>
              <h3 className="flex items-center gap-3 font-display text-lg font-semibold text-foreground">
                <span className="feature-icon"><point.icon className="size-5" aria-hidden /></span>
                {t.points[point.key].title}
              </h3>
              <p className="mt-3 text-[15px] leading-relaxed text-pretty text-muted">{t.points[point.key].body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
