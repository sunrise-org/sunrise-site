import { ogCard } from "@/components/og-card";

// /opengraph-image (the address og:image names) is this file; Caddy rewrites it, as for /og/docs/<slug> and /mods/<id>/opengraph-image.
export async function GET() {
  return new Response(await ogCard({ kicker: "Minecraft: Java Edition 26.3, written in Rust", title: "The game you know,", accent: "rebuilt in Rust." }));
}
