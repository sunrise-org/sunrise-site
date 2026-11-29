import { getMessages } from "@/components/i18n";
import Link from "@/components/link";
import { ModGenerator } from "@/components/mod-generator";
import { getSdkBuilds } from "@/components/mod-sdks";
import { pageMetadata } from "@/components/site";
import { linkClass } from "@/components/ui-classes";

const t = getMessages("en").modGenerator;
export const metadata = pageMetadata({ title: t.title, description: t.description, path: "/mods/generator" });

export default async function GeneratorPage() {
  const builds = await getSdkBuilds();
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-3xl px-6 pt-32 pb-24 sm:pt-36 lg:px-10">
      <Link href="/mods" className="text-sm font-medium text-muted transition-colors hover:text-foreground">
        ← {t.back}
      </Link>
      <h1 className="mt-5 font-display text-[clamp(2rem,5vw,3.25rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-foreground">{t.title}</h1>
      <p className="mt-5 text-lg leading-relaxed text-muted">{t.description}</p>
      <Link href="/docs/modding/start/first-content-mod" className={`${linkClass} mt-3 inline-block text-[15px]`}>{t.guide}</Link>
      <div className="mt-10">
        <ModGenerator t={t} builds={builds} />
      </div>
    </main>
  );
}
