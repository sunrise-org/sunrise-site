// The modding book's own redirects: the game's docs/modding/redirects.json, copied to content/docs/modding/redirects.json.
import { readFileSync } from "node:fs";

export const BOOK_REDIRECTS_FILE = new URL("../content/docs/modding/redirects.json", import.meta.url);
// The game's rule (tools/modding_book_redirects.py): lowercase words joined by hyphens, folders by slashes.
const ADDRESS = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/;

// A book page's address under /docs/modding, as components/modding-docs.ts publishes it.
export const bookAddress = (file) => (file === "introduction.md" ? "" : file.replace(/\.md$/, "").replace(/(^|\/)\d+-/g, "$1"));
export const sitePath = (address) => (address ? `/docs/modding/${address}` : "/docs/modding");
// The text Python's json.dumps(sorted, indent=2) writes; built by hand, since an object puts number-like keys first.
export function canonical(redirects) {
  const entries = Object.entries(redirects).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return entries.length ? `{\n${entries.map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n")}\n}\n` : "{}\n";
}

// The file's text as { old address: new address }; anything but plain addresses in canonical form throws.
export function parseBookRedirects(text, name = "the book's redirects.json") {
  let redirects;
  try {
    redirects = JSON.parse(text);
  } catch (e) {
    throw new Error(`${name} is not JSON: ${e.message}`);
  }
  if (!redirects || typeof redirects !== "object" || Array.isArray(redirects)) throw new Error(`${name} must be one object of old address to new address`);
  for (const [from, to] of Object.entries(redirects))
    if (!ADDRESS.test(from) || typeof to !== "string" || !(to === "" || ADDRESS.test(to)))
      throw new Error(`${name}: ${JSON.stringify(from)}: ${JSON.stringify(to)} is not an old address and a new one`);
  // JSON.parse keeps the last of two equal keys, so only the canonical text proves each address is listed once.
  if (canonical(redirects) !== text) throw new Error(`${name} must list each address once, sorted, with two-space indents and a final newline`);
  return redirects;
}

// What is wrong with the redirects against the book's page files: an old address that is a page, a new one that isn't.
export function bookRedirectProblems(redirects, files) {
  const here = new Set(files.filter((f) => f.endsWith(".md") && f !== "SUMMARY.md").map(bookAddress));
  const problems = [];
  for (const [from, to] of Object.entries(redirects)) {
    if (here.has(from)) problems.push(`${sitePath(from)} is a page of the book; its redirect would hide it`);
    if (!here.has(to)) problems.push(`${sitePath(from)} redirects to ${sitePath(to)}, which is not a page of the book`);
  }
  return problems;
}

export const siteRedirects = (redirects) => Object.entries(redirects).map(([from, to]) => [sitePath(from), sitePath(to)]);

export function readBookRedirects(file = BOOK_REDIRECTS_FILE) {
  return parseBookRedirects(readFileSync(file, "utf8"), "content/docs/modding/redirects.json");
}

// One list from several: a path two lists send to different places fails; the same redirect twice is one redirect.
export function mergeRedirects(lists) {
  const to = new Map();
  const clashes = [];
  for (const [name, list] of Object.entries(lists))
    for (const [from, target] of list) {
      const seen = to.get(from);
      if (!seen) to.set(from, { target, name });
      else if (seen.target !== target) clashes.push(`${from} goes to ${seen.target} (${seen.name}) and to ${target} (${name})`);
    }
  if (clashes.length) throw new Error(`redirects that clash:\n${clashes.map((c) => `  ${c}`).join("\n")}`);
  return [...to].map(([from, { target }]) => [from, target]);
}
