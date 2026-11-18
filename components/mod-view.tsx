import Image from "@/components/image";
import Link from "@/components/link";
import { Fragment, type ReactNode } from "react";
import { markdown, type DocHeading } from "@/components/docs-markdown";
import { DocsProse } from "@/components/docs-page-tools";
import { CheckIcon, ChevronDownIcon, DownloadIcon, ShieldIcon, XIcon } from "@/components/icons";
import { ModDownload } from "@/components/mod-download";
import { ModEditLink } from "@/components/mod-edit-link";
import { ModFileLink } from "@/components/mod-file-link";
import { ModGallery } from "@/components/mod-gallery";
import { ModRating } from "@/components/mod-rating";
import { ModTabs, type ModTab } from "@/components/mod-tabs";
import {
  CAPABILITIES,
  KIND_NAMES,
  POLICY_URL,
  REGISTRY,
  apiLabel,
  buildsOn,
  calendarDate,
  categoriesOf,
  categoryLabel,
  downloadsText,
  fileSize,
  githubRepo,
  https,
  installCommand,
  isOfficial,
  owners,
  safeDownloads,
  screenshotsOf,
  starsOf,
  tagsOf,
  type ModProject,
  type Rating,
} from "@/components/mods-logic";
import { GitHubStars, ModIcon, Stars } from "@/components/mods-ui";
import { PixelAurora } from "@/components/pixel-aurora";

// A mod's page from its registry entry: the built page (routes/mod.tsx) and the live one for a mod listed since the build
// (mod-live.tsx) render the same thing.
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
        put it in <code className={CODE}>sunrise-mods/</code> beside <code className={CODE}>options.txt</code> in the game folder, then turn it on in the game:
        Options, then Mods
      </>
    );
  if (kind === "native-mod")
    return (
      <>
        unzip it into a folder, then build the game with it: <code className={CODE}>horizon-launcher native-build FOLDER --trust-native-code</code>. It plays in
        the Native mods instance
      </>
    );
  if (kind === "modpack") return "a modpack lists registry mods: install them one by one, or wait for the launcher to install modpacks";
  if (kind === "shader")
    return (
      <>
        put it in <code className={CODE}>shaderpacks/</code> beside <code className={CODE}>options.txt</code>, then pick it in Options, then Sunrise Settings,
        then Shader Packs
      </>
    );
  return "install it with the launcher";
}

const CHIP =
  "inline-flex h-7 items-center rounded-md px-2.5 text-[13px] font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent";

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
    <div className="px-5 pb-5">
      <dl className="space-y-3 text-[14px]">
        <div>
          <dt className="text-muted">Name</dt>
          <dd className="mt-0.5 break-all">
            <ModFileLink id={p.id} sha256={v.file.sha256} href={https(v.file.url)} className={LINK}>
              {v.file.name}
            </ModFileLink>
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

