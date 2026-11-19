import Link from "@/components/link";
import { getMessages, type Locale } from "@/components/i18n";
import { localePath } from "@/components/i18n-text";
import { GAME_URL } from "@/components/game-repo";
import { NEOFORGE_URL, PROFILER_HELPER_URL } from "@/components/links";
import { SunriseTeam } from "@/components/sunrise-team";

const CARDS = [
  { key: "horizon", href: null },
  { key: "neoforge", href: NEOFORGE_URL },
  { key: "modders", href: "/modding-team" },
  { key: "profiler", href: PROFILER_HELPER_URL },
  { key: "everyone", href: `${GAME_URL}/graphs/contributors` },
] as const;

// Eight sparks fly out from the card's corner when it is hovered or focused; a heart floats up after them.
const SPARKS = Array.from({ length: 8 }, (_, i) => {
  const a = (i / 8) * Math.PI * 2 + 0.3;
  return { dx: Math.round(Math.cos(a) * 34), dy: Math.round(Math.sin(a) * 34) };
});

// The home page's thanks, at the very end: the team, then everyone Sunrise is built with.
export function Thanks({ locale }: { locale: Locale }) {
  const { common, home } = getMessages(locale);
  const t = home.thanks;
  return (
    <section id="thanks" aria-labelledby="thanks-title" className="scroll-mt-14 pt-8 pb-24">
      <div className="mx-auto w-full max-w-6xl px-6 lg:px-10">
        <div className="reveal">
          <p className="text-sm font-medium text-muted">{t.eyebrow}</p>
          <h2 id="thanks-title" className="mt-5 font-display text-[clamp(2rem,3.6vw,3rem)] leading-[1.08] font-semibold tracking-[-0.03em] text-balance text-foreground">
            {t.title}
          </h2>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-pretty text-muted">{t.lead}</p>
        </div>

        <h3 className="mt-10 text-sm font-medium text-muted">{t.team}</h3>
        <SunriseTeam newTab={common.newTab} />

        <ul className="reveal mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CARDS.map(({ key, href }) => {
            const card = t.cards[key];
            const external = !!href?.startsWith("http");
            const inner = (
              <>
                <span aria-hidden className="thanks-burst">
                  {SPARKS.map((s, i) => (
                    <span key={i} className="thanks-spark" style={{ "--dx": `${s.dx}px`, "--dy": `${s.dy}px`, "--i": i } as React.CSSProperties} />
                  ))}
                  <span className="thanks-heart" />
                </span>
                <span className="block font-medium text-foreground">{card.title}</span>
                <span className="mt-1.5 block text-[14px] leading-relaxed text-muted">{card.body}</span>
                {external && <span className="sr-only"> {common.newTab}</span>}
              </>
            );
            const className = "thanks-card glass-panel soft-press relative block h-full rounded-2xl border border-line/60 p-5 focus-visible:outline-2 focus-visible:outline-accent";
            return (
              <li key={key}>
                {!href ? (
                  // a note of thanks, not a link
                  <div className={className}>
                    {inner}
                  </div>
                ) : external ? (
                  <a href={href} target="_blank" rel="noreferrer" className={className}>
                    {inner}
                  </a>
                ) : (
                  <Link href={localePath(locale, href)} className={className}>
                    {inner}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
