import Link from "@/components/link";
import type { ReactNode } from "react";
import {
  GitHubIcon,
  SunriseMark,
  MicrosoftIcon,
  MojangIcon,
  RustIcon,
} from "@/components/icons";
import { GAME_URL, gameBlob } from "@/components/game-repo";
import { getMessages, LOCALES, rich, type Locale } from "@/components/i18n";
import { localePath } from "@/components/i18n-text";
import { LanguageSwitch } from "@/components/language-switch";
import { GITHUB_URL, UPSTREAM_URL } from "@/components/links";
import { ORIGINAL_SITE_MAKER, profileUrl, TEAM } from "@/components/team";

const LEGAL = [{ href: "/privacy", key: "privacy" }] as const;

const MORE = [
  { href: "/faq", key: "faq" },
  { href: "/api-gaps", key: "apiGaps" },
  { href: "/modding-team", key: "moddingTeam" },
] as const;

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
  return <h2 className="text-sm font-medium text-muted">{children}</h2>;
}

export function SiteFooter({ locale }: { locale: Locale }) {
  const { common, footer: t } = getMessages(locale);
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
      <div className="mx-auto w-full max-w-6xl px-6 pt-14 pb-10 lg:px-10">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between md:gap-16">
          <Link
            href={localePath(locale, "/")}
            className="flex shrink-0 items-center gap-2 text-white"
          >
            <SunriseMark className="size-8" />
            <span className="font-display text-[19px] font-semibold tracking-[-0.02em]">
              Sunrise
            </span>
          </Link>
          <div className="flex max-w-xl items-center gap-4 md:flex-row-reverse md:text-right">
            <p className="text-[15px] leading-relaxed font-medium text-pretty text-white/80">
              {t.disclaimer}
            </p>
            <span className="flex shrink-0 items-center gap-3 text-white/45">
              <MojangIcon className="size-6" />
              <MicrosoftIcon className="size-5" />
            </span>
          </div>
        </div>

        <div className="mt-12 grid gap-10 text-sm leading-relaxed text-pretty text-muted md:grid-cols-3 md:gap-12">
          <div>
            <Heading>{t.whoTitle}</Heading>
            <p className="mt-3">
              {rich(t.who, {
                members: () => new Intl.ListFormat(locale).format(TEAM.map(({ name }) => name)),
                team: inner(localePath(locale, "/#about")),
                horizon: out(UPSTREAM_URL),
                umut: out(profileUrl("UMCEKO")),
                xmilon: out(profileUrl("Xmilon")),
                anthony: out(ORIGINAL_SITE_MAKER.url),
                github: out(GITHUB_URL),
              })}
            </p>
          </div>
          <div>
            <Heading>{t.licencesTitle}</Heading>
            <p className="mt-3">
              {rich(t.licences, {
                // main, not GAME_REF: release/sunrise predates the licence change and has neither file as it is now.
                shield: out(`${GAME_URL}/blob/main/LICENSE`),
                mit: out(`${GAME_URL}/blob/main/LICENSES/MIT-Horizon.txt`),
                ofl: out("https://openfontlicense.org"),
              })}
            </p>
          </div>
          <div>
            <Heading>{t.privacyTitle}</Heading>
            <p className="mt-3">
              {rich(t.privacy, {
                github: out(GITHUB_PRIVACY_URL),
                telemetry: out(gameBlob("docs/telemetry.md")),
              })}
            </p>
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
              {LEGAL.map(({ href, key }) => (
                <Link key={href} href={href} className={LEGAL_LINK}>
                  {t.legal[key]}
                </Link>
              ))}
            </p>
          </div>
        </div>

        <nav
          aria-label={t.linksLabel}
          className="mt-10 flex flex-wrap gap-x-5 gap-y-2 text-sm"
        >
          {MORE.map(({ href, key }) => (
            <Link
              key={href}
              href={localePath(locale, href)}
              className={LEGAL_LINK}
            >
              {t.links[key]}
            </Link>
          ))}
        </nav>

        <div className="mt-6 flex flex-col gap-4 border-t border-white/[0.08] pt-6 text-sm text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2">
            {t.madeInRust}
            <RustIcon className="size-4" />
          </p>
          {/* One line on every width, so the language links add no height (horizon-site#29). */}
          <div className="flex items-center gap-4">
            <LanguageSwitch
              languages={LOCALES.filter((l) => l !== locale).map((l) => ({
                locale: l,
                name: getMessages(l).languageName,
              }))}
              className="transition-colors hover:text-white"
            />
            <a
              href={GITHUB_URL}
              className="inline-flex items-center gap-2 transition-colors hover:text-white"
            >
              <GitHubIcon className="size-4" />
              {GITHUB_URL.replace("https://github.com/", "")}
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
