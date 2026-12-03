import manifest from "@/routes/files/manifest";

export function GET() {
  return new Response(JSON.stringify(manifest()), { headers: { "Content-Type": "application/manifest+json" } });
}
