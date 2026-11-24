import type { Metadata } from "@/lib/head";
import { notFound } from "@/lib/navigation";
import { Suspense } from "react";
import { JsonLd } from "@/components/json-ld";
import { ModSkeleton, ModView } from "@/components/mod-view";
import { getMod, getModRatings, getMods } from "@/components/mods-data";
import { KIND_NAMES, calendarDate, https, portsOf, ratingOf, type ModProject } from "@/components/mods-logic";
import { absolute, breadcrumbs, OPERATING_SYSTEMS, pageMetadata } from "@/components/site";

export async function generateStaticParams() {
  const mods = await getMods();
  return mods?.length ? mods.map((p) => ({ slug: p.slug })) : [{ slug: "__none__" }];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = await getMod(slug);
  if (!p) return { title: "Not in the registry · Sunrise mods", robots: { index: false } };
  const kind = (KIND_NAMES[p.kind] ?? "Mod").toLowerCase();
  const authors = (p.authors ?? []).join(", ");
  const summary = p.summary ? `${p.summary.trim().replace(/[.!?]?$/, (end) => end || ".")} ` : "";
  return pageMetadata({
    title: `${p.name}: ${kind} for Sunrise`,
    description: `${summary}A ${kind} for Sunrise${authors ? ` by ${authors}` : ""}, reviewed before it was listed.`,
    path: `/mods/${p.slug}`,
    image: { url: `/mods/${p.slug}/opengraph-image`, width: 1200, height: 630, alt: `${p.name}, a ${kind} for Sunrise` },
  });
}

function ModJsonLd({ p, rating }: { p: ModProject; rating: ReturnType<typeof ratingOf> }) {
  const v = p.versions[0];
  const path = `/mods/${p.slug}`;
  return (
    <JsonLd
      data={{
        "@graph": [
          {
            "@type": "SoftwareApplication",
            name: p.name,
            description: p.summary,
            url: absolute(path),
            image: https(p.icon) || undefined,
            applicationCategory: "GameApplication",
            applicationSubCategory: KIND_NAMES[p.kind] ?? "Mod",
            operatingSystem: OPERATING_SYSTEMS,
            softwareRequirements: "Sunrise",
            softwareVersion: v.version,
            dateModified: calendarDate(v.published) || undefined,
            license: /^[\w.+-]+$/.test(p.license) ? `https://spdx.org/licenses/${p.license}.html` : p.license,
            author: (p.authors ?? []).map((name) => ({ "@type": "Person", name })),
            offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
            isAccessibleForFree: true,
            ...(rating
              ? {
                  aggregateRating: {
                    "@type": "AggregateRating",
                    ratingValue: rating.average.toFixed(1),
                    ratingCount: rating.count,
                    bestRating: 5,
                    worstRating: 1,
                  },
                }
              : {}),
          },
          breadcrumbs([
            { name: "Mods", path: "/mods" },
            { name: p.name, path },
          ]),
        ],
      }}
    />
  );
}

async function ModContent({ params }: Pick<{ params: Promise<{ slug: string }> }, "params">) {
  const { slug } = await params;
  const [mods, ratings] = await Promise.all([getMods(), getModRatings()]);
  const p = mods?.find((m) => m.slug === slug);
  if (!p) notFound();
  const rating = ratingOf(ratings, p.id);
  return <ModView p={p} ports={portsOf(mods ?? [], p.mod)} rating={rating} head={<ModJsonLd p={p} rating={rating} />} />;
}

export default function ModPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<ModSkeleton />}>
      <ModContent params={params} />
    </Suspense>
  );
}
