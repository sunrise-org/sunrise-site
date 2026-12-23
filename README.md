# playsunrise.net

Sunrise's public site: [Astro](https://astro.build) prerenders every page to static files, React islands refresh the
live parts in the browser, and Caddy serves the files. Every route the old Next.js server answered (`/api/revalidate`,
perf captures, release views, the registry and staff passthroughs; the journal and roadmap feeds dropped) is
the Rust `site` service, which is deployed beside it and isn't part of this repository. Sunrise's site is made by Xmilon and Umut, with an original
morning window scene, pixel animals and a layout built around Sunrise's docs and development.

## Working on it

Node 24 or newer.

```sh
npm ci
GITHUB_TOKEN=$(gh auth token) npm run build   # dist/ and the Caddyfile; the token only lifts GitHub's rate limit
npm run dev                                    # http://localhost:4321, without the site service's routes
npm run lint && npm run typecheck && npm test
```

To see the built site as production serves it, run Caddy on `dist/` with the generated Caddyfile and the site service
beside it, at the address in `SITE_SERVICE`:

```sh
docker run --rm --network host -v "$PWD/dist:/srv/site:ro" -v "$PWD/Caddyfile:/etc/caddy/Caddyfile:ro" \
  -e SITE_SERVICE=127.0.0.1:8080 caddy:2.11.9-alpine
```

The image is those two, copied as they are: `npm run build`, then `docker build .`. CI
(`.github/workflows/deploy.yml`) builds the pages once, tags them with `scripts/content-hash.mjs`, and builds the image
from that same `dist/` and Caddyfile, checking the hash before the build and again on the pushed image.

Then, against that address:

```sh
node scripts/axe.mjs http://127.0.0.1:8080                      # axe, script errors, CSP refusals, unhydrated islands, other hosts
node scripts/screens.mjs http://127.0.0.1:8080 screens astro     # the main pages, desktop and phone
node scripts/compare-heads.mjs http://127.0.0.1:8080 https://playsunrise.net   # link-preview tags against another deployment
```

## The mod generator

`/mods/generator` makes the project `cargo sunrise-mod new` writes, as a zip built in the browser
(`components/mod-template.ts`, `components/zip.ts`). The template text is `content/mod-template/template.json`, copied from
the tool's crate by `node scripts/sync-mod-template.mjs <checkout> <commit>`; re-run it when the tool's template changes.
`components/mod-template.test.ts` compares the zip with the real tool's output byte for byte (one content and one native
mod) when `SUNRISE_MOD_TOOL` names a `cargo-sunrise-mod` built from that commit or newer. The native form
lists SDK builds by Minecraft version, and the chosen SDK's version goes into the manifest. The list is read when the site
is built (`components/mod-sdks.ts`), because the page's CSP allows only the site itself: from the game's signed
`release-index.json`, or, with a warning in the build log, from the newest 25 `sdk-<commit>` releases and the version each
one's own `sdk.json` names. If that fails too, the build warns and the form offers content mods only.

## How the modding book stays current

`content/docs/modding` is a copy of Sunrise's own book, `docs/modding/src` in sunrise-org/sunrise, rewritten by
`scripts/sync-modding-docs.mjs` (its header says what the copy changes). Passing `--generated <dir>` imports the
generated reference chapters (`API reference`, `Hook notes`, `NeoForge counterparts`) and `sdk-tables.json` exported
by `tools/modding_export_generated.py --out <dir>` in Sunrise. The daily `.github/workflows/docs-sync.yml`
keeps it current through one reviewed PR on the fixed branch `docs/sync-modding-book`; it never merges. It does nothing
until the repository variable `DOCS_SYNC` is `on` (see "Owner setup" below).

- **Which commit.** `scripts/docs-sync-plan.mjs` takes the newest published `sdk-<sha>` release whose tag points at
  that full commit and for which a published Nightly's tag points at the same commit, in a fresh clone of
  sunrise-org/sunrise (never another repository). It also writes the PR body.
- **Which Minecraft line.** A Nightly's tag names its line: `nightly-<minecraft>` or `nightly-<minecraft>-YYYY-MM-DD`
  (`nightly-26.4`, `nightly-26.4.1-2026-12-20`). The older `nightly` and `nightly-YYYY-MM-DD` are 26.3's. When several
  lines publish, the book follows the numerically highest line that has such an SDK and Nightly pair (26.10 > 26.4.1 >
  26.4 > 26.3), then the newest SDK in that line, even if a lower line's SDK is newer. So it never alternates between lines.
