import { ContributorsLive } from "@/components/contributors-live";
import { getContributors, getSitePulls } from "@/components/contributors-data";
import { getMessages, NUMBER_LOCALE, type Locale } from "@/components/i18n";

export { getContributors, getSitePulls } from "@/components/contributors-data";

export async function Contributors({ locale }: { locale: Locale }) {
  const { common, home } = getMessages(locale);
  const [contributors, pulls] = await Promise.all([getContributors(), getSitePulls()]);
  return <ContributorsLive contributors={contributors} pulls={pulls} t={home.contributors} numberLocale={NUMBER_LOCALE[locale]} newTab={common.newTab} />;
}
