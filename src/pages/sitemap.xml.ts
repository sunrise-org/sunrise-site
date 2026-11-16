import sitemap from "@/routes/files/sitemap";
import { sitemapXml } from "@/lib/files";

export async function GET() {
  return new Response(sitemapXml(await sitemap()), { headers: { "Content-Type": "application/xml" } });
}
