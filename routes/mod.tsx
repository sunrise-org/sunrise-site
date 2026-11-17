import type { Metadata } from "@/lib/head";
import Image from "@/components/image";
import Link from "@/components/link";
import { notFound } from "@/lib/navigation";
import { Suspense, type ReactNode } from "react";
import { markdown } from "@/components/docs-markdown";
import { DocsProse } from "@/components/docs-page-tools";
import { ShieldIcon } from "@/components/icons";
import { JsonLd } from "@/components/json-ld";
import { ModDownload } from "@/components/mod-download";
import { ModEditLink } from "@/components/mod-edit-link";
import { ModGallery } from "@/components/mod-gallery";
import { ModRating } from "@/components/mod-rating";
import { getMod, getModRatings, getMods } from "@/components/mods-data";
import {
  CAPABILITIES,
  KIND_NAMES,
  POLICY_URL,
  REGISTRY,
  apiLabel,
  buildsOn,
  categoriesOf,
  categoryLabel,
  downloadsText,
  fileSize,
  githubRepo,
  https,
  installCommand,
  isOfficial,
  owners,
  ratingOf,
  safeDownloads,
  screenshotsOf,
  starsOf,
  tagsOf,
  type ModProject,
} from "@/components/mods-logic";
import { GitHubStars, ModIcon, Stars } from "@/components/mods-ui";
import { PixelAurora } from "@/components/pixel-aurora";
import { absolute, breadcrumbs, OPERATING_SYSTEMS, pageMetadata } from "@/components/site";

export async function generateStaticParams() {
  const mods = await getMods();
  return mods?.length ? mods.map((p) => ({ id: p.id })) : [{ id: "__none__" }];
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const p = await getMod(id);
  if (!p) return { title: "Not in the registry · Sunrise mods", robots: { index: false } };
  const kind = (KIND_NAMES[p.kind] ?? "Mod").toLowerCase();
  const authors = (p.authors ?? []).join(", ");
  const summary = p.summary ? `${p.summary.trim().replace(/[.!?]?$/, (end) => end || ".")} ` : "";
  return pageMetadata({
    title: `${p.name}: ${kind} for Sunrise`,
    description: `${summary}A ${kind} for Sunrise${authors ? ` by ${authors}` : ""}, reviewed before it was listed.`,
    path: `/mods/${p.id}`,
    image: { url: `/mods/${p.id}/opengraph-image`, width: 1200, height: 630, alt: `${p.name}, a ${kind} for Sunrise` },
  });
}

