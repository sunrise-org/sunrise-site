// The link-preview tags of sample pages, here and on another deployment: node scripts/compare-heads.mjs <base> <reference base>; exits 1 on a difference.
const [base = "http://127.0.0.1:39801", reference = "https://playsunrise.net"] = process.argv.slice(2);

export const SAMPLE = ["/", "/es", "/docs", "/docs/install", "/docs/faq", "/docs/hosting", "/docs/modding/how-to/content-mods", "/releases", "/es/releases", "/mods", "/es/mods", "/faq", "/es/faq", "/team", "/modding-team", "/privacy", "/perf", "/development", "/launcher", "/hub/team", "/apply", "/mods/submit"];

const decode = (s) => s.replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

// What a link preview, a search engine or a feed reader reads from <head>, with icon cache-busting queries dropped.
export function previewTags(html) {
  const head = html.slice(0, html.indexOf("</head>"));
  const tags = new Map();
  const title = /<title>([^<]*)<\/title>/.exec(head);
  if (title) tags.set("title", decode(title[1]));
  for (const m of head.matchAll(/<meta\s+([^>]*?)\/?>/gi)) {
    const attrs = Object.fromEntries([...m[1].matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, k, v]) => [k.toLowerCase(), decode(v)]));
    const key = attrs.property ?? attrs.name;
    if (!key || !/^(og:|twitter:|description$|robots$|googlebot$|referrer$|keywords$|application-name$|author$|theme-color$|color-scheme$)/.test(key)) continue;
    tags.set(tags.has(key) ? `${key}#2` : key, attrs.content ?? "");
  }
  for (const m of head.matchAll(/<link\s+([^>]*?)\/?>/gi)) {
    const attrs = Object.fromEntries([...m[1].matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, k, v]) => [k.toLowerCase(), decode(v)]));
    if (attrs.rel === "canonical") tags.set("canonical", attrs.href);
    if (attrs.rel === "alternate" && attrs.hreflang) tags.set(`hreflang:${attrs.hreflang}`, attrs.href);
    if (attrs.rel === "icon" || attrs.rel === "apple-touch-icon" || attrs.rel === "manifest") tags.set(`${attrs.rel}:${attrs.type ?? ""}`, attrs.href.replace(/\?.*$/, ""));
  }
  return tags;
}

if (process.argv[1]?.endsWith("compare-heads.mjs")) {
  let differences = 0;
  for (const path of SAMPLE) {
    const [ours, theirs] = await Promise.all([base, reference].map(async (b) => {
      const res = await fetch(`${b}${path}`, { redirect: "manual" });
      return { status: res.status, tags: previewTags(await res.text()) };
    }));
    const lines = [];
    if (ours.status !== theirs.status) lines.push(`status ${ours.status}, reference ${theirs.status}`);
    for (const key of new Set([...ours.tags.keys(), ...theirs.tags.keys()])) {
      const a = ours.tags.get(key);
      const b = theirs.tags.get(key);
      if (a !== b) lines.push(`${key}: ${JSON.stringify(a)} | reference ${JSON.stringify(b)}`);
    }
    console.log(`${lines.length ? "≠" : "="} ${path}${lines.length ? `\n    ${lines.join("\n    ")}` : ` (${ours.tags.size} tags)`}`);
    differences += lines.length;
  }
  process.exit(differences ? 1 : 0);
}