- **build job** (read-only token, no environment, no App key): syncs the book, commits the candidate on the
  run's own commit of main, checks it (`scripts/docs-sync-scope.mjs`, below) and its routes and links
  (`scripts/docs-sync-check.mjs`: every old page and book redirect keeps a page or a redirect, every player doc link
  into the book reaches a page, directly or through a redirect, and the sync adds no link to a missing page or anchor), uploads it as a git bundle, and only then runs npm: lint, typecheck,
  tests and build.
- **publish job** (its own fresh runner, `docs-sync` environment): checks out the run's commit of main, verifies the
  bundled candidate with that commit's `scripts/docs-sync-scope.mjs`, and only then mints a token from the docs App
  (a separate App installed on this repository only, never a deploy App). Every action in the workflow is
  pinned to a full commit SHA. The token
  goes to two commands only: the push, which uses a lease and names its one ref, and `scripts/docs-sync-pr.mjs`. That
  script updates a PR only when the PR's head is this repository's own `docs/sync-modding-book` at the pushed commit and its
  base is `main`; a PR it opens must come back at the pushed commit, with a valid number. The job runs no npm and no
  fetched code.
- **The scope check** runs on the exact candidate commit against the trusted base. The candidate must have that base as
  its only parent, plain commit headers, the bot's identity and the planned message. It reads git's NUL-delimited,
  rename-free output, so a move shows both sides. Every side must sit under `content/docs/modding/` or
  `public/media/docs/modding/` at the repository root, matched exactly, case included. The paths must be plain ASCII
  names, every file a regular non-executable file (no symlinks, gitlinks or executables), no two paths may collide
  case-insensitively, and media the commit adds or changes must be a raster image whose bytes match its type. SVG is
  refused: the sync keeps the SVGs already reviewed into main and fails on a new or changed one, which then needs a
  hand-synced, reviewed PR (`--accept-svg <name>` names the SVG a person reviewed). `redirects.json` must parse as the
  book's redirects. Any git error fails the run.
- **The book's redirects.** The game's `docs/modding/redirects.json` maps each address its book removed or renamed to
  the page that replaced it, and the game's CI makes the PR that removes a page add its entry. The sync checks it
  against the pages and copies it to `content/docs/modding/redirects.json` (`{}` for a book without one); the build
  serves it next to `scripts/doc-redirects.json` and fails if the two send one address to different places.

Both jobs run on GitHub-hosted runners, each a fresh machine, and only for `schedule` or `workflow_dispatch` on
`refs/heads/main` while `DOCS_SYNC` is `on`. A first step checks the event, repository and branch case-sensitively, and
fails if main is not protected.

**Owner setup** for sunrise-org/sunrise-site (once, by an organization and repository admin):

1. Install the docs sync's own GitHub App on **sunrise-org/sunrise-site**, with repository permissions
   `Contents: write` and `Pull requests: write` and nothing else. Once the sync's old copy is retired, remove the App
   from the repository that copy ran in, so this is the only one it can write to.
2. Create an environment **`docs-sync`** with no required reviewers. Under deployment branches and tags, choose
   *Selected branches and tags* and add only `main`; leave admin bypass off. Put the docs App's key there as the
   secret `DOCS_SYNC_APP_PRIVATE_KEY` and its App id as the variable `DOCS_SYNC_APP_ID`; nothing else.
3. Add repository variables `DOCS_SYNC_APP_SLUG` (the App's slug) and `DOCS_SYNC_BOT_ID` (its bot account's user id,
   `gh api /users/<slug>[bot] --jq .id`). The commits carry that identity; the run checks the minted token's App
   against the slug.
4. Add a branch ruleset for `docs/sync-modding-book`: restrict updates, deletions and force pushes, with only the
   docs App as a bypass actor, so nobody else can move the branch.
5. Protect `main` (the jobs refuse to run otherwise), with the docs App on no bypass list for `main` or tags.
6. Last, after the old copy is retired so the two never run side by side, set the repository variable `DOCS_SYNC` to
   `on`. Any other value, or none, switches the sync off.

`source.json` records the commit the copy is from. Before syncing, `docs-sync.yml` runs
`scripts/docs-sync-generated.mjs` against the canonical `sunrise-org/sunrise` clone to read the exact
target commit's snapshot from `modding-book-generated` (published per `sdk-<sha>` by Sunrise's
`sdk-publish.yml`, under the same `sunrise-org/sunrise` `contents: write` trust boundary as `main` and
the SDK releases) and passes `--generated <dir>` to `scripts/sync-modding-docs.mjs`. If no exact
snapshot exists for the target commit yet, the sync skips cleanly rather than dropping already-published
generated chapters. `sync-modding-docs.mjs` uses `sdk-tables.json` for the SDK tables and copies the
generated reference chapters (`reference/api-reference.md`, `reference/hook-notes.md`,
`reference/neoforge-counterparts.md`) when present.

