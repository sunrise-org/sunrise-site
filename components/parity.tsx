import { CheckIcon, ChevronDownIcon, ExternalLinkIcon } from "@/components/icons";
import { format, getMessages, rich, type Locale, type Messages } from "@/components/i18n";
import { GITHUB_URL } from "@/components/links";

const HARNESSES = 281;
const AUDITED = "2026-10-13";

const SCALE = [0, 0.25, 0.5, 0.75, 1] as const;
type Score = (typeof SCALE)[number];

type Subsystem = { key: keyof Messages["home"]["parity"]["subsystems"]; score: Score };

const SUBSYSTEMS = (
  [
  { key: "loop", score: 1 },
  { key: "assets", score: 1 },
  { key: "network", score: 1 },
  { key: "chunks", score: 1 },
  { key: "meshing", score: 1 },
  { key: "rendering", score: 1 },
  { key: "lighting", score: 1 },
  { key: "worldgen", score: 1 },
  { key: "saves", score: 1 },
  { key: "entities", score: 1 },
  { key: "inventory", score: 1 },
  { key: "menus", score: 1 },
  { key: "audio", score: 1 },
  { key: "blocks", score: 1 },
  ] satisfies Subsystem[]
).map((s, i) => ({ ...s, number: String(i + 1).padStart(2, "0") }));

const half = Math.ceil(SUBSYSTEMS.length / 2);

const status = (t: Messages["home"]["parity"], score: Score) =>
  score === 1 ? t.passed : format(t.scored, { score, label: t.scale[score] });

function Meter({ score }: { score: number }) {
  return (
    <span aria-hidden className="flex shrink-0 gap-0.5">
      {[0.25, 0.5, 0.75, 1].map((step) => (
        <span key={step} className={`h-3 w-1.5 rounded-[1px] ${score >= step ? "bg-accent-ink" : "bg-white/10"}`} />
      ))}
    </span>
  );
}

function Dot() {
  return (
    <span aria-hidden className="mx-2 text-muted">
      ·
    </span>
  );
}

const LINK =
  "text-muted underline decoration-accent/40 underline-offset-4 transition-colors hover:text-foreground hover:decoration-accent/40";

export function Parity({ locale }: { locale: Locale }) {
  const { common, home } = getMessages(locale);
  const t = home.parity;
  return (
    <section id="parity" aria-labelledby="parity-title" className="scroll-mt-24 pb-12 sm:pb-16">
      <div className="mx-auto w-full max-w-6xl px-6 lg:px-10">
        <div className="parity-panel">
          <div className="parity-overview">
            <div className="parity-stat">
              <p className="font-display text-[clamp(3.5rem,9vw,6.5rem)] leading-none font-semibold tracking-[-0.05em] text-accent-ink tabular-nums">
                {HARNESSES}
              </p>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-pretty text-muted">
                {t.harnesses}
              </p>
            </div>

            <div>
              <h2
                id="parity-title"
                className="font-display text-[clamp(2rem,3.6vw,3rem)] leading-[1.08] font-semibold tracking-[-0.03em] text-balance text-foreground"
              >
                {t.title}
              </h2>
              <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-pretty text-muted">
                {t.lead}
              </p>
              <p className="mt-5 text-sm leading-relaxed text-muted">
                {rich(t.audited, {
                  date: () => <time dateTime={AUDITED}>{AUDITED}</time>,
                  dot: () => <Dot />,
                  link: (chunks) => (
                    <a href={`${GITHUB_URL}/issues`} target="_blank" rel="noreferrer" className={`inline-flex items-center gap-1 ${LINK}`}>
                      {chunks}
                      <ExternalLinkIcon className="size-3.5" />
                      <span className="sr-only">{common.newTab}</span>
                    </a>
                  ),
                })}
              </p>
            </div>
          </div>

          <div className="parity-grid">
            {[SUBSYSTEMS.slice(0, half), SUBSYSTEMS.slice(half)].map((column) => (
              <ul key={column[0].key} className="grid content-start gap-1.5">
                {column.map((s) => (
                  <li key={s.number}>
                    <details className="parity-row group">
                      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 px-3 py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-accent [&::-webkit-details-marker]:hidden">
                        <span className="w-6 shrink-0 text-xs font-medium text-muted tabular-nums">{s.number}</span>
                        <span className="min-w-0 flex-1 text-[15px] font-medium text-foreground">{t.subsystems[s.key].name}</span>
                        <Meter score={s.score} />
                        <span className="sr-only">{status(t, s.score)}</span>
                        <ChevronDownIcon className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
                      </summary>
                      <div className="parity-detail px-4 pt-3 pb-4">
                        <p className="flex items-center gap-1.5 text-xs font-medium text-accent-ink">
                          <CheckIcon className="size-3.5" />
                          {status(t, s.score)}
                        </p>
                        <p className="mt-2 text-sm leading-relaxed text-pretty text-muted">{t.subsystems[s.key].detail}</p>
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            ))}
          </div>

          <div className="mt-5 border-t border-line pt-4 text-sm leading-relaxed text-muted">
            <p>{t.scaleTitle}</p>
            <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
              {SCALE.map((score) => (
                <li key={score} className="flex items-center gap-2">
                  <Meter score={score} />
                  <span>
                    <span className="text-muted tabular-nums">{score}</span> {t.scale[score]}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
