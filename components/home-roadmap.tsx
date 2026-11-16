import Link from "@/components/link";
import { getMessages, type Locale } from "@/components/i18n";
import { localePath } from "@/components/i18n-text";

// The home page's short "where it is going": the same states as the Development page's overview (lib/api-gaps/project.ts).
const COLUMNS = [
  { key: "shipped", pill: "text-[#4cb782] border-[#4cb782]/30 bg-[#4cb782]/10" },
  { key: "progress", pill: "text-[#f2c94c] border-[#f2c94c]/30 bg-[#f2c94c]/10" },
  { key: "planned", pill: "text-accent border-accent/30 bg-accent/10" },
] as const;

export function HomeRoadmap({ locale }: { locale: Locale }) {
  const t = getMessages(locale).home.roadmap;
  return (
    <section id="roadmap" aria-labelledby="roadmap-title" className="scroll-mt-14 py-16 sm:py-20">
      <div className="mx-auto w-full max-w-6xl px-6 lg:px-10">
        <div className="reveal flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-muted">{t.eyebrow}</p>
            <h2
              id="roadmap-title"
              className="mt-5 font-display text-[clamp(2rem,3.6vw,3rem)] leading-[1.08] font-semibold tracking-[-0.03em] text-balance text-foreground"
            >
              {t.title}
            </h2>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-pretty text-muted">{t.lead}</p>
          </div>
          <Link
            href={localePath(locale, "/development")}
            className="inline-flex shrink-0 items-center gap-1.5 text-[15px] font-medium text-accent-ink underline decoration-accent-ink/40 underline-offset-4 transition-colors hover:text-foreground"
          >
            {t.link}
          </Link>
        </div>

        <ul className="reveal mt-10 grid gap-4 md:grid-cols-3">
          {COLUMNS.map(({ key, pill }, i) => (
            <li key={key} data-cat-visit={i === 0 ? "peek" : i === 2 ? "walk" : undefined} className="relative rounded-2xl border border-line bg-surface p-6">
              <span className={`inline-flex rounded-md border px-2 py-0.5 font-mono text-[11.5px] ${pill}`}>{t[key]}</span>
              <ul className="mt-4 space-y-2.5 text-[15px] leading-snug text-muted">
                {t.items[key].map((item) => (
                  <li key={item} className="flex gap-2.5">
                    <span aria-hidden className="mt-[0.45em] size-1.5 shrink-0 bg-line" />
                    {item}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
