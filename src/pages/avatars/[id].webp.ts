import type { APIContext } from "astro";
import sharp from "sharp";
import { getContributors } from "@/components/contributors-data";
import { githubAvatarKey } from "@/components/avatar-path";
import { TEAM, SITE_MAKERS } from "@/components/team";

export async function getStaticPaths() {
  const sources = [
    ...((await getContributors()) ?? []).map((c) => c.avatar),
    ...[...new Set([...TEAM.flatMap(({ login }) => login ? [login] : []), ...SITE_MAKERS])].map((login) => `https://avatars.githubusercontent.com/${login}`),
  ];
  const avatars = new Map<string, string>();
  for (const source of sources) {
    const key = githubAvatarKey(source);
    if (key) avatars.set(key, source);
  }
  return [...avatars].map(([id, source]) => ({ params: { id }, props: { source } }));
}

export async function GET({ props }: APIContext) {
  const url = new URL(props.source as string);
  url.searchParams.set("size", "96");
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`GitHub avatar ${url.pathname}: ${response.status}`);
  const image = await sharp(Buffer.from(await response.arrayBuffer())).resize(96, 96).webp({ quality: 85 }).toBuffer();
  return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/webp" } });
}
