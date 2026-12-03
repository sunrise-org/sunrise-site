import { HarnessPanel } from "@/components/harness-panel";
import { ChipIcon, CodeIcon, DriveIcon, SunriseLogo } from "@/components/icons";
import { getMessages, type Locale } from "@/components/i18n";
import { rich } from "@/components/i18n-text";
import { UPSTREAM_URL } from "@/components/links";

const POINTS = [
  { icon: DriveIcon, key: "copy" },
  { icon: ChipIcon, key: "native" },
  { icon: CodeIcon, key: "open" },
] as const;

export function About({ locale }: { locale: Locale }) {
  const { common, home } = getMessages(locale);
  const t = home.about;
  return (
    <section id="about" aria-labelledby="about-title" className="scroll-mt-14 pt-8 pb-8">
      <div className="mx-auto w-full max-w-6xl px-6 lg:px-10">
        <div className="grid lg:grid-cols-[minmax(0,25rem)_3rem_minmax(0,1fr)_3rem_23rem]">
          <div className="reveal relative z-20 lg:col-start-1 lg:row-start-1">
            <p className="flex items-center gap-2.5 text-sm font-medium text-muted">
              {t.eyebrow}
              <SunriseLogo className="h-4 w-auto" />
            </p>
            <h2
              id="about-title"
              className="mt-5 font-display text-[clamp(2rem,3.6vw,3rem)] leading-[1.08] font-semibold tracking-[-0.03em] text-balance text-foreground"
            >
              {t.title}
              <span className="block text-accent">{t.titleAccent}</span>
            </h2>
          </div>

          <div className="reveal relative z-20 mt-5 lg:col-span-3 lg:col-start-1 lg:row-start-2 lg:mt-0 lg:pt-8">
            <p className="text-lg leading-relaxed text-pretty text-muted">
              {t.lead}
            </p>
            <p className="mt-3 text-[15px] leading-relaxed text-pretty text-white/55">
              {rich(t.fork, {
                upstream: (text) => (
                  <a href={UPSTREAM_URL} target="_blank" rel="noreferrer" className="underline decoration-white/25 underline-offset-4 transition-colors hover:text-white">
                    {text}
                    <span className="sr-only"> {common.newTab}</span>
                  </a>
                ),
              })}
            </p>
          </div>

          <div
            className="reveal relative mt-10 self-start lg:col-span-1 lg:col-start-5 lg:row-span-2 lg:row-start-1 lg:mt-0"
          >
            <HarnessPanel caption={t.panelCaption} />
          </div>
        </div>

        <ul className="mt-10 grid gap-10 md:grid-cols-3">
          {POINTS.map((point) => (
            <li key={point.key} className="reveal">
              <h3 className="flex items-center gap-2.5 text-lg font-medium text-foreground">
                <point.icon className="size-5 shrink-0" />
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
