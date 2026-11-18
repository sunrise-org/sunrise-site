import { getDocs, type Doc } from "@/components/docs-data";
import { DISCORD_URL, GITHUB_URL, UPSTREAM_URL } from "@/components/links";
import { absolute, SITE_URL } from "@/components/site";

const PAGES = [
  ["Download and releases", "/releases", "every release with its notes and downloads: the mod SDK now, game and launcher releases to come"],
  [
    "Mods",
    "/mods",
    "mods, modpacks and shader packs in Sunrise's own formats (.smod, .spack, .sshader), each reviewed before it was listed; resource packs, data packs and .zip shader packs come from Modrinth",
  ],
  ["Team", "/team", "who makes Sunrise and this site"],
  ["News", "/news", "launches and big additions to Sunrise, newest first, with an RSS feed at /news/feed.xml"],
];

export async function llmsTxt() {
  const docs = await getDocs();
  const groups = new Map<string, Doc[]>();
  for (const doc of docs) groups.set(doc.group, [...(groups.get(doc.group) ?? []), doc]);

  const lines = [
    "# Sunrise",
    "",
    "> Sunrise is Minecraft: Java Edition 26.3 rewritten from scratch in Rust, sometimes called Minecraft Rust Edition. It is free, its source is public under PolyForm Shield 1.0.0, and it is unofficial: it is not approved by or associated with Mojang or Microsoft.",
    "",
    "- There is no game or launcher release yet. The Sunrise launcher, for Windows x64 and ARM64, macOS on Apple Silicon and Intel, and Linux x86-64, is coming; mod authors can already build against the mod SDK.",
    "- It contains no Minecraft code, assets or data. It builds its game files from the player's own legally obtained copy of Minecraft: Java Edition 26.3, on their computer.",
    "- It reads the same worlds, plays by the same rules and generates the same terrain as the Java game. Differential harnesses feed the same inputs to Sunrise and to vanilla and compare the results.",
    "- Forge, NeoForge, Fabric and Quilt mods do not run in it. It has its own mod system, and the launcher can carry over the content of some Java mods.",
    "- Players sign in with a Microsoft account that owns Java Edition, and it joins servers that check accounts (online mode) as vanilla does. Vanilla 26.3 clients can join a Sunrise server.",
    `- It is a fork of Horizon (${UPSTREAM_URL}), founded by Ludovic Marie, under new management: it is run by its own team with no monetary goal; it adds the typed mod API, Java mod compatibility layers, more than one game version and a built-in profiler, some still in development. Source code: ${GITHUB_URL}.${DISCORD_URL ? ` Community: ${DISCORD_URL}.` : ""}`,
    "",
    "## Pages",
    "",
    `- [Home](${SITE_URL}): what Sunrise is, its progress against vanilla, and the launcher to come`,
    ...PAGES.map(([title, path, about]) => `- [${title}](${absolute(path)}): ${about}`),
    ...[...groups].flatMap(([group, pages]) => [
      "",
      `## Docs: ${group}`,
      "",
      ...pages.map((doc) => `- [${doc.title}](${absolute(doc.path)})${doc.description ? `: ${doc.description}` : ""}`),
    ]),
    "",
  ];

  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
