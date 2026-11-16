"use client";

import Image from "@/components/image";
import { REPO, type Contributor } from "@/components/contributors-data";
import type { Messages } from "@/components/i18n";
import { format, rich } from "@/components/i18n-text";
import { ClaudeIcon, ExternalLinkIcon } from "@/components/icons";
import { MOD_API_REPO_URL } from "@/components/links";
import { avatarUrl, memberOf, ORIGINAL_SITE_MAKER, profileUrl, SITE_MAKERS, SITE_REPO } from "@/components/team";
import { liveContributors, useLive } from "@/lib/live";

const FEATURED = 6;

type T = Messages["home"]["contributors"];
type Card = { name: string; detail: string; avatar: string; url: string };

// The home page's credits: the contributors at build time, then GitHub's list as it is now (the site makers' counts stay as built).
export function ContributorsLive({
  contributors: prerendered,
  pulls,
  t,
  numberLocale,
  newTab,
}: {
  contributors: Contributor[] | null;
  pulls: Record<string, number> | null;
  t: T;
  numberLocale: string;
  newTab: string;
}) {
  const contributors = useLive(prerendered, liveContributors);
  const commitCount = (n: number) => (n === 1 ? t.oneCommit : format(t.commits, { n: n.toLocaleString(numberLocale) }));
  const committerCard = (c: Contributor): Card => ({
    name: c.login,
    detail: commitCount(c.commits),
    avatar: c.avatar,
    url: c.url,
  });
  const cards: Card[] = contributors?.slice(0, FEATURED).map(committerCard) ?? [];
  const rest = contributors?.slice(FEATURED) ?? [];
  const pullCount = (n: number) => (n === 1 ? t.onePull : format(t.pulls, { n: n.toLocaleString(numberLocale) }));
  const siteCards: Card[] = [
    ...SITE_MAKERS.map((login) => ({
      name: memberOf(login)?.name ?? login,
      detail: pulls?.[login] !== undefined ? pullCount(pulls[login]) : t.webDeveloper,
      avatar: avatarUrl(login),
      url: profileUrl(login),
    })),
    { ...ORIGINAL_SITE_MAKER, detail: t.originalSite },
  ];

  return (
    <section id="contributors" aria-labelledby="contributors-title" className="scroll-mt-14 pb-8">
      <div className="mx-auto w-full max-w-6xl px-6 lg:px-10">
        <div className="reveal flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-white/60">{t.eyebrow}</p>
            <h2
              id="contributors-title"
              className="group mt-5 font-display text-[clamp(2rem,3.6vw,3rem)] leading-[1.08] font-semibold tracking-[-0.03em] text-balance text-white"
            >
              {contributors ? (
                <span className="relative">
                  {format(t.title, { n: contributors.length })}
                  <span
                    aria-hidden
                    className="pointer-events-none absolute bottom-[0.2em] left-full ml-3 hidden translate-y-1 items-center gap-1.5 font-sans text-lg font-medium tracking-normal whitespace-nowrap text-[#d97757] opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100 sm:flex"
                  >
                    {rich(t.claude, {
                      claude: () => <ClaudeIcon className="size-[1.1em] transition-transform duration-700 group-hover:rotate-90" />,
                    })}
                  </span>
                </span>
              ) : (
                t.titleFallback
              )}
            </h2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-pretty text-white/60">
              {format(t.lead, { repo: REPO })}
            </p>
          </div>
          <a
            href={`${MOD_API_REPO_URL}/graphs/contributors`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-1.5 text-[15px] font-medium text-accent-ink underline decoration-accent-ink/40 underline-offset-4 transition-colors hover:text-[#fbe2c4] hover:decoration-[#fbe2c4]"
          >
            {t.all}
            <ExternalLinkIcon className="size-4" />
            <span className="sr-only">{newTab}</span>
          </a>
        </div>

        <CardList cards={cards} />

        {rest.length > 0 && (
          <ul className="reveal mt-6 flex flex-wrap gap-2">
            {rest.map((c) => (
              <li key={c.login}>
                <a
                  href={c.url}
                  target="_blank"
                  rel="noreferrer"
                  title={`${c.login} · ${commitCount(c.commits)}`}
                  className="block rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent-ink"
                >
                  <Image
                    src={c.avatar}
                    alt={c.login}
                    width={40}
                    height={40}
                    className="size-10 rounded-full bg-white/[0.06] transition-transform motion-safe:hover:-translate-y-0.5"
                  />
                </a>
              </li>
            ))}
          </ul>
        )}

        <div className="reveal mt-16">
          <h3 className="font-display text-xl font-semibold tracking-[-0.02em] text-white">{t.siteTitle}</h3>
          <p className="mt-2 max-w-md text-[15px] leading-relaxed text-pretty text-white/60">{format(t.siteLead, { repo: SITE_REPO })}</p>
          <CardList cards={siteCards} />
        </div>
      </div>
    </section>
  );
}

function CardList({ cards }: { cards: Card[] }) {
  return (
    <ul className="reveal mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map((c) => (
        <li key={c.name} className="flex">
          <a
            href={c.url}
            target="_blank"
            rel="noreferrer"
            className="flex w-full items-center gap-4 rounded-xl bg-white/[0.04] p-4 transition-colors outline-none hover:bg-white/[0.08] focus-visible:ring-2 focus-visible:ring-accent-ink"
          >
            <Image src={c.avatar} alt="" width={48} height={48} className="size-12 shrink-0 rounded-full" />
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-medium text-white">{c.name}</span>
              <span className="block text-sm text-white/50">{c.detail}</span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
