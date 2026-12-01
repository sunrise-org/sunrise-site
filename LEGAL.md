# The website's assets and their licences

Every file the site serves, where it comes from and the terms it is used under. The build
copies this file to `/LEGAL.md` on the site.

Sunrise is not an official Minecraft product. It is not approved by or associated with
Mojang or Microsoft. Minecraft is a trademark of Mojang Synergies AB.

Sunrise is a community fork of Horizon, and this site comes from Horizon's. The site's code is under the PolyForm Shield License 1.0.0 ([LICENSE](LICENSE)); what came from Horizon's site keeps Horizon's MIT licence ([LICENSES/MIT-Horizon.txt](LICENSES/MIT-Horizon.txt)). Where this file says "Horizon", the asset or text is Horizon's own work, used under its MIT licence.

## Code

| File | Source | Licence |
| --- | --- | --- |
| `src/*.html`, `src/*.css`, `src/*.js`, `build.mjs`, `serve.mjs`, `scripts/*`, `Caddyfile`, `Dockerfile` | Written for Horizon's site | MIT, Horizon's ([LICENSES/MIT-Horizon.txt](LICENSES/MIT-Horizon.txt)) |

The site loads no third-party code at runtime: no frameworks, CDNs, analytics, trackers or
cookies. The only requests to other hosts are the browser's calls to `api.github.com`
(releases and patch notes) and `raw.githubusercontent.com` (`launcher/links.json`), both on the game's repository, `sunrise-org/horizon`.

## Fonts

| File | Source | Licence |
| --- | --- | --- |
| Geist and Geist Mono (body text and code, `app/layout.tsx`) | Geist by The Geist Project Authors (github.com/vercel/geist-font), through `next/font/google` | SIL Open Font License 1.1 |
| Fraunces (previous display face) | Fraunces by The Fraunces Project Authors (github.com/undercasetype/Fraunces), through `@fontsource-variable/fraunces` | SIL Open Font License 1.1 |
| Inter (headings and body text, `site/src/layouts/Document.astro`) | Inter by The Inter Project Authors (github.com/rsms/inter), through `@fontsource-variable/inter` | SIL Open Font License 1.1 |
| `assets/fonts/BricolageGrotesque-Medium.ttf`, `BricolageGrotesque-SemiBold.ttf` (share cards, `components/og-card.tsx`) | Bricolage Grotesque 1.001, as published on Google Fonts | SIL Open Font License 1.1, shipped as `assets/fonts/OFL-BricolageGrotesque.txt` |

The fonts are self-hosted: `next/font` downloads them when the site is built and serves them from playsunrise.net, so
browsers fetch nothing from a font service.

Team profile pictures in `site/dist/avatars/*.webp` are resized copies of the team's public GitHub profiles.
They link to those profiles; rights remain with their owners.

## Icons and the social preview

| File | Source | Licence |
| --- | --- | --- |
| `app/icon.svg`, `app/favicon.ico`, `app/apple-icon.png`, `cdn.playsunrise.net/site/icon-192.png`, `cdn.playsunrise.net/site/icon-512.png`, `cdn.playsunrise.net/site/perf/sunrise-64.png` | Sunrise's mark (sun and three sparks over an indigo ground bar), drawn on a 16×16 pixel grid by the Sunrise project | The Sunrise project's original work |
| `public/og.png` | Rendered by `scripts/shots.mjs` from `public/og.html`: the mark, a headline and the faint wordmark, in Geist | MIT for the layout; the fonts as listed here |
| `site/art/*.ts`, `site/public/art/*.png` | Sunrise's morning window, cats, crab, reading room, desk, workbench and room furnishings, drawn in code by the Sunrise project; the PNGs are rendered from it by `site/scripts/window-stills.mjs` | The Sunrise project's original work |
| `site/art/dawn-landscape.ts`, `site/public/art/dawn-*.webp` | Original Sunrise landscape with a rising sun, layered ridges, trees, meadow and the Siamese/tabby pair; rendered from code by `site/scripts/dawn-stills.mjs` | The Sunrise project's original work |

