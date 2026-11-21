import { GAME_REPO, ISSUES_URL, gameBlob } from "@/components/game-repo";
import { getMessages } from "@/components/i18n";
import { pageMetadata } from "@/components/site";

// Sunrise's mod API gaps doc, on the game repo's main.
const GAPS_URL = gameBlob("docs/design/mod-api/host-helpers-and-remaining-gaps.md");

const { development: t, common } = getMessages("en");

export const metadata = pageMetadata({ ...t.meta, path: "/development" });

const LINK = "text-[#fbe2c4] underline decoration-[#fbe2c4]/40 underline-offset-4 transition-colors hover:text-white";

function Card({ title, text, href, label }: { title: string; text: string; href: string; label: string }) {
  return (
    <section className="glass-panel rounded-2xl border border-line/60 px-6 py-6 sm:px-8 sm:py-7">
      <h2 className="font-display text-[1.3rem] leading-tight font-semibold tracking-[-0.02em] text-white">{title}</h2>
      <p className="mt-3 text-[15px] leading-relaxed text-muted">{text}</p>
      <a href={href} target="_blank" rel="noreferrer" className={`mt-3 inline-flex ${LINK}`}>
        {label}
        <span className="sr-only"> {common.newTab}</span>
      </a>
    </section>
  );
}

export default function DevelopmentPage() {
  return (
    <main id="main-content" tabIndex={-1}>
      <article className="mx-auto w-full max-w-3xl px-6 pt-32 pb-20 text-[16px] leading-relaxed text-pretty text-muted sm:pt-40 sm:pb-28 lg:px-10">
        <p className="text-sm font-medium text-muted">{t.kicker}</p>
        <h1 className="mt-4 font-display text-[clamp(2.25rem,6vw,4rem)] leading-[1.04] font-semibold tracking-[-0.035em] text-foreground">
          <span className="block">{t.title}</span>
        </h1>
        <p className="mt-6 text-lg text-white/70">{t.lead}</p>

        <div className="mt-10 space-y-4">
          <Card title={t.board.title} text={t.board.text} href={ISSUES_URL} label={t.board.link} />
          <Card title={t.repo.title} text={t.repo.text} href={`https://github.com/${GAME_REPO}`} label={t.repo.link} />
          <Card title={t.gaps.title} text={t.gaps.text} href={GAPS_URL} label={t.gaps.link} />
        </div>
      </article>
    </main>
  );
}
