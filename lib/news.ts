import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

// News posts are Markdown files in content/news/, each opening with a small front matter block:
// ---
// title: Sunrise is here
// date: 2026-11-16
// summary: One or two sentences for the list, the feed and share cards.
// ---
export type NewsPost = { slug: string; title: string; date: string; summary: string; body: string };

const DIR = "content/news";

export function parsePost(slug: string, text: string): NewsPost {
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(text.replace(/\r\n/g, "\n"));
  if (!match) throw new Error(`content/news/${slug}.md has no front matter`);
  const fields = Object.fromEntries(
    match[1].split("\n").flatMap((line) => {
      const at = line.indexOf(":");
      return at > 0 ? [[line.slice(0, at).trim(), line.slice(at + 1).trim()]] : [];
    }),
  );
  for (const key of ["title", "date", "summary"]) {
    if (!fields[key]) throw new Error(`content/news/${slug}.md needs a ${key}`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fields.date)) throw new Error(`content/news/${slug}.md: date must be YYYY-MM-DD`);
  return { slug, title: fields.title, date: fields.date, summary: fields.summary, body: text.slice(match[0].length).trim() };
}

// Newest first; a broken post stops the build rather than going out half-written.
export async function getNews(): Promise<NewsPost[]> {
  const files = (await readdir(join(process.cwd(), DIR))).filter((f) => f.endsWith(".md"));
  const posts = await Promise.all(files.map(async (f) => parsePost(f.replace(/\.md$/, ""), await readFile(join(process.cwd(), DIR, f), "utf8"))));
  return posts.sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
}

export const newsDate = (date: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
