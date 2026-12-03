import type { Metadata } from "@/lib/head";
import { ApplyForm } from "@/components/apply-form";

export const metadata: Metadata = {
  title: "Apply · Sunrise",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function ApplyPage() {
  return <ApplyForm />;
}
