// Writes the Caddyfile that serves dist/: the site's headers, a hash-based CSP, Next.js's old redirects, and its URLs.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { mergeRedirects, readBookRedirects, siteRedirects } from "./book-redirects.mjs";

const CDN = "https://cdn.playsunrise.net";
// Cloudflare Web Analytics' edge-injected beacon loads from here (a versioned path) and reports to this site's own /cdn-cgi/rum.
export const CF_BEACON = "https://static.cloudflareinsights.com/beacon.min.js/";

// Every inline script a browser would run, hashed; data blocks (JSON-LD) aren't run, so they need none.
export function inlineScriptHashes(html) {
  const out = [];
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\bsrc\s*=/i.test(m[1])) continue;
    const type = /\btype\s*=\s*["']?([^"'\s>]+)/i.exec(m[1])?.[1]?.toLowerCase();
    if (type && type !== "module" && type !== "text/javascript" && type !== "application/javascript") continue;
    out.push(`'sha256-${createHash("sha256").update(m[2], "utf8").digest("base64")}'`);
  }
  return out;
}

export function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile() && e.name.endsWith(".html"))
    .map((e) => join(e.parentPath, e.name));
}

// One policy for every page; style-src keeps 'unsafe-inline' for React's style attributes, script-src never has it.
export function contentSecurityPolicy(hashes, { perf = false } = {}) {
  return [
    "default-src 'self'",
    ["script-src 'self'", CF_BEACON, ...(perf ? ["'wasm-unsafe-eval'"] : []), ...hashes].join(" "),
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${CDN}`,
    "font-src 'self'",
    perf ? "connect-src 'self' http://127.0.0.1:* http://localhost:*" : "connect-src 'self'",
    "media-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export const SITE_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  "Cross-Origin-Opener-Policy": "same-origin",
};

// The staff pages, the forms and the launcher: never cached, never indexed, never framed (next.config.ts's privateHeaders).
export const PRIVATE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
};

// The docs pages sunrise-site main renamed or retired since release/sunrise, which search engines still list (to their new page, or /docs).
export const DOC_REDIRECTS = Object.entries(JSON.parse(readFileSync(new URL("./doc-redirects.json", import.meta.url), "utf8")));

// next.config.ts's redirects, each a 308 like Next.js's permanent ones.
export const NEXT_REDIRECTS = [
  ["/docs/how-horizon-is-built", "/docs/how-sunrise-is-built"],
  ["/api-gaps", "/development"],
  ["/docs/content-mods", "/docs/modding/how-to/content-mods"],
  ["/server", "/docs/hosting"],
  ["/server.html", "/docs/hosting"],
  ["/benchmarks", "/"],
  ["/es/benchmarks", "/es"],
  ["/roadmap", "/team"],
  ["/hub", "/team"],
  ["/hub/market", "/team"],
  ["/launcher", "/download"],
  ["/stats", "/"],
  ["/es/stats", "/es"],
  ["/artists", "/"],
  ["/es/artists", "/es"],
  ["/staff", "/hub/sign-in"],
  ["/staff/help", "/hub/staff-help"],
  ["/staff/team", "/hub/team"],
  ["/staff/mod", "/hub/mod"],
  ["/staff/setup", "/hub/setup"],
];

// The modding book's own, synced with it (scripts/book-redirects.mjs): the pages the game's book removed or renamed.
export const BOOK_REDIRECTS = siteRedirects(readBookRedirects());

export const REDIRECTS = mergeRedirects({ "next.config.ts": NEXT_REDIRECTS, "scripts/doc-redirects.json": DOC_REDIRECTS, "the book's redirects.json": BOOK_REDIRECTS });

// A redirect must not hide a page that exists, and must land on one.
export function checkRedirects(dist, redirects = REDIRECTS) {
  const page = (path) => existsSync(`${dist}${path === "/" ? "/index" : path}.html`);
  const problems = [];
  for (const [from, to] of redirects) {
    if (page(from)) problems.push(`${from} is a page; its redirect would hide it`);
    if (!page(to.split("#")[0])) problems.push(`${from} redirects to ${to}, which isn't a page`);
  }
  return problems;
}

// A mod listed since the build has no page of its own; this one reads the registry in the browser and shows it
// (src/pages/mods/registry-page.astro). A project's page address is its slug, [a-z0-9_-]+ (the registry's rule, mods-logic.ts).
export const MOD_PAGE = "/mods/registry-page.html";
export const MOD_ID_PATH = "^/mods/[a-z0-9_-]+$";

// The build fails rather than ship a Caddyfile that rewrites to a page that isn't there.
export function checkModPage(dist) {
  return existsSync(`${dist}${MOD_PAGE}`) ? [] : [`${MOD_PAGE} isn't built; unbuilt mod pages would have nothing to show`];
}

// Paths the site service answers (services/site); the rest are files.
export const SERVICE_PATHS = ["/api/*", "/staff/api/*"];