## Layout

```
src/pages/          Astro routes: one small file per page, which renders a module from routes/
src/layouts/        Document.astro (<html>, <head> from the page's metadata), Page.astro and PerfPage.astro (their client script)
src/content.config.ts   the docs collection: content/docs/**/*.md as written
routes/             the Next.js pages as they were (metadata, generateStaticParams, the page component), and routes/files/ (sitemap, robots, manifest)
components/         every section, page part and data loader, as on the Next.js site
perf/               the perf viewer (/perf and /perf/c/<id>)
lib/                helpers: head.ts (metadata to <head> tags in Next.js's order), render.ts, live.ts, cache.ts, navigation.ts
islands/            how client components become islands (below)
content/docs/       the player docs and the modding book copy, with nav.json
messages/           the site's text, en and es
styles/             globals.css (Tailwind 4), docs.css
public/             images, icons, the perf reader's wasm and fonts
scripts/            caddyfile.mjs, the checks (axe, screens, compare-heads), perf-assets.mjs, the docs sync
```

## How a page is made

- Each `src/pages/*.astro` file calls its `routes/` module for the page's metadata and component, and `lib/render.ts`
  prerenders the component with React's `prerender` (every Suspense boundary inline, so no inline scripts) inside the
  header and footer. `lib/head.ts` writes the `<head>` tags in the order Next.js wrote them, so link previews read the
  same tags; `scripts/compare-heads.mjs` checks that against a deployment.
- **Client components keep their `"use client"` line.** During the server render, `islands/vite-plugin.mjs` wraps each
  of their component exports (`islands/server.tsx`): one used outside another client component is prerendered as a
  root of its own inside `<sunrise-island>`, with its props as JSON. Server-rendered children travel as
  `<sunrise-slot>` HTML. `islands/client.tsx`, the page's one external script, hydrates each island with the same
  props and `useId` prefix. The perf viewer's islands load only on its pages (`PerfPage.astro`), with its CSS.
  The perf viewer, the staff dashboards and the mod forms are such islands (Astro's own `client:*`
  directives would leave inline scripts, which the CSP refuses).
- Props must be JSON (Dates are fine); a function or a Map passed from a server component to a client component fails
  the build with the prop's name.
- **Live data.** `lib/live.ts`'s `useLive` renders the prerendered value, then what the site service has now: the
  releases list and its view counts, the header's new-release dot, the launcher download links, the mods list and its
  ratings. In the browser, `components/github-api.ts` and `mods-data.ts` read through the site
  service (`/api/github/…`, `/api/registry/index.json`, `/api/mods/ratings`), which caches and allowlists them and checks the index's signature.
- **Releases** come from the game's signed `release-index.json` (`components/release-index-load.ts`): the build reads it from
  GitHub, the browser through the site service (`/api/release-index/…`), and both check its signature. Without it they warn
  and list GitHub's releases instead. A release's notes are read from GitHub when a visitor opens it.
- **Installers.** `npm run test:install-endpoints` checks that the launcher files `public/install.sh` and `install.ps1`
  download exist and are signed; CI runs it on its own.
- Pages are rebuilt with each push to `main`, and every hour (`.github/workflows/deploy.yml`). A mod published after a build
  has no page or share card until the next one; the list and the launcher show it at once.

## Data

At build time the loaders read GitHub (`GITHUB_TOKEN`, a read-only token, lifts the limit), the mod registry's index
(`MODS_INDEX_URL` points a build elsewhere) and the game's branch (`GAME_REPO`, `GAME_REF`, defaulting to `sunrise-org/sunrise` at `main`; README parity numbers,
`docs/api/*.md`). `lib/cache.ts` reads each once per build. A source that fails shows its page's fallback, as before.

Team profile pictures are fetched from GitHub during the build, resized to 96px WebP files and served
from `/avatars/`. The static preview needs no API for the pictures already built.

## Background artwork

`art/dawn-landscape.ts` draws separate sky, rising sun, terrain and meadow layers.
Run `node --experimental-strip-types scripts/dawn-stills.mjs` after changing it. This writes separate desktop and
phone WebP compositions in `public/art/`; `DawnBackdrop` chooses them with picture sources. Texture and softening
are baked into the scenery. CSS moves the sun and grass; `art/dawn-cats.ts` keeps the seated cats looking left
toward the sunrise, with ear, tail and head movements in a 100×40 canvas capped at 12fps. It follows the pause,
reduced-motion and tab-visibility controls; the tiny cat layer is softened separately.

## Caddy

`scripts/caddyfile.mjs` writes the Caddyfile from `dist/` at build time:

