import type { APIContext } from "astro";
import { getDoc, getDocs } from "@/components/docs-data";
import { ogCard } from "@/components/og-card";

export async function getStaticPaths() {
  return (await getDocs()).map((doc) => ({ params: { slug: doc.slug } }));
}

export async function GET({ params }: APIContext) {
  const found = await getDoc(params.slug ?? "");
  if (!found) return new Response("Not found", { status: 404 });
  if (found.doc.slug === "index") return new Response(await ogCard({ kicker: "Sunrise docs", title: "Install, play, host", accent: "and mod Sunrise." }));
  return new Response(await ogCard({ kicker: `Sunrise docs · ${found.doc.group}`, title: found.doc.title }));
}
