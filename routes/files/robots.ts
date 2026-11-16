import type { MetadataRoute } from "@/lib/files";
import { SITE_URL } from "@/components/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/staff/api/"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
