// Plans the modding book sync and writes the sync PR's body:
//   node scripts/docs-sync-plan.mjs <sunrise-checkout>
//     [--source content/docs/modding/source.json] [--releases <file>] [--outputs <file>]
// The commit the book follows is the newest published (not draft) release tagged `sdk-<sha>` whose tag, in the clone
// of the canonical repository, points at that full <sha>, and for which a published Nightly release has a tag pointing
// at the same full commit: the pages may never describe an SDK that can't be downloaded yet. A Nightly is known by its
// tag alone, the rolling `nightly-<minecraft>` or a dated `nightly-<minecraft>-YYYY-MM-DD`; the older `nightly` and
// `nightly-YYYY-MM-DD` are Minecraft 26.3's. Release titles prove nothing. When several Minecraft lines publish, the
// numerically highest line with such a pair wins, and the newest SDK within it, so the book never alternates between
// lines. The repository is always sunrise-org/sunrise; a source.json naming another one fails.
// It diffs that commit's docs/modding/src against the commit source.json records and prints the PR body
// (markdown) to stdout. The body's page lists come from the book's source, and say so: the workflow adds the
// candidate commit's own file list (docs-sync-scope.mjs --summary). --outputs writes workflow key=value lines
// (GITHUB_OUTPUT: up_to_date, target, short, nightly). Listing the releases reads the GitHub API with a token from
// GITHUB_TOKEN when one is set (sunrise is public, so none is needed), or --releases reads them from a file, which is
// how the tests run offline.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const CANONICAL = "sunrise-org/sunrise";
const SRC = "docs/modding/src";
const API = "https://api.github.com";
const SDK_TAG = /^sdk-([0-9a-f]{40})$/;
// The Minecraft line of the Nightly tags that name none.
const LEGACY_LINE = "26.3";
// Groups: the Minecraft line (N.N or N.N.N, no leading zeros) and the date, each optional.
const NIGHTLY_TAG = /^nightly(?:-((?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){1,2}))?(?:-(\d{4}-\d{2}-\d{2}))?$/;
const MAX_PAGES = 5;
const DATE = /^(\d{4}-\d{2}-\d{2})T/;
const TAG_NAME = /^[A-Za-z0-9][A-Za-z0-9._@/-]{0,200}$/;
const FULL_SHA = /^[0-9a-f]{40}$/;

// releases: [{ tag_name, name, created_at, draft }] as the releases API returns them, any order.
// tagCommit(tag): the full commit the tag points at in the canonical clone, or null when there is no such tag.
// Each sdk-<sha> release whose tag really is <sha> pairs with the newest published Nightly of a line whose tag points
// at that same commit. The highest line wins, then the newest SDK in it.
export function pickTarget(releases, tagCommit) {
  const published = releases.filter((r) => !r.draft && TAG_NAME.test(r.tag_name ?? ""));
  const byAge = [...published].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  const nightlies = byAge.flatMap((r) => {
    const match = NIGHTLY_TAG.exec(r.tag_name);
    const released = DATE.exec(r.created_at ?? "")?.[1];
    // A dated tag carries its date; a rolling one is dated by its release.
    return match && released ? [{ tag: r.tag_name, game: match[1] ?? LEGACY_LINE, date: match[2] ?? released, commit: tagCommit(r.tag_name) }] : [];
  });
  let best = null;
  for (const release of byAge) {
    const sha = SDK_TAG.exec(release.tag_name)?.[1];
    if (!sha || tagCommit(release.tag_name) !== sha) continue;
    for (const nightly of nightlies)
      if (nightly.commit === sha && (!best || compareLines(nightly.game, best.game) > 0))
        best = { sha, short: sha.slice(0, 7), game: nightly.game, nightlyDate: nightly.date, nightlyTag: nightly.tag };
  }
  return best;
}

// Minecraft versions by number, not by text: 26.10 > 26.4.1 > 26.4 > 26.3.
export function compareLines(a, b) {
  const [x, y] = [a, b].map((line) => line.split(".").map(Number));
  return x[0] - y[0] || x[1] - y[1] || (x[2] ?? 0) - (y[2] ?? 0);
}

// The Nightly as its release names it: the Minecraft line only when the tag carries one.
const nightlyLabel = (target) => (NIGHTLY_TAG.exec(target.nightlyTag)?.[1] ? `Nightly ${target.game} ${target.nightlyDate}` : `Nightly ${target.nightlyDate}`);

// `git diff --name-status --no-renames` output between two commits of the book, sorted into the pages the site
// copies, the book's images and files the sync doesn't copy at all.
export function parseDiff(text, src = SRC) {
  const pages = { added: [], removed: [], changed: [] };
  const images = [];
  const others = [];
  for (const line of text.split("\n")) {
    if (!line) continue;
    const [status, path] = line.split("\t");
    if (!/^([AMDT])$/.test(status ?? "") || !path) throw new Error(`unparsable diff line: ${line}`);
    const name = path.startsWith(`${src}/`) ? path.slice(src.length + 1) : path;
    if (name.startsWith("images/")) images.push(name);
    else if (name.endsWith(".md")) pages[{ A: "added", D: "removed", M: "changed", T: "changed" }[status]].push(name);
    else others.push(name);
  }
  return { pages, images, others };
}

const fold = (names, limit = 30) =>
  (names.length > limit ? [...names.slice(0, limit), `… and ${names.length - limit} more`] : names).map((n) => `\`${n}\``).join(", ");

