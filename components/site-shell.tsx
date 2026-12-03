import type { ReactNode } from "react";
import { getLauncherRelease, getReleases, launcherBuild } from "@/components/github-releases";
import { DawnBackdrop } from "@/components/dawn-backdrop";
import { getMessages, type Locale } from "@/components/i18n";
import { PointerGlow } from "@/components/pointer-glow";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { CatVisitors } from "@/components/cat-visitors";

// What every page draws inside <body>; src/layouts/Page.astro writes <html lang>, <head> and <body> around it.
export async function SiteBody({ locale, children }: { locale: Locale; children: ReactNode }) {
  const [releases, launcher] = await Promise.all([getReleases(), getLauncherRelease()]);
  return (
    <>
      <script src="/renderer.js" />
      <DawnBackdrop />
      <PointerGlow />
      <script src="/unseen.js" data-ids={(releases ?? []).map((release) => release.id).join(",")} />
      <SiteHeader locale={locale} t={getMessages(locale).header} disclaimer={getMessages(locale).footer.disclaimer} releaseIds={releases?.map((release) => release.id) ?? []} launcher={launcherBuild(launcher)} />
      {children}
      <CatVisitors locale={locale} />
      <SiteFooter locale={locale} />
    </>
  );
}
