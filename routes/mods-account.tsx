import Link from "@/components/link";
import { ModAccount } from "@/components/mod-account";
import { pageMetadata } from "@/components/site";

export const metadata = {
  ...pageMetadata({
    title: "Your account on Sunrise mods",
    description: "The GitHub account you sign in to Sunrise's mod registry with: what Sunrise keeps, signing out, and deleting it.",
    path: "/mods/account",
  }),
  robots: { index: false },
};

export default function ModAccountPage() {
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-4xl px-6 pt-32 pb-24 sm:pt-36 lg:px-10">
      <Link href="/mods" className="text-sm font-medium text-muted transition-colors hover:text-foreground">
        ← Every mod
      </Link>
      <h1 className="mt-5 font-display text-[clamp(2rem,5vw,3.25rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-foreground">Your account</h1>
      <ModAccount />
    </main>
  );
}
