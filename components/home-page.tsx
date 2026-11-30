import Link from "next/link";
import type { CSSProperties } from "react";
import { About } from "@/components/about";
import { Community } from "@/components/community";
import { Contributors } from "@/components/contributors";
import { getReleases } from "@/components/github-releases";
import { AppleIcon, DownloadIcon, GitHubIcon, LinuxIcon, WindowsIcon } from "@/components/icons";
import { Hero } from "@/components/hero";
import { getMessages, type Locale } from "@/components/i18n";
import { JsonLd } from "@/components/json-ld";
import { CONTRIBUTORS_URL, DOWNLOAD_URL, GITHUB_URL, UPSTREAM_URL } from "@/components/links";
import { Parity } from "@/components/parity";
import {
  absolute,
  ALTERNATE_NAMES,
  APP_ID,
  AUTHOR,
  OPERATING_SYSTEMS,
  ORGANIZATION_ID,
  SAME_AS,
  SITE_NAME,
  SITE_URL,
  WEBSITE_ID,
} from "@/components/site";

const PLATFORMS = [
  { id: "windows", name: "Windows", architecture: "x64", color: "#8ac8ff", icon: WindowsIcon },
  { id: "linux", name: "Linux", architecture: "x86_64", color: "#f2c76f", icon: LinuxIcon },
  { id: "macos", name: "macOS", architecture: "Apple Silicon", color: "#cfb9f5", icon: AppleIcon },
] as const;

const SCREENSHOTS = [
  "https://cdn.playsunrise.net/site/media/nether.webp",
  "https://cdn.playsunrise.net/site/media/village-800.webp",
  "https://cdn.playsunrise.net/site/media/night-800.webp",
  "https://cdn.playsunrise.net/site/media/underwater.webp",
];

// The home page in each language: app/(en)/page.tsx and app/es/page.tsx.
export async function HomePage({ locale }: { locale: Locale }) {
  const { meta, home: { closing: t, platforms } } = getMessages(locale);
  const releases = await getReleases();
  const game = releases?.find((r) => r.kind === "horizon");

  return (
    <main>
      <JsonLd
        data={{
          "@graph": [
            {
              "@type": "WebSite",
              "@id": WEBSITE_ID,
              url: SITE_URL,
              name: SITE_NAME,
              alternateName: ALTERNATE_NAMES,
              description: meta.description,
              inLanguage: locale,
              publisher: { "@id": ORGANIZATION_ID },
            },
            {
              "@type": "Organization",
              "@id": ORGANIZATION_ID,
              name: SITE_NAME,
              url: SITE_URL,
              logo: "https://cdn.playsunrise.net/site/icon-512.png",
              sameAs: SAME_AS,
            },
            {
              "@type": "SoftwareApplication",
              "@id": APP_ID,
              name: SITE_NAME,
              alternateName: ALTERNATE_NAMES,
              description: meta.description,
              url: SITE_URL,
              applicationCategory: "GameApplication",
              applicationSubCategory: "Minecraft: Java Edition client",
              operatingSystem: OPERATING_SYSTEMS,
              softwareVersion: game?.tag.replace(/^\D+/, ""),
              softwareRequirements:
                "A legally obtained copy of Minecraft: Java Edition 26.3",
              downloadUrl: absolute(DOWNLOAD_URL),
              releaseNotes: absolute("/releases"),
              screenshot: SCREENSHOTS,
              offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
              isAccessibleForFree: true,
              license: "https://opensource.org/license/mit",
              author: AUTHOR,
              isBasedOn: {
                "@type": "SoftwareApplication",
                name: "Horizon",
                url: UPSTREAM_URL,
              },
              publisher: { "@id": ORGANIZATION_ID },
              sameAs: [GITHUB_URL],
            },
          ],
        }}
      />
      <Hero locale={locale} />
      <section id="platforms" aria-labelledby="platforms-title" className="mx-auto w-full max-w-7xl scroll-mt-24 px-5 pt-8 sm:px-8 lg:px-12">
        <div className="platform-panel">
          <div className="platform-panel-intro">
            <h2 id="platforms-title" className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              {platforms.title}
            </h2>
            <p className="mt-2 max-w-lg leading-relaxed text-muted">{platforms.lead}</p>
          </div>
          <ul className="platform-grid">
            {PLATFORMS.map(({ id, name, architecture, color, icon: Icon }) => (
              <li key={id} className="platform-card">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="feature-icon"><Icon className="size-5" aria-hidden /></span>
                  <div>
                    <h3 className="font-display text-lg font-semibold">{name}</h3>
                    <p className="font-mono text-xs text-muted">{architecture}</p>
                  </div>
                </div>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">{platforms[id]}</p>
                <Link
                  href={DOWNLOAD_URL + "#" + id}
                  data-platform={id}
                  className="sun-button-secondary mt-4 inline-flex min-h-10 items-center justify-center px-3.5 text-sm"
                  style={{
                    "--button-fill": color,
                    "--button-hover": "color-mix(in srgb, " + color + " 80%, #fff)",
                    "--button-ink": "#101017",
                    "--button-stroke": color,
                    "--button-shadow": "color-mix(in srgb, " + color + " 52%, #000)",
                  } as CSSProperties}
                >
                  {platforms.download + " " + name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <About locale={locale} />
      <Community locale={locale} />
      <Parity locale={locale} />
      <Contributors locale={locale} />
      <section aria-labelledby="home-download-title" className="mx-auto w-full max-w-5xl px-5 pt-12 pb-10 sm:px-8 lg:px-10">
        <div className="border border-accent-ink/70 bg-surface px-6 py-8 text-center sm:px-10 sm:py-12" style={{ boxShadow: "0 5px 0 color-mix(in srgb, var(--accent-ink) 45%, var(--background)), inset 0 2px 0 var(--accent-ink)" }}>
          <h2 id="home-download-title" className="font-display text-3xl font-semibold tracking-tight text-accent-ink sm:text-4xl">
            {t.title}
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-base leading-relaxed text-pretty text-muted">{t.lead}</p>
          <div className="home-closing-actions mt-6 flex flex-wrap justify-center gap-3">
            <Link href={DOWNLOAD_URL} className="sun-button inline-flex min-h-12 items-center justify-center gap-2 px-5 py-2">
              <DownloadIcon className="size-4" />
              {t.download}
            </Link>
            <a href={GITHUB_URL} className="sun-button-secondary inline-flex min-h-12 items-center justify-center gap-2 px-5 py-2">
              <GitHubIcon className="size-4" />
              {t.github}
            </a>
            <a href={CONTRIBUTORS_URL} className="sun-button-secondary inline-flex min-h-12 items-center justify-center px-5 py-2">
              {t.contributors}
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
