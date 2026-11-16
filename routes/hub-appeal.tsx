import type { Metadata } from "@/lib/head";
import { AppealForm } from "@/components/appeal-form";

export const metadata: Metadata = {
  title: "Appeal · Sunrise hub",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function AppealPage() {
  return <AppealForm />;
}
