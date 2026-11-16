import Link from "@/components/link";
import type { ReactNode } from "react";
import {
  GitHubIcon,
  SunriseMark,
} from "@/components/icons";
import { gameBlob, GAME_LICENSE_URL, GAME_URL } from "@/components/game-repo";
import { getMessages, LOCALES, rich, type Locale } from "@/components/i18n";
import { localePath } from "@/components/i18n-text";
import { LanguageSwitch } from "@/components/language-switch";
import { MotionToggle } from "@/components/motion-toggle";
import { GITHUB_URL, UPSTREAM_URL } from "@/components/links";
import { profileUrl, TEAM } from "@/components/team";

const LEGAL_LINK =
  "font-medium text-muted underline decoration-accent/40 underline-offset-4 transition-colors hover:text-foreground hover:decoration-accent/40";

const GITHUB_PRIVACY_URL =
  "https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement";

function Out({
  href,
  newTab,
  children,
}: {
  href: string;
  newTab: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="text-muted underline decoration-accent/40 underline-offset-4 transition-colors hover:text-foreground hover:decoration-accent/40"
    >
      {children}
      <span className="sr-only"> {newTab}</span>
    </a>
  );
}

function Heading({ children }: { children: ReactNode }) {
  return <h2 className="text-sm font-semibold text-foreground">{children}</h2>;
}

export function SiteFooter({ locale }: { locale: Locale }) {
  const { common, header, footer: t } = getMessages(locale);
  const out = (href: string) =>
    function OutLink(chunks: string) {
      return (
        <Out href={href} newTab={common.newTab}>
          {chunks}
        </Out>
      );
    };
  const inner = (href: string) =>
    function InnerLink(chunks: string) {
      return (
        <Link
          href={href}
          className="underline decoration-white/25 underline-offset-4 transition-colors hover:text-white"
        >
          {chunks}
        </Link>
      );
    };
  return (
    <footer className="footer-horizon mt-auto">
      <div className="footer-frame mx-auto max-w-6xl px-6 pt-10 pb-8 sm:pt-12 lg:px-10">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-[1.4fr_1fr_1fr]">
          <div className="col-span-2 lg:col-span-1">
            <Link href={localePath(locale, "/")} className="inline-flex items-center gap-2 text-foreground">
              <SunriseMark className="size-8" /><span className="text-xl font-semibold">Sunrise</span>
            </Link>
            <p className="mt-4 max-w-xs text-base font-medium leading-relaxed text-accent-ink">{t.values}</p>
          </div>
          <nav aria-label={t.start}>
            <Heading>{t.start}</Heading>
            <ul className="mt-4 space-y-3 text-sm text-muted">
              {[{href:"/download",text:header.download},{href:"/docs",text:header.nav.docs},{href:"/mods",text:header.nav.mods},{href:"/releases",text:header.nav.releases},{href:"/news",text:header.nav.news},{href:"/faq",text:header.nav.faq}].map(({href,text}) => (
                <li key={href}><Link href={localePath(locale, href)} className="hover:text-foreground">{text}</Link></li>
              ))}
            </ul>
          </nav>
          <nav aria-label={t.project}>
            <Heading>{t.project}</Heading>
            <ul className="mt-4 space-y-3 text-sm text-muted">
              {[{href:"/#about",key:"about"},{href:"/team",key:"team"},{href:"/development",key:"development"},{href:"/modding-team",key:"moddingTeam"}].map(({href,key}) => (
                <li key={key}><Link href={localePath(locale,href)} className="hover:text-foreground">{t.links[key as keyof typeof t.links]}</Link></li>
              ))}
              <li><a href={GITHUB_URL} className="inline-flex items-center gap-2 hover:text-foreground"><GitHubIcon className="size-4"/>GitHub</a></li>
            </ul>
          </nav>
        </div>

        <details className="footer-details mt-10 border-y border-line/60 py-4">
          <summary className="cursor-pointer text-sm font-medium text-muted hover:text-foreground">{t.details}</summary>
          <div className="mt-6 grid gap-8 pb-4 text-sm leading-7 text-muted lg:grid-cols-2">
            <section>
              <Heading>{t.whoTitle}</Heading>
              <p className="mt-3 max-w-[62ch]">{rich(t.who, {
                members: () => new Intl.ListFormat(locale).format(TEAM.map(({name})=>name)),
                team: inner(localePath(locale,"/team")), horizon: out(UPSTREAM_URL),
                umut: out(profileUrl("UMCEKO")), xmilon: out(profileUrl("Xmilon")), github: out(GITHUB_URL),
              })}</p>
            </section>
            <div className="space-y-6">
              <section><Heading>{t.licencesTitle}</Heading><p className="mt-3 max-w-[62ch]">{rich(t.licences,{polyform:out(GAME_LICENSE_URL),mit:out(`${GAME_URL}/blob/main/LICENSES/MIT-Horizon.txt`),ofl:out("https://openfontlicense.org")})}</p></section>
              <section><Heading>{t.privacyTitle}</Heading><p className="mt-3 max-w-[62ch]">{rich(t.privacy,{github:out(GITHUB_PRIVACY_URL),telemetry:out(gameBlob("docs/telemetry.md"))})}</p></section>
            </div>
          </div>
        </details>

        <p className="mt-6 max-w-[72ch] text-[13px] leading-relaxed text-muted">{t.disclaimer}</p>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 text-sm text-muted">
          <Link href={localePath(locale,"/privacy")} className={LEGAL_LINK}>{t.legal.privacy}</Link>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <MotionToggle pause={t.motionPause} play={t.motionPlay} className="inline-flex min-h-11 items-center gap-1.5 hover:text-foreground"/>
            <LanguageSwitch languages={LOCALES.filter(l=>l!==locale).map(l=>({locale:l,name:getMessages(l).languageName}))} className="inline-flex min-h-11 items-center hover:text-foreground"/>
          </div>
        </div>
      </div>
    </footer>
  );
}