const quote = (v) => `"${v.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
const headerLines = (headers, indent) => Object.entries(headers).map(([k, v]) => `${indent}${k} ${quote(v)}`).join("\n");

export function caddyfile({ root = "/srv/site", port = 8080, hashes = [], service = "{$SITE_SERVICE:site-api:8080}" } = {}) {
  const csp = contentSecurityPolicy(hashes);
  const perfCsp = contentSecurityPolicy(hashes, { perf: true });
  return `{
\tadmin off
\tauto_https off
\tpersist_config off
}

(security) {
\theader {
${headerLines(SITE_HEADERS, "\t\t")}
\t\t-Server
\t}
}

:${port} {
\troot * ${root}
\tencode zstd gzip
\timport security

\thandle /healthz {
\t\theader Cache-Control "no-store"
\t\trespond "ok" 200
\t}

\t@service path ${SERVICE_PATHS.join(" ")}
\thandle @service {
\t\trequest_body {
\t\t\tmax_size 80MB
\t\t}
\t\treverse_proxy ${service} {
\t\t\theader_down -Server
\t\t}
\t}

${REDIRECTS.map(([from, to]) => `\tredir ${from} ${to}{?query} 308`).join("\n")}
\t@slash path_regexp slash ^(.+)/$
\tredir @slash {re.slash.1}{?query} 308

\t@page not path ${SERVICE_PATHS.join(" ")}
\theader @page Content-Security-Policy ${quote(csp)}
\t@perf path /perf /perf/*
\theader @perf Content-Security-Policy ${quote(perfCsp)}
\t@private path /hub/team /hub/mod /hub/sign-in /hub/setup /hub/staff-help /hub/appeal /apply
\theader @private {
${headerLines(PRIVATE_HEADERS, "\t\t")}
\t}
\t@forms path /mods/submit
\theader @forms X-Frame-Options "DENY"

\thandle {
\t\troute {
\t\t\t@shared path_regexp shared ^/perf/c/[a-z2-7]{10}$
\t\t\trewrite @shared /perf/c.html
\t\t\trewrite /opengraph-image /opengraph-image.png
\t\t\t@docCard path_regexp docCard ^/og/docs/(.+)$
\t\t\trewrite @docCard /og/docs/{re.docCard.1}.png
\t\t\t@modCard path_regexp modCard ^/mods/([a-z0-9_-]+)/opengraph-image$
\t\t\trewrite @modCard /mods/{re.modCard.1}/opengraph-image.png
\t\t\t@unbuiltMod {
\t\t\t\tpath_regexp ${MOD_ID_PATH}
\t\t\t\tnot file {path}.html
\t\t\t}
\t\t\trewrite @unbuiltMod ${MOD_PAGE}
\t\t\t@modPage path ${MOD_PAGE} ${MOD_PAGE.replace(/\.html$/, "")}
\t\t\theader @modPage X-Robots-Tag "noindex"
\t\t\ttry_files {path}.html {path}
\t\t\t@assets path /_astro/*
\t\t\theader @assets Cache-Control "public, max-age=31536000, immutable"
\t\t\t@cards path *.png
\t\t\theader @cards Cache-Control "public, max-age=3600"
\t\t\t@pages path *.html
\t\t\theader @pages Cache-Control "public, max-age=0, s-maxage=60, stale-while-revalidate=3540"
\t\t\t@manifest path /manifest.webmanifest
\t\t\theader @manifest Content-Type "application/manifest+json"
\t\t\t@sitemap path /sitemap.xml
\t\t\theader @sitemap Content-Type "application/xml"
\t\t\t@installers path /install.sh /install.ps1 /release-keys.txt
\t\t\theader @installers Content-Type "text/plain; charset=utf-8"
\t\t\theader @installers Cache-Control "public, max-age=300"
\t\t\tfile_server {
\t\t\t\thide .*
\t\t\t}
\t\t}
\t}

\thandle_errors {
\t\timport security
\t\theader Content-Security-Policy ${quote(csp)}
\t\t@missing expression {err.status_code} == 404
\t\thandle @missing {
\t\t\trewrite * /404.html
\t\t\theader Cache-Control "no-store"
\t\t\tfile_server {
\t\t\t\tstatus 404
\t\t\t}
\t\t}
\t\theader Cache-Control "no-store"
\t\trespond "{err.status_code} {err.status_text}"
\t}
}
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [dist = "dist", out = "Caddyfile", root = "/srv/site"] = process.argv.slice(2);
  const problems = [...checkRedirects(dist), ...checkModPage(dist)];
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  const hashes = [...new Set(htmlFiles(dist).flatMap((f) => inlineScriptHashes(readFileSync(f, "utf8"))))].sort();
  writeFileSync(out, caddyfile({ root, hashes }));
  console.log(`Caddyfile: ${hashes.length} inline script hashes`);
}
