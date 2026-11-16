import type { ReactNode } from "react";
import { getLauncherRelease, getReleases, launcherBuild } from "@/components/github-releases";
import { DawnBackdrop } from "@/components/dawn-backdrop";
import { getMessages, type Locale } from "@/components/i18n";
import { PointerGlow } from "@/components/pointer-glow";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

// What every page draws inside <body>; src/layouts/Page.astro writes <html lang>, <head> and <body> around it.
export async function SiteBody({ locale, children }: { locale: Locale; children: ReactNode }) {
  const [releases, launcher] = await Promise.all([getReleases(), getLauncherRelease()]);
  return (
    <>
      <DawnBackdrop />
      <PointerGlow />
      <SiteHeader locale={locale} t={getMessages(locale).header} releaseIds={releases?.map((release) => release.id) ?? []} launcher={launcherBuild(launcher)} />
      {children}
      <SiteFooter locale={locale} />
    </>
  );
}
