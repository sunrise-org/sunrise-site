import type { Metadata } from "@/lib/head";
import Link from "@/components/link";
import { notFound } from "@/lib/navigation";
import { Suspense } from "react";
import { ModEditForm } from "@/components/mod-edit-form";
import { getMod, getMods } from "@/components/mods-data";
import { KIND_NAMES, categoriesOf, https, owners, screenshotsOf, tagsOf } from "@/components/mods-logic";

export async function generateStaticParams() {
  const mods = await getMods();
  return mods?.length ? mods.map((p) => ({ id: p.id })) : [{ id: "__none__" }];
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const p = await getMod(id);
  return { title: p ? `Edit ${p.name} · Sunrise mods` : "Not in the registry · Sunrise mods", robots: { index: false } };
}

async function EditContent({ params }: Pick<{ params: Promise<{ id: string }> }, "params">) {
  const { id } = await params;
  const p = await getMod(id);
  if (!p) notFound();
  return (
    <>
      <Link href={`/mods/${p.id}`} className="text-sm font-medium text-muted transition-colors hover:text-foreground">
        ← {p.name}
      </Link>
      <h1 className="mt-5 font-display text-[clamp(2rem,5vw,3.25rem)] leading-[1.05] font-semibold tracking-[-0.03em] text-foreground">Edit {p.name}</h1>
      <p className="mt-4 text-lg leading-relaxed text-muted">
        Its page on this site and in the launcher: {KIND_NAMES[p.kind]?.toLowerCase() ?? p.kind}, version {p.versions[0].version}.
      </p>
      <div className="mt-10">
        <ModEditForm
          project={{
            id: p.id,
            kind: p.kind,
            name: p.name,
            summary: p.summary ?? "",
            description: p.description ?? "",
            authors: p.authors ?? [],
            owners: owners(p),
            license: p.license,
            source: https(p.source),
            icon: https(p.icon),
            categories: categoriesOf(p),
            tags: tagsOf(p),
            screenshots: screenshotsOf(p),
          }}
        />
      </div>
    </>
  );
}

export default function EditPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-3xl px-6 pt-32 pb-24 sm:pt-36 lg:px-10">
      <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
        <EditContent params={params} />
      </Suspense>
    </main>
  );
}
