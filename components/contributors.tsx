import { ContributorsLive } from "@/components/contributors-live";
import { getContributors } from "@/components/contributors-data";
import { getMessages, NUMBER_LOCALE, type Locale } from "@/components/i18n";

export { getContributors } from "@/components/contributors-data";

export async function Contributors({ locale }: { locale: Locale }) {
  const { common, home } = getMessages(locale);
  const contributors = await getContributors();
  return <ContributorsLive contributors={contributors} t={home.contributors} numberLocale={NUMBER_LOCALE[locale]} newTab={common.newTab} />;
}