- **CSP:** hash-based. Pages carry no inline script (the build checks every HTML file and hashes any it finds), so
  `script-src` is `'self'` plus `https://static.cloudflareinsights.com/beacon.min.js/`, the versioned path Cloudflare
  Web Analytics' edge-injected beacon loads from (a plain `src` tag with SRI, so it needs no hash); it reports to this
  site's own `/cdn-cgi/rum`, so `connect-src` stays `'self'`. `style-src` keeps `'unsafe-inline'` for React's style
  attributes. Images may come from `cdn.playsunrise.net`; avatars and the mod registry's icons and screenshots come through `/api/image`. The perf pages add
  `'wasm-unsafe-eval'` and `connect-src` to 127.0.0.1 and localhost (`horizon-perf open`). Astro 7's own CSP option
  (stable since 6.0) writes a `<meta>` tag, which can't set `frame-ancestors`, and hashes inline scripts the site no
  longer has, so it isn't used.
- next.config.ts's redirects (308), and 308s for the 156 docs URLs sunrise-site main renamed or retired
  (`scripts/doc-redirects.json`), and the modding book's own (`content/docs/modding/redirects.json`); the build fails if
  one would hide a page or lands on none, or if two send one address to different places; its private headers for the staff pages and `/apply`, and its
  frame headers for the mod forms; no trailing slashes.
- `/api/*`, `/staff/api/*` and `/data/*` go to the site service (`SITE_SERVICE`), with
  bodies over 80 MB refused first.
- `/perf/c/<id>` serves `perf/c.html`, which reads the id from the address; `/opengraph-image`, `/og/docs/<slug>` and
  `/mods/<slug>/opengraph-image` serve the prerendered PNGs.
- A `/mods/<slug>` with no built page (a mod listed since the last build) serves `mods/registry-page.html`, which reads
  the registry in the browser and shows the mod, or the 404 page's text if the registry doesn't have it either; it is
  sent with `X-Robots-Tag: noindex`, and the next build prerenders the real page.

## Rules the site keeps

- The disclaimer, "Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.", is
  under the headline, in the phone menu, the footer and the 404 page.
- No Minecraft logo or wordmark; "Minecraft" appears only descriptively. No game files are offered or linked.
- Parity is worded as what the harnesses compare, never as a percentage.
- No cookies, ads, tracking across sites, third-party fonts or scripts of our own: the fonts are bundled
  (`@fontsource-variable`), Astro's telemetry is off in every script, and pages load nothing from another host but the
  CDN's images and Cloudflare Web Analytics' beacon, which Cloudflare injects at the edge (cookieless, anonymous visit
  counts; the privacy page says what it collects).
- Motion stops under `prefers-reduced-motion`; nothing hijacks the scroll.
- The site has one (dark) colour scheme; `scripts/axe.mjs` runs with the browser set to dark and to light.

## Text and translations

The header's, footer's and translated pages' text lives in `messages/<lang>.json` (`en.json` is the reference; `es.json`
must have every key, `tsc` checks it), read through `components/i18n.ts`. Spanish pages are `src/pages/es/*.astro`
rendering the same component with `locale="es"`; a page joins a language through `TRANSLATED_PATHS`
(`components/i18n-text.ts`), which drives the header, the footer's language links, hreflang and the sitemap.
Machine translations start unreviewed: `npm run i18n:unreviewed -- es` lists them.

## Room artwork

The window and page rooms are drawn in `art/`. `Page.astro` starts their canvases with a bundled script before the
React islands hydrate. Static PNGs use the same first frame and sizing; regenerate them after an art change with
`node --experimental-strip-types scripts/window-stills.mjs`. The rooms follow the footer's pause switch and reduced
motion. The reading area stays clear; card-edge cats are occasional visitors rather than permanent furniture.

The shared canvas clock stops on pause, reduced motion, background tabs and offscreen canvases. It paints at 24fps on
desktop and 12fps on phones. Roaming cats use small pre-rendered sprite sheets and compositor transforms, one visitor
at a time. The balloon appears once per browser tab session. Clicking it pops it and lands the cat; the homepage cats
react to being woken. Regenerate their sheets with the same still generator.

The floating header retracts on downward scroll and returns upward; keyboard focus and the mobile menu keep it
visible. Docs use native document View Transitions, with ordinary navigation on browsers without support. The footer
keeps its navigation and disclaimer visible, and groups the longer credits and legal text under a native disclosure.

## Licences

The site's code is under [PolyForm Shield 1.0.0](LICENSE), and the code that came from Horizon's site keeps Horizon's
MIT licence ([LICENSES/MIT-Horizon.txt](LICENSES/MIT-Horizon.txt)); see [LICENSING.md](LICENSING.md). Every asset is
listed in [LEGAL.md](LEGAL.md).
