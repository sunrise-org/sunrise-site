// Copies the project template `cargo sunrise-mod new` writes (crates/cargo-sunrise-mod/template, the release
// workflow in author_release.rs and the native `game` in main.rs) of a game checkout into
// content/mod-template/template.json, at one commit. The mod generator (components/mod-template.ts) fills it the way
// the tool does; components/mod-template.test.ts checks the result against the real tool.
//   node scripts/sync-mod-template.mjs <checkout> <commit> [owner/repo]
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const [checkout, rev, repo = "sunrise-org/sunrise"] = process.argv.slice(2);
if (!checkout || !rev) {
  console.error("usage: node scripts/sync-mod-template.mjs <checkout> <commit> [owner/repo]");
  process.exit(2);
}
const git = (...args) => execFileSync("git", ["-C", checkout, ...args], { encoding: "utf8", maxBuffer: 1 << 26 });
const commit = git("rev-parse", "--verify", `${rev}^{commit}`).trim();
const CRATE = "crates/cargo-sunrise-mod";
const show = (path) => git("show", `${commit}:${path}`).replace(/\r\n?/g, "\n");

const names = git("ls-tree", "-r", "--name-only", commit, `${CRATE}/template`).split("\n").filter(Boolean);
const files = Object.fromEntries(names.map((n) => [n.slice(`${CRATE}/template/`.length), show(n)]));

const release = show(`${CRATE}/src/author_release.rs`);
const need = (m, what) => {
  if (!m) throw new Error(`author_release.rs: no ${what}`);
  return m[1];
};
const mark = need(/const CALLER_MARK: &str =\s*"((?:[^"\\]|\\.)*)";/.exec(release), "CALLER_MARK").replace(/\\n/g, "\n");
const uses = need(/const DEFAULT_WORKFLOW: &str = "([^"]*)";/.exec(release), "DEFAULT_WORKFLOW");
const body = need(/format!\(\s*"\{CALLER_MARK\}\\\n([\s\S]*?)"\n\s*\)/.exec(release), "caller body");
files["sunrise-release.yml"] = mark + body.replace("{prefix}", "").replace("{{}}", "{}").replace("{uses}", uses).replace("{path}", ".");

const game = need(/game = \\"([^"\\]+)\\"/.exec(show(`${CRATE}/src/main.rs`)), "native game");

const sorted = Object.fromEntries(Object.entries(files).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(join(import.meta.dirname, "..", "content", "mod-template", "template.json"), `${JSON.stringify({ source: { repo, commit }, game, files: sorted }, null, 2)}\n`);
console.log(`mod template from ${repo}@${commit}: ${Object.keys(files).length} files, game ${game}`);
