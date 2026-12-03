// Page metadata (the subset of Next.js's Metadata the pages use) and its <head> tags, in the order Next.js wrote them.

export type OgImage = { url: string; type?: string; width?: number; height?: number; alt?: string };
type Robots = { index?: boolean; follow?: boolean; nocache?: boolean; googleBot?: Record<string, boolean | string | number> };

export type Metadata = {
  metadataBase?: URL;
  title?: string;
  description?: string;
  applicationName?: string;
  keywords?: string[];
  authors?: { name: string; url?: string }[];
  creator?: string;
  publisher?: string;
  category?: string;
  referrer?: string;
  formatDetection?: { telephone?: boolean; address?: boolean; email?: boolean };
  alternates?: { canonical?: string; languages?: Record<string, string> };
  openGraph?: { type?: string; siteName?: string; locale?: string; url?: string; title?: string; description?: string; images?: OgImage[] };
  twitter?: { card?: string; title?: string; description?: string; images?: OgImage[] };
  robots?: Robots;
  icons?: string;
};

export type Viewport = { themeColor?: string; colorScheme?: string };

// The perf viewer's root layout set no viewport colours.
export const NO_VIEWPORT: Viewport = {};

const escape = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const meta = (key: "name" | "property", name: string, content: string | number | undefined) =>
  content === undefined || content === "" ? "" : `<meta ${key}="${name}" content="${escape(String(content))}">`;
const link = (attrs: Record<string, string | undefined>) =>
  `<link ${Object.entries(attrs)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${k}="${escape(v!)}"`)
    .join(" ")}>`;

// A layout's metadata under a page's: the page's keys win whole, as Next.js merges them.
export function mergeMetadata(...layers: (Metadata | undefined)[]): Metadata {
  return Object.assign({}, ...layers.filter(Boolean));
}

function robotsContent(r: Robots | Record<string, boolean | string | number>) {
  const out: string[] = [];
  if ("index" in r && r.index !== undefined) out.push(r.index ? "index" : "noindex");
  if ("follow" in r && r.follow !== undefined) out.push(r.follow ? "follow" : "nofollow");
  if ("nocache" in r && r.nocache) out.push("nocache");
  for (const key of ["max-video-preview", "max-image-preview", "max-snippet"]) {
    const value = (r as Record<string, unknown>)[key];
    if (value !== undefined) out.push(`${key}:${value}`);
  }
  return out.join(", ");
}

export function headTags(m: Metadata, viewport: Viewport, base: string): string {
  const abs = (path: string) => {
    if (/^https?:\/\//.test(path)) return path;
    const url = new URL(path, base).toString();
    return path === "/" || path === "" ? url.replace(/\/$/, "") : url;
  };
  const tags: string[] = [
    `<meta charset="utf-8">`,
    `<meta name="viewport" content="width=device-width, initial-scale=1">`,
    meta("name", "theme-color", viewport.themeColor),
    meta("name", "color-scheme", viewport.colorScheme),
    m.title ? `<title>${escape(m.title)}</title>` : "",
    meta("name", "description", m.description),
    meta("name", "application-name", m.applicationName),
    ...(m.authors ?? []).flatMap((a) => [a.url ? link({ rel: "author", href: a.url }) : "", meta("name", "author", a.name)]),
    link({ rel: "manifest", href: "/manifest.webmanifest" }),
    meta("name", "keywords", m.keywords?.join(",")),
    meta("name", "referrer", m.referrer),
    meta("name", "creator", m.creator),
    meta("name", "publisher", m.publisher),
    m.robots ? meta("name", "robots", robotsContent(m.robots)) : "",
    m.robots?.googleBot ? meta("name", "googlebot", robotsContent(m.robots.googleBot)) : "",
    meta("name", "category", m.category),
    m.alternates?.canonical ? link({ rel: "canonical", href: abs(m.alternates.canonical) }) : "",
    ...Object.entries(m.alternates?.languages ?? {}).map(([lang, path]) => link({ rel: "alternate", hreflang: lang, href: abs(path) })),
    m.formatDetection
      ? meta(
          "name",
          "format-detection",
          Object.entries(m.formatDetection)
            .filter(([, on]) => on === false)
            .map(([k]) => `${k}=no`)
            .join(", "),
        )
      : "",
  ];
  const og = m.openGraph;
  if (og) {
    tags.push(meta("property", "og:title", og.title), meta("property", "og:description", og.description));
    if (og.url) tags.push(meta("property", "og:url", abs(og.url)));
    tags.push(meta("property", "og:site_name", og.siteName), meta("property", "og:locale", og.locale));
    for (const image of og.images ?? []) {
      tags.push(
        meta("property", "og:image", abs(image.url)),
        meta("property", "og:image:type", image.type),
        meta("property", "og:image:width", image.width),
        meta("property", "og:image:height", image.height),
        meta("property", "og:image:alt", image.alt),
      );
    }
    tags.push(meta("property", "og:type", og.type));
  }
  const tw = m.twitter;
  if (tw) {
    tags.push(meta("name", "twitter:card", tw.card), meta("name", "twitter:title", tw.title), meta("name", "twitter:description", tw.description));
    for (const image of tw.images ?? []) {
      tags.push(
        meta("name", "twitter:image", abs(image.url)),
        meta("name", "twitter:image:alt", image.alt),
        meta("name", "twitter:image:type", image.type),
        meta("name", "twitter:image:width", image.width),
        meta("name", "twitter:image:height", image.height),
      );
    }
  }
  if (m.icons) tags.push(link({ rel: "icon", href: "/favicon.ico", sizes: "48x48", type: "image/x-icon" }), link({ rel: "icon", href: m.icons }));
  else {
    tags.push(
      link({ rel: "icon", href: "/favicon.ico", sizes: "48x48", type: "image/x-icon" }),
      link({ rel: "icon", href: "/icon.svg", sizes: "any", type: "image/svg+xml" }),
      link({ rel: "apple-touch-icon", href: "/apple-icon.png", sizes: "180x180", type: "image/png" }),
    );
  }
  return tags.filter(Boolean).join("\n");
}
