// The shapes of Next.js's metadata files (sitemap, robots, manifest) and the text Next.js wrote for each.
// eslint-disable-next-line @typescript-eslint/no-namespace -- Next.js's MetadataRoute shape, so routes/files kept their code
export declare namespace MetadataRoute {
  type Sitemap = {
    url: string;
    lastModified?: string | Date;
    changeFrequency?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
    priority?: number;
    alternates?: { languages?: Record<string, string> };
  }[];
  type Robots = { rules: { userAgent: string; allow?: string | string[]; disallow?: string | string[] }; sitemap?: string };
  type Manifest = Record<string, unknown>;
}

const xml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export function sitemapXml(entries: MetadataRoute.Sitemap): string {
  const alternates = entries.some((e) => e.alternates?.languages);
  const out = [`<?xml version="1.0" encoding="UTF-8"?>`, `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${alternates ? ` xmlns:xhtml="http://www.w3.org/1999/xhtml"` : ""}>`];
  for (const e of entries) {
    out.push("<url>", `<loc>${xml(e.url)}</loc>`);
    for (const [lang, href] of Object.entries(e.alternates?.languages ?? {})) out.push(`<xhtml:link rel="alternate" hreflang="${lang}" href="${xml(href)}" />`);
    if (e.lastModified) out.push(`<lastmod>${e.lastModified instanceof Date ? e.lastModified.toISOString() : e.lastModified}</lastmod>`);
    if (e.changeFrequency) out.push(`<changefreq>${e.changeFrequency}</changefreq>`);
    if (e.priority !== undefined) out.push(`<priority>${e.priority}</priority>`);
    out.push("</url>");
  }
  out.push("</urlset>", "");
  return out.join("\n");
}

export function robotsTxt(r: MetadataRoute.Robots): string {
  const list = (v?: string | string[]) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
  const lines = [`User-Agent: ${r.rules.userAgent}`, ...list(r.rules.allow).map((p) => `Allow: ${p}`), ...list(r.rules.disallow).map((p) => `Disallow: ${p}`), ""];
  if (r.sitemap) lines.push(`Sitemap: ${r.sitemap}`, "");
  return lines.join("\n");
}