No Minecraft logo or wordmark appears anywhere on the site, in images or as text styling.
GitHub and Discord appear only as plain text links, without their logos.

## The pixel art

| Files in `cdn.playsunrise.net/site/media/` | Source | Licence |
| --- | --- | --- |
| `stone-light.png`, `stone-dark.png` | The page's stone texture, drawn in code by `scripts/art.mjs` from the page colours of `crates/horizon-theme` | MIT, Horizon's original work |
| `scene-light.png`, `scene-dark.png` | The hero's landscape (a dawn and a sunset with Horizon's sliced sun), drawn in code by `scripts/art.mjs`, the same drawing as the launcher's Home banner (`launcher/src/art.rs`) | MIT, Horizon's original work |

No Minecraft texture is used: the stone is not Minecraft's stone, only shades of the page colour.
The launcher's old background (`launcher/assets/background.jpg`, from backgrounds.supply, licence
never confirmed) is gone from the repository, so the launcher's screenshots no longer show it.

## Screenshots

All captured in Horizon's Rust client, with vanilla resources prepared from the maintainer's
own copy of Minecraft: Java Edition 26.3, at the default graphics settings and with no mods or shaders
(the game last captured on 2026-10-17, the menus on 2026-10-22). Converted to WebP at 1600 and 800 pixels wide
by `scripts/assets.mjs`.

| Files in `cdn.playsunrise.net/site/media/` | Source | What it shows |
| --- | --- | --- |
| `launcher*.webp` | `docs/media/launcher-play.png` | The Horizon launcher's Play page (no background image) |
| `settings*.webp` | `docs/media/settings-simple.png` | Video Settings, with Horizon's graphics buttons at the top |
| `sunset*.webp`, `village*.webp`, `survival*.webp`, `nether*.webp`, `night*.webp`, `underwater*.webp` | `docs/media/<name>.jpg` | In-game views of one fixed-seed world; none shows a Mojang logo or splash text |

Horizon's interface in these images is Horizon's original work (MIT). The block, mob and
item textures and the HUD sprites drawn in them belong to Mojang and Microsoft; they are
shown as screenshots of the game, as the
[Minecraft Usage Guidelines](https://www.minecraft.net/en-us/usage-guidelines) allow for
fan websites about the game, with the disclaimer they require. The site offers no game
files: players need their own legally obtained copy of Minecraft: Java Edition.

### The launcher's Servers page

| Files in `cdn.playsunrise.net/site/media/docs/` | Source | What it shows |
| --- | --- | --- |
| `servers-create.webp`, `servers-dashboard.webp`, `servers-invite.webp`, `servers-backups.webp` | Screenshots of the Horizon launcher's Servers page (a debug build on Linux, with made-up addresses, names and `@example.com` emails), converted to WebP | The Create a server dialog, a running server, a Tailscale invitation, the Backups tab |

They show only Horizon's own interface (MIT) and a default player head.

## Text

The parity table is generated from Horizon's README, and the patch notes
come from Horizon's GitHub releases: Horizon's own text, MIT. The documentation
(`docs/*.md` in this folder, served under `/docs`) is Horizon's own text, MIT.

## Performance viewer

The code under `app/perf/`, `app/api/perf/` and `lib/perf/`, the WASM reader and the Horizon icon under `public/perf/` are Horizon's original MIT code and artwork, moved from [sunrise-org/horizon](https://github.com/sunrise-org/horizon). The exact reader source revision is recorded in `vendor/perf/manifest.json`; any uncommitted reader changes are in `vendor/perf/source.patch`. The Geist and Geist Mono fonts in `public/perf/fonts/` retain their SIL Open Font License in `OFL-Geist.txt` beside the files.
