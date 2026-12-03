import type { Metadata } from "@/lib/head";
import { OG_IMAGE, SITE_URL } from "@/components/site";
import { t } from "@/lib/perf/i18n";

const image = { ...OG_IMAGE, type: "image/png" };

// The perf viewer's own root metadata, with the share card Next.js added from app/opengraph-image (at the real host, not localhost).
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: t("meta.title"),
  icons: "https://cdn.playsunrise.net/site/perf/sunrise-64.png",
  description: t("meta.description"),
  openGraph: { title: t("meta.title"), description: t("meta.description"), images: [image] },
  twitter: { card: "summary_large_image", title: t("meta.title"), description: t("meta.description"), images: [image] },
};
