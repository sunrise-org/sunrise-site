# Older mod systems

Sunrise has one mod system: one `.smod` per mod, described on [How a mod works](/docs/how-mods-work). Mods made for an older system don't load in Sunrise: they have to be rebuilt from their source.

## If you have an old mod

1. Make a new project with the same mod id: `cargo sunrise-mod new <id> --template native`.
2. Copy the old mod's `assets/` and `data/` folders into it, and check them against [Blocks, items and data files](/docs/mod-data).
3. Write the code again against `mod_api::Hooks` and the typed API, in `src/lib.rs`: [Add code to your mod](/docs/mod-code).