export function renderBody({ repo, target, previous, diff, note = "", upToDate = false }) {
  const home = `https://github.com/${repo}`;
  const lines = ["> 🤖 Opened by the docs-sync workflow.", ""];
  if (upToDate) {
    lines.push(
      `The book is already at [${repo}@${target.short}](${home}/tree/${target.sha}/docs/modding) — [${nightlyLabel(target)}](${home}/releases/tag/${target.nightlyTag}); nothing to sync.`,
    );
    return `${lines.join("\n")}\n`;
  }
  lines.push(
    `Syncs the modding book from [${repo}@${target.short}](${home}/tree/${target.sha}/docs/modding) — [${nightlyLabel(target)}](${home}/releases/tag/${target.nightlyTag}), the build whose [Mod SDK](${home}/releases/tag/sdk-${target.sha}) is published.`,
    `Last synced at \`${String(previous).slice(0, 7)}\` (\`content/docs/modding/source.json\`).`,
    "",
  );
  if (note) lines.push(`> ${note}`, "");
  const row = (label, names) => `- **${label} (${names.length}):** ${fold(names) || "none"}`;
  lines.push(
    `Changes in the book's source, \`docs/modding/src\` (an edit to an included file can change a page whose source didn't change; the commit's own file list is below):`,
    "",
    row("Pages changed", diff.pages.changed),
    row("Pages added", diff.pages.added),
    row("Pages removed", diff.pages.removed),
  );
  if (diff.images.length) lines.push(row("Images updated", diff.images));
  if (diff.others.length) lines.push(row("Book-only files the sync doesn't copy", diff.others));
  return `${lines.join("\n")}\n`;
}

export async function fetchReleases(repo) {
  const headers = { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const releases = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res = await fetch(`${API}/repos/${repo}/releases?per_page=100&page=${page}`, { headers });
    if (!res.ok) throw new Error(`listing ${repo}'s releases failed: HTTP ${res.status}`);
    const batch = await res.json();
    releases.push(...batch);
    if (batch.length < 100) return releases;
  }
  // On stderr: stdout is the PR body.
  console.error(`::warning::${repo} has at least ${releases.length} releases and only the first ${MAX_PAGES} pages were read; an older Mod SDK or Nightly may be missing from the plan`);
  return releases;
}

const GIT_ENV = { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null" };
const git = (checkout, ...args) =>
  execFileSync("git", ["-C", checkout, ...args], { encoding: "utf8", maxBuffer: 1 << 28, env: GIT_ENV, stdio: ["ignore", "pipe", "pipe"] }).trim();
// The documented fallbacks need a "no" rather than an exception: `rev-parse --verify --quiet` exits 1, silently, for
// a name that resolves to nothing. Any other failure (not a repository, a broken object) still throws.
function resolve(checkout, name) {
  try {
    return git(checkout, "rev-parse", "--verify", "--quiet", "--end-of-options", name);
  } catch (error) {
    if (error.status === 1) return null;
    throw error;
  }
}
export const commitExists = (checkout, rev) => FULL_SHA.test(rev ?? "") && resolve(checkout, `${rev}^{commit}`) === rev;
export const tagCommit = (checkout) => (tag) => (TAG_NAME.test(tag) ? resolve(checkout, `refs/tags/${tag}^{commit}`) : null);

async function main() {
  const argv = process.argv.slice(2);
  const checkout = argv[0];
  const flag = (name) => {
    const i = argv.indexOf(name);
    return i > 0 ? argv[i + 1] : undefined;
  };
  const source = flag("--source") ?? join(import.meta.dirname, "..", "content", "docs", "modding", "source.json");
  const outputs = flag("--outputs");
  if (!checkout) {
    console.error("usage: node scripts/docs-sync-plan.mjs <sunrise-checkout> [--source file] [--releases file] [--outputs file]");
    process.exit(2);
  }

  const origin = JSON.parse(readFileSync(source, "utf8"));
  const repo = CANONICAL;
  if ((origin.repo ?? CANONICAL) !== CANONICAL) throw new Error(`${source} names ${origin.repo}; the book syncs from ${CANONICAL} only`);
  const remote = git(checkout, "config", "--get", "remote.origin.url");
  if (remote !== `https://github.com/${CANONICAL}.git`) throw new Error(`the checkout is a clone of ${remote}, not of ${CANONICAL}`);
  const releases = flag("--releases") ? JSON.parse(readFileSync(flag("--releases"), "utf8")) : await fetchReleases(repo);
  const target = pickTarget(releases, tagCommit(checkout));
  if (!target) throw new Error(`no ${repo} release pairs a Mod SDK tag sdk-<sha> with a Nightly tag at the same commit`);

  // The recorded commit may have left the repository's history; the diff then runs against an empty tree, said in the body.
  const has = commitExists(checkout, origin.commit);
  const previous = has ? origin.commit : git(checkout, "hash-object", "-t", "tree", "/dev/null");
  const note = has ? "" : `\`source.json\`'s commit ${String(origin.commit).slice(0, 7)} is not in ${repo}'s history any more; the pages below are the whole book, not a diff.`;
  const diff = parseDiff(git(checkout, "diff", "--name-status", "--no-renames", previous, target.sha, "--", SRC));
  const upToDate = origin.commit === target.sha;

  process.stdout.write(renderBody({ repo, target, previous: origin.commit, diff, note, upToDate }));
  if (outputs)
    writeFileSync(
      outputs,
      `up_to_date=${upToDate}\ntarget=${target.sha}\nshort=${target.short}\nnightly=${target.nightlyDate}\n`,
    );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