function ModJsonLd({ p, rating }: { p: ModProject; rating: ReturnType<typeof ratingOf> }) {
  const v = p.versions[0];
  const path = `/mods/${p.id}`;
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
            dateModified: v.published,
            license: /^[\w.+-]+$/.test(p.license) ? `https://spdx.org/licenses/${p.license}.html` : p.license,
            author: (p.authors ?? []).map((name) => ({ "@type": "Person", name })),
            offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
            isAccessibleForFree: true,
            interactionStatistic: {
              "@type": "InteractionCounter",
              interactionType: "https://schema.org/DownloadAction",
              userInteractionCount: safeDownloads(p.downloads),
            },
            ...(rating
              ? { aggregateRating: { "@type": "AggregateRating", ratingValue: rating.average.toFixed(1), ratingCount: rating.count, bestRating: 5, worstRating: 1 } }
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

const CODE = "rounded bg-lavender px-1 py-0.5 font-mono text-[0.88em] text-foreground";
const LINK = "text-accent-ink underline underline-offset-4 hover:text-foreground";

function Dot() {
  return (
    <span aria-hidden className="text-muted">
      ·
    </span>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12 first:mt-0">
      <h2 className="font-display text-[1.6rem] leading-tight font-semibold tracking-[-0.02em] text-foreground">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function byHand(kind: string): ReactNode {
  if (kind === "mod")
    return (
      <>
        put it in <code className={CODE}>sunrise-mods/</code> beside <code className={CODE}>options.txt</code> in the game folder, then turn it on in the
        game: Options, then Mods
      </>
    );
  if (kind === "native-mod")
    return (
      <>
        unzip it into a folder, then build the game with it: <code className={CODE}>horizon-launcher native-build FOLDER --trust-native-code</code>. It
        plays in the Native mods instance
      </>
    );
  if (kind === "resourcepack")
    return (
      <>
        put it in <code className={CODE}>resourcepacks/</code> beside <code className={CODE}>options.txt</code>, then turn it on in Options, then Resource
        Packs
      </>
    );
  if (kind === "modpack") return "a modpack lists registry mods: install them one by one, or wait for the launcher to install modpacks";
  if (kind === "datapack")
    return (
      <>
        put it in <code className={CODE}>datapacks/</code> inside a world&apos;s folder (<code className={CODE}>saves/WORLD/datapacks/</code>), then open the
        world, or run <code className={CODE}>/reload</code> in it
      </>
    );
  return (
    <>
      put it in <code className={CODE}>shaderpacks/</code> beside <code className={CODE}>options.txt</code>, then pick it in Options, then Sunrise
      Settings, then Shader Packs
    </>
  );
}

const CHIP = "inline-flex h-7 items-center rounded-md px-2.5 text-[13px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent";

function Chips({ p }: { p: ModProject }) {
  const categories = categoriesOf(p);
  const tags = tagsOf(p);
  if (!categories.length && !tags.length) return null;
  return (
    <ul aria-label="Categories and tags" className="mt-4 flex flex-wrap gap-1.5">
      {categories.map((c) => (
        <li key={`c-${c}`}>
          <Link
            href={`/mods?kind=${encodeURIComponent(p.kind)}&category=${encodeURIComponent(c)}`}
            className={`${CHIP} bg-lavender/15 text-accent-ink hover:bg-lavender/25`}
          >
            {categoryLabel(c)}
          </Link>
        </li>
      ))}
      {tags.map((t) => (
        <li key={`t-${t}`}>
          <Link href={`/mods?q=${encodeURIComponent(t)}`} className={`${CHIP} bg-lavender text-muted hover:bg-lavender hover:text-foreground`}>
            #{t}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function FileFacts({ p }: { p: ModProject }) {
  const v = p.versions[0];
  return (
    <div className="rounded-2xl bg-surface p-5 sm:p-6">
      <h2 className="text-[17px] font-semibold text-foreground">File</h2>
      <dl className="mt-4 space-y-3 text-[14px]">
        <div>
          <dt className="text-muted">Name</dt>
          <dd className="mt-0.5 break-all">
            <a href={https(v.file.url)} className={LINK}>
              {v.file.name}
            </a>
          </dd>
        </div>
        <div>
          <dt className="text-muted">Size</dt>
          <dd className="mt-0.5 text-foreground">{fileSize(v.file.size)}</dd>
        </div>
        <div>
          <dt className="text-muted">SHA-256</dt>
          <dd className="mt-1 font-mono text-[12px] leading-relaxed break-all text-foreground">{v.file.sha256}</dd>
        </div>
        {p.key && (
          <div>
            <dt className="text-muted">Signing key</dt>
            <dd className="mt-1 font-mono text-[12px] leading-relaxed break-all text-foreground">{p.key}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}

function Publisher({ p }: { p: ModProject }) {
  const people = owners(p);
  return (
    <div className="rounded-2xl bg-surface p-5 sm:p-6">
      <h2 className="text-[17px] font-semibold text-foreground">Publisher</h2>
      <dl className="mt-4 space-y-3 text-[14px]">
        {people.length > 0 && (
          <div>
            <dt className="text-muted">Published by</dt>
            <dd className="mt-1.5 flex flex-wrap gap-x-3 gap-y-2">
              {people.map((o) => (
                <a key={o} href={`https://github.com/${o}`} className="inline-flex items-center gap-2 font-medium text-foreground transition-colors hover:text-foreground">
                  <Image src={`https://avatars.githubusercontent.com/${o}?s=48`} alt="" width={24} height={24} unoptimized className="size-6 rounded-[6px]" />@{o}
                </a>
              ))}
            </dd>
          </div>
        )}
        <div>
          <dt className="text-muted">Signature</dt>
          <dd className="mt-1 flex items-start gap-1.5 text-foreground">
            {p.key ? (
              <>
                <ShieldIcon className="mt-0.5 size-4 shrink-0 text-success-ink" />
                Signed: every file is signed with the author&apos;s key
              </>
            ) : (
              "Unsigned: the file is pinned by its checksum, not signed"
            )}
          </dd>
        </div>
      </dl>
      <div className="mt-4 empty:hidden">
        <ModEditLink id={p.id} owners={people} />
      </div>
    </div>
  );
}

function Links({ p }: { p: ModProject }) {
  const links = [
    https(p.source) && { href: https(p.source), label: "Source code" },
    { href: `${REGISTRY}/blob/main/mods/${p.id}.toml`, label: "Its entry in the registry" },
    { href: `${REGISTRY}/issues/new?template=report.yml&title=${encodeURIComponent(p.id)}`, label: "Report it" },
  ].filter((l): l is { href: string; label: string } => Boolean(l));
  return (
    <ul className="space-y-1 px-1 text-[14px]">
      {links.map((l) => (
        <li key={l.label}>
          <a href={l.href} className="group inline-flex items-center gap-1.5 py-1 font-medium text-accent-ink hover:text-foreground">
            {l.label}
            <span aria-hidden className="transition-transform group-hover:translate-x-0.5">
              →
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

async function ModContent({ params }: Pick<{ params: Promise<{ id: string }> }, "params">) {
  const { id } = await params;
  const [p, ratings] = await Promise.all([getMod(id), getModRatings()]);
  if (!p) notFound();
  const v = p.versions[0];
  const rating = ratingOf(ratings, p.id);
  const authors = (p.authors ?? []).join(", ");
  const caps = v.capabilities ?? [];
  const shots = screenshotsOf(p);
  const stars = starsOf(p);

  return (
    <main id="main-content" tabIndex={-1}>
      <ModJsonLd p={p} rating={rating} />
      <section className="relative isolate overflow-hidden pt-32 pb-12 sm:pt-40 sm:pb-16">
        <PixelAurora moonTop={104} className="absolute top-0 left-0 -z-10" />
        <div className="mx-auto w-full max-w-6xl px-6 lg:px-10">
          <Link href="/mods" className="group inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-foreground">
            <span aria-hidden className="transition-transform group-hover:-translate-x-0.5">
              ←
            </span>
            Every mod
          </Link>
          <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-6">
            <ModIcon id={p.id} icon={https(p.icon)} size={80} className="rounded-2xl" />
            <div className="max-w-2xl min-w-0">
              <p className="text-sm text-muted">
                {KIND_NAMES[p.kind] ?? p.kind}
                {authors ? ` by ${authors}` : ""}
              </p>
              <h1 className="mt-2 font-display text-[clamp(2.25rem,5.5vw,3.75rem)] leading-[1.04] font-semibold tracking-[-0.035em] text-foreground">{p.name}</h1>
              {p.summary && <p className="mt-4 text-lg leading-relaxed text-muted">{p.summary}</p>}
              <p className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                {rating && <Stars rating={rating} className="text-muted" />}
                {rating && stars > 0 && <Dot />}
                {stars > 0 && (
                  <a href={githubRepo(p.source)} className="transition-colors hover:text-foreground">
                    <GitHubStars stars={stars} />
                  </a>
                )}
                {!rating && !stars && <span>No ratings yet</span>}
                <Dot />
                <span className="tabular-nums">{downloadsText(safeDownloads(p.downloads))}</span>
                <Dot />
                <span>Version {v.version}</span>
                <Dot />
                <span>{p.license}</span>
                {v.side && (
                  <>
                    <Dot />
                    <span>{v.side === "client" ? "Client side" : v.side}</span>
                  </>
                )}
              </p>
              <Chips p={p} />
            </div>
          </div>
        </div>
      </section>

      <section className="bg-lavender py-12 sm:py-16">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:px-10">
          <div className="min-w-0">
            <p className="text-sm leading-relaxed text-muted">
              {isOfficial(p)
                ? "Made by Sunrise. "
                : `Made by ${authors || "its authors"}. Its authors own it and answer for it. Not made or endorsed by the Sunrise project. `}
              <a href={POLICY_URL} className={LINK}>
                Mod policy
              </a>
            </p>
            {p.description && (
              <div className="mt-6">
                <DocsProse html={markdown(p.description)} />
              </div>
            )}

            {shots.length > 0 && (
              <Part title="Screenshots">
                <ModGallery name={p.name} shots={shots} />
              </Part>
            )}

            {p.kind === "mod" && (
              <Part title="What it may do">
                {caps.length ? (
                  <ul className="space-y-2 text-[16px] text-muted">
                    {caps.map((c) => (
                      <li key={c} className="flex gap-2.5">
                        <span aria-hidden className="text-accent-ink">
                          ·
                        </span>
                        {CAPABILITIES[c] ? `May ${CAPABILITIES[c]}` : `Uses the ${c} capability`}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[16px] text-muted">It asks for nothing beyond writing its own log.</p>
                )}
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  Mods run in a sandbox with no file, network or clock access. The game refuses a mod whose code uses more than this list.
                </p>
              </Part>
            )}

            {p.kind === "native-mod" && (
              <Part title="Native code">
                <p className="text-[16px] leading-relaxed text-muted">
                  A native mod is Rust code that the launcher compiles into a game of its own, the Native mods instance. It is not sandboxed: it can do anything
                  you can on this computer. The launcher builds it only after a warning that names it, and a reviewer read its source before it was listed. Read
                  the source yourself before you build it.{" "}
                  <Link href="/docs/mods" className={LINK}>
                    How native mods work
                  </Link>
                </p>
              </Part>
            )}

            {(v.requires ?? []).length > 0 && (
              <Part title="Its mods">
                <ul className="space-y-2 text-[16px]">
                  {v.requires?.map((r) => (
                    <li key={r.id}>
                      <Link href={`/mods/${r.id}`} className={LINK}>
                        {r.id}
                      </Link>{" "}
                      <span className="text-muted">{r.version}</span>
                    </li>
                  ))}
                </ul>
              </Part>
            )}

            <Part title="Versions">
              <ul className="divide-y divide-line rounded-2xl bg-surface">
                {p.versions.map((x) => (
                  <li key={x.version} className="px-5 py-4 sm:px-6">
                    <p className="flex flex-wrap items-baseline gap-x-2">
                      <span className="font-semibold text-foreground">{x.version}</span>
                      <span className="text-sm text-muted">
                        {[x.published, `for Minecraft ${x.game}`, apiLabel(x.api)].filter(Boolean).join(" · ")}
                      </span>
                    </p>
                    {buildsOn(x) && (
                      <p className={`mt-1 text-sm ${buildsOn(x)?.ok ? "text-success-ink" : "text-danger-ink"}`}>{buildsOn(x)?.text}</p>
                    )}
                    {x.changelog && (
                      <div className="mt-2 text-[15px]">
                        <DocsProse html={markdown(x.changelog)} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </Part>
          </div>

          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <ModDownload
              name={p.name}
              url={https(v.file.url)}
              fileName={v.file.name}
              size={fileSize(v.file.size)}
              version={v.version}
              command={installCommand(p.id)}
              signed={Boolean(p.key)}
              byHand={byHand(p.kind)}
            />
            <FileFacts p={p} />
            <Publisher p={p} />
            <ModRating id={p.id} owners={owners(p)} />
            <Links p={p} />
          </aside>
        </div>
      </section>
    </main>
  );
}

function ModSkeleton() {
  return (
    <main id="main-content" tabIndex={-1}>
      <section className="pt-32 pb-12 sm:pt-40 sm:pb-16">
        <div className="mx-auto flex w-full max-w-6xl gap-6 px-6 lg:px-10">
          <div className="size-20 shrink-0 rounded-2xl bg-surface/80" />
          <div className="w-full max-w-xl space-y-3 pt-2">
            <div className="h-4 w-40 rounded bg-surface/80" />
            <div className="h-12 w-3/4 rounded-lg bg-lavender" />
            <div className="h-5 w-full rounded bg-surface/80" />
          </div>
        </div>
      </section>
    </main>
  );
}

export default function ModPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<ModSkeleton />}>
      <ModContent params={params} />
    </Suspense>
  );
}
