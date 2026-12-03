# Mods and data packs

Sunrise has its own mods, made for Sunrise. Java mods don't run, but data packs work in part. This page says what you can use today and how.

## Sunrise mods

A Sunrise mod is **one `.smod` file**, with one `sunrise-mod.toml`. What it can do depends on what is inside:

- **Data and assets only:** new blocks, items, recipes, loot tables, tags, models, textures and structures, under `data/` and `assets/`. Nothing compiles: the game reads the files.
- **Native Rust code as well:** a HUD, keys, commands, settings, new behaviour. The launcher can compile the mod's Rust source against the pinned prebuilt game on your computer; it does not rebuild the game.

The [mod registry](/mods) lists signed, reviewed releases, and the launcher shows them on the **Discover** tab of its **Mods** page.

### Install a mod

1. Install it from **Mods > Discover** in the launcher. Or copy its `.smod` into your profile's game folder ([where that is](/docs/install#first-launch)): content mods go in `sunrise-mods/`, native source mods in `sunrise-native-mods/`.
2. Check whether it is on in the launcher's **Mods > Installed**. A mod copied in by hand turns on with `mod.<id>:true` in `sunrise-mods.txt`, beside `options.txt`.
3. Restart for registry entries or world-generation changes; build native mods as below. Content with only assets and reloadable data can reload without a restart when installed through the game's **Browse Mods**. On someone else's server, content waits for the server.

**Options > Mods** lists installed mods and their details, not on/off switches. A mod that failed to load says why, in red, on its row. **Browse Mods** in that screen installs content mods only.

### What the launcher checks

Every registry release is signed by the GitHub repository and the shared release workflow that built it, and a reviewer reads its code for malware before it is listed. Before the launcher installs, updates or switches a registry mod, it checks the file's hash and signature against the repository the registry lists.

The first install remembers that repository as the mod's publisher on your computer. If a later release comes from a different publisher, the launcher stops and asks: **Keep current version** is the default, and the release installs only if you choose **Accept new publisher**.

Some mods have more than one port. Discover groups them, each labelled by its repository, and a profile holds one of them; an installed mod's page offers **Switch to** another port and shows what will change before it goes ahead.

More detail, and how to check a release yourself: [Installing mods](/docs/modding/players/installing-mods).

### A mod with code: what to expect

Native code is not sandboxed: it can do anything you can on your computer. The launcher builds it for the selected profile, only with your permission.

1. Pick a profile in the launcher and install the native mod from **Mods**. The launcher asks before allowing native code.
2. Choose **Play**, or build enabled native source mods from **Mods > Installed**. Permission can be revoked in **Settings > Mods**.
3. The build downloads the pinned Rust toolchain if needed and compiles the selected mods against the prebuilt game.
4. Play that profile. Builds and enabled-mod selections belong to each profile.
5. In the game, **Options > Mods** lists each mod and offers **Config** when it registers settings. Turn mods off in the launcher; rebuild native mods to leave them out.

> [!WARNING] Install native code only from people you trust
> A native mod runs with your rights. A registry release was reviewed for malware before it was listed, but review is not a sandbox.

Developers can also build a mod straight from a GitHub repository with **Add from source** on the **Mods** page. Such a mod is not reviewed: the launcher warns before building it and never updates it on its own. See [Add a mod from source](/docs/modding/how-to/native-mods/add-from-source).

### Make your own

The [modding book](/docs/modding) walks you through making a content or native mod and packaging it as a `.smod`. [Publish a mod](/docs/publish-a-mod) shows how to register its repository and release it to the registry.

### Why Java mods don't run

Java mod jars call and patch Minecraft's Java classes, and Sunrise has none.

## Finding resource packs and modpacks

The launcher's **Mods** page searches [Modrinth](https://modrinth.com) for resource packs, data packs and Iris-format shader packs, and Sunrise's registry for Sunrise's own formats: mods (`.smod`), modpacks (`.spack`) and shader packs (`.sshader`).

- **Install** downloads the file, checks it against the source's checksum, and refuses anything that doesn't match.
- **Update** and **Remove** are there too.

After installing:

- A **resource pack** can be turned on in the game's Resource Packs screen.
- A **data pack** installs into the world you choose.
- A [Sunrise modpack](/docs/modpacks) gets its own profile.

The same things work from a terminal: `sunrise-launcher mods search`, `install`, `update` and `remove`.

## Data packs

A world's data packs go in its `datapacks` folder, as folders or `.zip` files with a `pack.mcmeta`, as in vanilla.

**Works today, in single player and open-to-LAN worlds:**

- **Functions** (`.mcfunction`, with macros and line continuation) and **function tags**, such as `minecraft:load` and `minecraft:tick`.
- **Predicates** and **item modifiers**.
- The `/function`, `/datapack` and `/reload` commands, and the choice of which packs are on, kept with the world.

Support for custom recipes, loot tables, advancements and world generation varies by pack and build. Use packs for Minecraft 26.3 and check that the changes you expect are applied.

Vanilla's own data is always on, and it matches vanilla: commands run as vanilla's do, and recipes, loot and world generation are checked against the real game.
