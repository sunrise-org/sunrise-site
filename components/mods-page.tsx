import { getMessages, NUMBER_LOCALE, type Locale } from "@/components/i18n";
import { getCollections, getModRatings, getMods } from "@/components/mods-data";
import { ModsList } from "@/components/mods-list";
import { OFFICIAL_MODS, summarize } from "@/components/mods-logic";

// The list's own words are translated; what the registry holds (names, summaries, authors) stays as its authors wrote it.
export async function ModsPage({ locale }: { locale: Locale }) {
  const t = getMessages(locale).mods;
  const [mods, ratings, collections] = await Promise.all([getMods(), getModRatings(), getCollections()]);

  return (
    <main id="main-content" tabIndex={-1}>
      <section className="pt-28 pb-16 sm:pt-32 sm:pb-20">
        <div className="mx-auto w-full max-w-6xl px-6 lg:px-10">
          <h1 className="sr-only">{t.srTitle}</h1>
          {mods ? (
            <ModsList projects={mods.map(summarize)} ratings={ratings} collections={collections} t={t.list} locale={locale} numberLocale={NUMBER_LOCALE[locale]} />
          ) : (
            <div className="rounded-2xl bg-surface px-6 py-10">
              <h2 className="font-display text-2xl font-semibold tracking-[-0.02em] text-foreground">{t.unreachable.title}</h2>
              <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-muted">{t.unreachable.body}</p>
              <a href={OFFICIAL_MODS} className="mt-4 inline-flex text-sm font-medium text-accent-ink underline underline-offset-4 hover:text-foreground">
                {t.unreachable.link}
              </a>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
