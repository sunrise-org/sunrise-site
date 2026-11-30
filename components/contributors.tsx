import { cacheLife, cacheTag } from "next/cache";
import { ContributorDirectory, type Contributor } from "@/components/contributor-directory";
import { TAGS } from "@/components/github-fresh";
import { githubFetch } from "@/components/github-api";
import { format, getMessages, NUMBER_LOCALE, type Locale } from "@/components/i18n";
import { GitHubIcon } from "@/components/icons";
import { MOD_API_REPO, MOD_API_REPO_URL } from "@/components/links";
import { memberOf } from "@/components/team";

// Include Horizon's inherited history alongside new contributions to Ari's fork.
const REPO = MOD_API_REPO;

const NOT_PEOPLE = new Set(["claude", "cursoragent", "noreply"]);

type GitHubContributor = { login: string; avatar_url: string; html_url: string; contributions: number; type: string };

export async function getContributors(): Promise<Contributor[] | null> {
  "use cache";
  cacheTag(TAGS.apiGaps);
  const all: GitHubContributor[] = [];
  try {
    for (let page = 1; page <= 5; page++) {
      const res = await githubFetch(`/repos/${REPO}/contributors?per_page=100&page=${page}`);
      if (!res.ok) throw new Error(`GitHub responded ${res.status} ${res.statusText}`);
      const batch: GitHubContributor[] = await res.json();
      all.push(...batch);
      if (batch.length < 100) break;
    }
  } catch (error) {
    console.error(`Couldn't load contributors for ${REPO}:`, error);
    cacheLife("minutes");
    return null;
  }

  cacheLife("hours");
  return all
    .filter((c) => c.type === "User" && !NOT_PEOPLE.has(c.login))
    .map((c) => ({ login: c.login, name: memberOf(c.login)?.name, avatar: c.avatar_url, url: c.html_url, commits: c.contributions }));
}

export async function Contributors({ locale }: { locale: Locale }) {
  const { common, home: { contributors: t } } = getMessages(locale);
  const contributors = await getContributors();
  const count = contributors?.length ?? 0;
  const number = (n: number) => n.toLocaleString(NUMBER_LOCALE[locale]);

  return (
    <section id="contributors" aria-labelledby="contributors-title" className="scroll-mt-24 pb-8">
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-12">
        <div className="flex flex-wrap items-end justify-between gap-5 border-b border-line pb-6">
          <div>
            <p className="text-sm font-medium text-accent-ink">{t.eyebrow}</p>
            <h2 id="contributors-title" className="mt-3 font-display text-[clamp(2rem,3.6vw,3rem)] leading-tight font-semibold tracking-tight text-balance">
              {count ? format(t.title, { n: number(count) }) : t.titleFallback}
            </h2>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-muted">{format(t.lead, { repo: REPO })}</p>
          </div>
          <a
            href={MOD_API_REPO_URL + "/graphs/contributors"}
            target="_blank"
            rel="noreferrer"
            className="sun-button-secondary inline-flex min-h-11 items-center gap-2 px-4 py-2 text-sm"
          >
            <GitHubIcon className="size-4" aria-hidden />
            {t.all}
            <span className="sr-only"> {common.newTab}</span>
          </a>
        </div>

        {contributors && count > 0 ? (
          <ContributorDirectory contributors={contributors} locale={locale} labels={t} newTab={common.newTab} />
        ) : (
          <p className="mt-5 border border-line bg-surface p-4 text-muted">
            {contributors === null ? t.unavailable : t.noEntries}
          </p>
        )}
      </div>
    </section>
  );
}