function Publisher({ p, editable }: { p: ModProject; editable: boolean }) {
  const people = owners(p);
  return (
    <div className="rounded-2xl border border-line/70 bg-surface/92 p-5 backdrop-blur-md">
      <h2 className="text-[17px] font-semibold text-foreground">Publisher</h2>
      <dl className="mt-3 space-y-3 text-[14px]">
        {people.length > 0 && (
          <div>
            <dt className="text-muted">Published by</dt>
            <dd className="mt-1.5 flex flex-wrap gap-x-3 gap-y-2">
              {people.map((o) => (
                <a
                  key={o}
                  href={`https://github.com/${o}`}
                  className="inline-flex items-center gap-2 font-medium text-foreground transition-colors hover:text-foreground"
                >
                  <Image
                    src={`https://avatars.githubusercontent.com/${o}?size=128`}
                    alt=""
                    width={24}
                    height={24}
                    unoptimized
                    className="size-6 rounded-[6px]"
                  />
                  @{o}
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
      {editable && (
        <div className="mt-4 empty:hidden">
          <ModEditLink id={p.id} owners={people} />
        </div>
      )}
    </div>
  );
}

function Links({ p }: { p: ModProject }) {
  const links = [
    https(p.source) && { href: https(p.source), label: "Source code" },
    {
      href: `${REGISTRY}/blob/main/mods/${p.id}.toml`,
      label: "Its entry in the registry",
    },
    {
      href: `${REGISTRY}/issues/new?template=report.yml&title=${encodeURIComponent(p.id)}`,
      label: "Report it",
    },
  ].filter((l): l is { href: string; label: string } => Boolean(l));
  return (
    <ul className="space-y-1 rounded-2xl border border-line/70 bg-surface/92 px-5 py-3 text-[14px] backdrop-blur-md">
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

function Panel({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section
      id={`panel-${id}`}
      data-mod-panel={id}
      role="tabpanel"
      aria-labelledby={`tab-${id}`}
      aria-label={title}
      tabIndex={0}
      className="min-w-0 outline-none focus-visible:ring-2 focus-visible:ring-accent rounded-xl"
    >
      {children}
    </section>
  );
}

function SideCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-line/70 bg-surface/92 p-5 backdrop-blur-md">
      <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
      <div className="mt-3 text-[14px]">{children}</div>
    </div>
  );
}

function Row({ k, children }: { k: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3 py-1">
      <dt className="text-muted">{k}</dt>
      <dd className="text-right text-foreground">{children}</dd>
    </div>
  );
}

// editable: false on the live page, since /mods/<id>/edit is built with the mod's page and isn't there yet.
export function ModView({ p, rating, head, editable = true }: { p: ModProject; rating: Rating | null; head?: ReactNode; editable?: boolean }) {
  const v = p.versions[0];
  const authors = (p.authors ?? []).join(", ");
  const caps = v.capabilities ?? [];
  const shots = screenshotsOf(p);
  const stars = starsOf(p);
  const downloads = safeDownloads(p.downloads);
  const build = buildsOn(v);
  const tabs: ModTab[] = [
    { id: "description", label: "Description" },
    ...(shots.length ? [{ id: "gallery", label: "Gallery", count: shots.length }] : []),
    { id: "changelog", label: "Changelog" },
    { id: "versions", label: "Versions", count: p.versions.length },
  ];
  // One id list for the description and every changelog, starting with the tabs' ids: a heading's anchor is unique on
  // the page and never a tab's (a "Versions" heading becomes #versions-2), so the tabs can tell the two apart.
  const headings: DocHeading[] = tabs.flatMap((t) => [t.id, `tab-${t.id}`, `panel-${t.id}`].map((id) => ({ level: 2, text: t.label, id })));

  return (
    <main id="main-content" tabIndex={-1}>
      {head}
      <section className="relative isolate overflow-hidden pt-28 sm:pt-32">
        {shots[0] ? (
          <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-[30rem] overflow-hidden [mask-image:linear-gradient(black_40%,transparent)]">
            <Image src={shots[0]} alt="" width={1600} height={900} unoptimized className="size-full scale-110 object-cover opacity-35 blur-md" />
            <div className="absolute inset-0 bg-background/55" />
          </div>
        ) : (
          <PixelAurora moonTop={104} className="absolute top-0 left-0 -z-10" />
        )}
        <div className="mx-auto w-full max-w-6xl px-6 lg:px-10">
          <Link href="/mods" className="group inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-foreground">
            <span aria-hidden className="transition-transform group-hover:-translate-x-0.5">
              ←
            </span>
            Every mod
          </Link>
          <div className="mt-6 overflow-hidden rounded-3xl border border-line/70 bg-surface/92 shadow-[0_20px_60px_-30px_rgba(0,0,0,0.6)] backdrop-blur-md">
            <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
              <div className="flex min-w-0 flex-col gap-5 sm:flex-row sm:items-start">
                <ModIcon id={p.id} icon={https(p.icon)} size={104} className="rounded-3xl" />
                <div className="min-w-0">
                  <p className="text-sm text-muted">
                    {KIND_NAMES[p.kind] ?? p.kind}
                    {authors ? ` by ${authors}` : ""}
                  </p>
                  <h1 className="mt-1 font-display text-[clamp(2.2rem,5vw,3.4rem)] leading-[1.04] font-semibold tracking-[-0.035em] text-foreground">
                    {p.name}
                  </h1>
                  {p.summary && <p className="mt-3 max-w-2xl text-[17px] leading-relaxed text-muted">{p.summary}</p>}
                  <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                    {rating && <Stars rating={rating} className="text-muted" />}
                    {rating && <Dot />}
                    {stars > 0 && (
                      <>
                        <a href={githubRepo(p.source)} className="transition-colors hover:text-foreground">
                          <GitHubStars stars={stars} />
                        </a>
                        <Dot />
                      </>
                    )}
                    {downloads > 0 && (
                      <>
                        <span className="tabular-nums">{downloadsText(downloads)}</span>
                        <Dot />
                      </>
                    )}
                    <span>{p.license}</span>
                    {calendarDate(v.published) && (
                      <>
                        <Dot />
                        <span>Updated {calendarDate(v.published)}</span>
                      </>
                    )}
                  </p>
                  <Chips p={p} />
                </div>
              </div>
              <div className="min-w-0 lg:max-w-[24rem] lg:pb-1">
                <ModDownload
                  id={p.id}
                  sha256={v.file.sha256}
                  name={p.name}
                  url={https(v.file.url)}
                  fileName={v.file.name}
                  size={fileSize(v.file.size)}
                  version={v.version}
                  command={installCommand(p.id)}
                  signed={Boolean(p.key)}
                  byHand={byHand(p.kind)}
                />
              </div>
            </div>
            <div className="border-t border-line bg-background/40 px-4 sm:px-6">
              <ModTabs tabs={tabs} />
            </div>
          </div>
        </div>
      </section>

      <section className="pt-6 pb-12 sm:pb-16">
        <div className="mx-auto grid w-full max-w-6xl gap-6 px-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:px-10">
          <div
            data-mod-panels
            className="min-w-0 space-y-12 self-start p-6 sm:p-8 rounded-3xl border border-line/70 bg-surface/92 shadow-[0_20px_60px_-30px_rgba(0,0,0,0.6)] backdrop-blur-md [&[data-mod-panels=ready]]:space-y-0"
          >
            <Panel id="description" title="Description">
              {p.kind === "native-mod" && (
                <p className="mb-6 rounded-2xl border border-danger-ink/30 bg-danger-ink/8 px-4 py-3 text-[14px] leading-relaxed text-danger-ink">
                  Native mod: not sandboxed, so it can do anything you can on this computer. A reviewer read its source before it was listed, and the launcher
                  builds it into a game of its own after a warning that names it. Read the source yourself before you build it.{" "}
                  <Link href="/docs/mods" className="underline underline-offset-4 hover:text-foreground">
                    How native mods work
                  </Link>
                </p>
              )}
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
                  <DocsProse html={markdown(p.description, headings)} />
                </div>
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
            </Panel>

            {shots.length > 0 && (
              <Panel id="gallery" title="Gallery">
                <ModGallery name={p.name} shots={shots} />
              </Panel>
            )}

            <Panel id="changelog" title="Changelog">
              <ol className="relative space-y-8 border-l border-line pl-6">
                {p.versions.map((x) => (
                  <li key={x.version} className="relative">
                    <span aria-hidden className="absolute top-2 -left-[29px] size-2.5 rounded-full bg-accent ring-4 ring-background" />
                    <h2 className="text-[18px] font-semibold text-foreground">
                      {x.version}{" "}
                      <span className="text-sm font-normal text-muted">{[calendarDate(x.published), `Minecraft ${x.game}`].filter(Boolean).join(" · ")}</span>
                    </h2>
                    {x.changelog ? (
                      <div className="mt-2 text-[15px]">
                        <DocsProse html={markdown(x.changelog, headings)} />
                      </div>
                    ) : (
                      <p className="mt-2 text-[15px] text-muted">No notes for this version.</p>
                    )}
                  </li>
                ))}
              </ol>
            </Panel>

            <Panel id="versions" title="Versions">
              <div className="overflow-x-auto rounded-2xl border border-line/60 bg-surface">
                <table className="w-full min-w-[36rem] text-left text-[14px]">
                  <thead className="text-[12px] text-muted">
                    <tr>
                      <th className="px-4 py-3 font-medium">Version</th>
                      <th className="px-4 py-3 font-medium">Minecraft</th>
                      <th className="px-4 py-3 font-medium">Published</th>
                      <th className="px-4 py-3 font-medium">Size</th>
                      <th className="px-4 py-3 font-medium">Sunrise</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {p.versions.map((x, i) => {
                      const b = buildsOn(x);
                      return (
                        <Fragment key={x.version}>
                          <tr className="border-t border-line">
                            <td className="px-4 pt-3 pb-1 font-semibold text-foreground">
                              {x.version}
                              {i === 0 && (
                                <span className="ml-2 rounded-md bg-success-ink/15 px-1.5 py-0.5 text-[11px] font-medium text-success-ink">Latest</span>
                              )}
                            </td>
                            <td className="px-4 pt-3 pb-1">{x.game}</td>
                            <td className="px-4 pt-3 pb-1 text-muted">{calendarDate(x.published) || "–"}</td>
                            <td className="px-4 pt-3 pb-1 text-muted tabular-nums">{fileSize(x.file.size)}</td>
                            <td className={`px-4 pt-3 pb-1 ${b ? (b.ok ? "text-success-ink" : "text-danger-ink") : "text-muted"}`}>
                              {b ? (
                                <span className="inline-flex items-center gap-1">
                                  {b.ok ? <CheckIcon className="size-3.5 shrink-0" /> : <XIcon className="size-3.5 shrink-0" />}
                                  {b.label}
                                </span>
                              ) : (
                                apiLabel(x.api) || "–"
                              )}
                            </td>
                            <td className="px-4 pt-3 pb-1 text-right">
                              {https(x.file.url) && (
                                <ModFileLink
                                  id={p.id}
                                  sha256={x.file.sha256}
                                  href={https(x.file.url)}
                                  label={`Download ${p.name} ${x.version}`}
                                  className="inline-flex h-8 items-center rounded-lg bg-lavender px-3 text-[13px] font-medium text-foreground transition-colors hover:bg-sky-surface"
                                >
                                  <DownloadIcon className="mr-1.5 size-3.5" />
                                  Download
                                </ModFileLink>
                              )}
                            </td>
                          </tr>
                          <tr>
                            <td colSpan={6} className="px-4 pb-3 text-[12px] text-muted">
                              {b?.detail && <span className="mb-1 block text-danger-ink">{b.detail}</span>}
                              SHA-256 <span className="font-mono break-all text-foreground/80">{x.file.sha256}</span>
                            </td>
                          </tr>
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Panel>
          </div>

          <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
            <SideCard title="Compatibility">
              <dl>
                <Row k="Minecraft">{v.game}</Row>
                {v.side && <Row k="Side">{v.side === "client" ? "Client" : v.side}</Row>}
                {apiLabel(v.api) && <Row k={v.api?.startsWith("native-") ? "Made on" : "Mod API"}>{apiLabel(v.api).replace(/^(made on |API )/, "")}</Row>}
              </dl>
              {build && (
                <div className={`mt-3 border-t border-line pt-3 ${build.ok ? "text-success-ink" : "text-danger-ink"}`}>
                  <p className="inline-flex items-center gap-1.5 font-medium">
                    {build.ok ? <CheckIcon className="size-3.5 shrink-0" /> : <XIcon className="size-3.5 shrink-0" />}
                    {build.label}
                  </p>
                  {build.detail && <p className="mt-1 text-[13px] break-words">{build.detail}</p>}
                  {!build.ok && <p className="mt-1 text-[13px] text-muted">From the registry&apos;s daily check.</p>}
                </div>
              )}
              {p.kind === "mod" && (
                <div className="mt-3 border-t border-line pt-3">
                  <p className="text-muted">What it may do</p>
                  <ul className="mt-1.5 space-y-1 text-foreground">
                    {caps.length ? (
                      caps.map((c) => <li key={c}>{CAPABILITIES[c] ? `May ${CAPABILITIES[c]}` : `Uses ${c}`}</li>)
                    ) : (
                      <li>Nothing beyond its own log</li>
                    )}
                  </ul>
                </div>
              )}
            </SideCard>
            <Publisher p={p} editable={editable} />
            <ModRating id={p.id} owners={owners(p)} />
            <details className="group rounded-2xl border border-line/70 bg-surface/92 backdrop-blur-md">
              <summary className="cursor-pointer list-none px-5 py-4 text-[15px] font-semibold text-foreground">
                <span className="flex items-center justify-between">
                  File and signature
                  <ChevronDownIcon className="size-4 text-muted transition-transform group-open:rotate-180" />
                </span>
              </summary>
              <div className="-mt-2">
                <FileFacts p={p} />
              </div>
            </details>
            <Links p={p} />
          </aside>
        </div>
      </section>
    </main>
  );
}

export function ModSkeleton() {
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
