# APIs at a glance

Sunrise is built to be built on. Mods, shaders, server panels, launcher scripts and tools get documented APIs. See the reference for each surface's version and stability.

## What you can build on

| Surface | For | Today | Stability |
| --- | --- | --- | --- |
| **Mods** | mod authors | One `.smod` per mod: data-driven blocks, items, recipes and structures, plus optional Rust code on the game's hooks (tick, HUD, keys, commands, blocks, mobs, damage, loot, menus, rendering and more) through the typed `Hooks` trait, compiled by the launcher against the prebuilt game | experimental |
| **Shaders** | shader authors | Sunrise's own shader pack format in WGSL | experimental |
| **Servers** | hosts, panels, bots | `sunrise-server`'s commands, `server.toml` and a local HTTP control API | stable |
| **Launcher** | scripts, pack makers | `sunrise-launcher` commands for versions, profiles, worlds and packs | preview |
| **Data formats** | tools that read Sunrise's files | benchmark reports, telemetry, settings, release checksums; worlds are vanilla's format | per format |

The full pages, one per surface, with their references: [the API portal](/docs/api). Mods: [add code to a mod](/docs/mod-code) and [blocks, items and data files](/docs/mod-data). Mods for players: [Mods](/docs/mods). Hosting: [Host a server](/docs/hosting).

## What the levels mean

- **Stable**: only additions within a major version. A change that would break you comes as a new major, served beside the old one for at least 180 days.
- **Preview**: documented and tested. It may change at a new line (0.1 to 0.2), after a deprecation of at least 30 days during which old and new both work.
- **Experimental**: opt-in only, and it may change in any release.

Every API has its own version (a mod declares `api = "0.2"`, each hook has its own `hook_version`, the server's control API is `/api/v1`), separate from the game's release number. The whole policy: [stability and versioning](https://github.com/sunrise-org/sunrise/blob/main/docs/api/stability.md).

## How they are designed

Each API starts from what its users need to do, and from how Sunrise is built: Rust, wgpu and a server thread that runs every world. Vanilla Minecraft 26.3 is the reference for game concepts such as ids, commands and data packs.

A mod's data can't run native code. The launcher builds native source only where you allowed it. Native code runs with your own rights.

## References that can't drift

The API portal links to the references for each surface, including the server's reference from its settings template and route table.
