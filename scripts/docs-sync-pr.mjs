// Opens the docs-sync PR, or updates the one that is open, as the publish job's last step:
//   APP_TOKEN=… node scripts/docs-sync-pr.mjs <pushed-sha> <title-file> <body-file>
// The token comes only from the environment and goes only into the Authorization header of requests to
// api.github.com for sunrise-org/sunny. A PR is updated only when its head is the branch docs/sync-modding-book of
// sunrise-org/sunny itself (never a fork's branch of that name), its base is sunny's main, and its head is the commit
// this run pushed; only its title and body change, never its reviewers, labels or state. No dependencies: it runs in
// the publish job, which never installs anything.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const REPO = "sunrise-org/sunny";
export const BRANCH = "docs/sync-modding-book";
export const BASE = "main";
const API = `https://api.github.com/repos/${REPO}`;

// The open PRs that are this workflow's: head branch and repository, base branch and repository, all exact.
export function ours(pulls) {
  return pulls.filter(
    (p) =>
      p.state === "open" &&
      p.head?.ref === BRANCH &&
      p.head?.repo?.full_name === REPO &&
      p.base?.ref === BASE &&
      p.base?.repo?.full_name === REPO,
  );
}

async function call(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.APP_TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: "error",
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function main() {
  const [sha, titleFile, bodyFile] = process.argv.slice(2);
  if (!/^[0-9a-f]{40}$/.test(sha ?? "") || !titleFile || !bodyFile || !process.env.APP_TOKEN) {
    console.error("usage: APP_TOKEN=… node scripts/docs-sync-pr.mjs <pushed-sha> <title-file> <body-file>");
    process.exit(2);
  }
  const title = readFileSync(titleFile, "utf8").trim();
  const body = readFileSync(bodyFile, "utf8");

  // GitHub moves an open PR's head to a pushed commit within seconds; wait for it rather than edit a stale one.
  for (let attempt = 0; attempt < 6; attempt++) {
    const list = await call("GET", `${API}/pulls?state=open&base=${BASE}&head=${encodeURIComponent(`sunrise-org:${BRANCH}`)}&per_page=100`);
    if (list.status !== 200) throw new Error(`listing the open PRs failed: HTTP ${list.status}`);
    const open = ours(list.data);
    if (open.length > 1) throw new Error(`${open.length} open PRs from ${BRANCH}; close all but one`);
    if (!open.length) {
      const made = await call("POST", `${API}/pulls`, { title, body, head: BRANCH, base: BASE, maintainer_can_modify: false });
      if (made.status !== 201) throw new Error(`opening the PR failed: HTTP ${made.status} ${JSON.stringify(made.data.errors ?? made.data.message ?? "")}`);
      if (ours([made.data]).length !== 1) throw new Error(`the opened PR #${made.data.number} is not ${REPO}:${BRANCH} into ${BASE}`);
      console.log(`opened ${made.data.html_url}`);
      return;
    }
    const [pr] = open;
    if (pr.head.sha === sha) {
      const patched = await call("PATCH", `${API}/pulls/${pr.number}`, { title, body });
      if (patched.status !== 200) throw new Error(`updating #${pr.number} failed: HTTP ${patched.status}`);
      console.log(`updated ${pr.html_url}`);
      return;
    }
    await new Promise((r) => setTimeout(r, 5000));
  }
  throw new Error(`the open PR's head never became ${sha}; left it as it is`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
