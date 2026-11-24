import type { APIContext } from "astro";
import { getMod, getMods } from "@/components/mods-data";
import { KIND_NAMES, https } from "@/components/mods-logic";
import { ogCard } from "@/components/og-card";

export async function getStaticPaths() {
  return ((await getMods()) ?? []).map((p) => ({ params: { slug: p.slug } }));
}

export async function GET({ params }: APIContext) {
  const p = await getMod(params.slug ?? "");
  if (!p) return new Response(await ogCard({ kicker: "Sunrise mods", title: "Mods, modpacks and shader packs" }));
  const authors = (p.authors ?? []).join(", ");
  return new Response(
    await ogCard({
      kicker: `${KIND_NAMES[p.kind] ?? "Mod"} for Sunrise`,
      title: p.name,
      icon: https(p.icon),
      footer: authors ? `By ${authors}` : "Reviewed before it was listed",
    }),
  );
}
