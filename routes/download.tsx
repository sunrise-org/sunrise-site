import { DownloadPage } from "@/components/download-page";
import { pageMetadata } from "@/components/site";

export const metadata = pageMetadata({
  title: "Download Sunrise",
  description: "Sunrise's launcher is coming: it will install the game, prepare it from your own copy of Minecraft and keep it up to date.",
  path: "/download",
});

export default function Download() {
  return <DownloadPage />;
}
