# Add code to your mod

Give a mod behaviour with Rust: a hook that greets each player who joins. The code sits in the same folder as your blocks and items, and ships in the same `.smod` with one `sunrise-mod.toml`.

## What you will make

A mod that, when a player joins, says in chat:

```text
sunrise_hello says hello, Steve!
```

On the way you meet five ideas code mods use: **hooks, events, the host, handles and Parts.**

## Before you start

- You have done the [quickstart](/docs/make-a-mod): Rust and `cargo sunrise-mod` are installed ([Install the mod tool](/docs/modding/start/install-tool)). The tool compiles your code against the pinned prebuilt game and starts the game with it; it is all you install.
- To play the mod you need resources prepared from your own Minecraft: Java Edition 26.3. Step 6 shows how.
- You know a little Rust. If not, [the Rust book](https://doc.rust-lang.org/book/)'s first chapters are enough.

## Step 1: Make the project

In your terminal, in your projects folder:

```sh
cargo sunrise-mod new sunrise_hello --template native
cd sunrise_hello
```

`--template native` adds the Rust files. The folder looks like this:

```text
sunrise_hello/
├── sunrise-mod.toml   the manifest, with a [native] section
├── Cargo.toml         the Rust project
├── src/lib.rs         your code
├── assets/            empty, ready for models and textures
├── data/              empty, ready for blocks and items
└── .sunrise/sdk/      the pinned SDK, fetched by the tool, not packed
```

> [!TIP] Already have a mod with blocks?
> Copy its `assets/` and `data/` folders into this one, and its `id`, `name` and `version` into this manifest. Now one mod has both.

## Step 2: Read the manifest

**File:** `sunrise-mod.toml`

```toml
id = "sunrise_hello"
name = "sunrise hello"
version = "0.1.0"
description = ""
authors = []
api = "0.2"
side = "both"
capabilities = ["registries"]

[native]
game = "26.3"
sunrise = "<40-character game commit>"
mixins = "<40-character horizon-mixins commit>"
```

- The top is the same as for a mod with only data.
- `[native]` selects native code and pins its build.
- `sunrise` pins the game build; `mixins` pins the horizon-mixins tool. Your code is compiled against the prebuilt game of that build, never rebuilding the game for a mod.
- The tool pins the current Nightly by default. `--sunrise <build>` pins another build: `nightly`, `nightly-<YYYY-MM-DD>` or a commit. To make the mod for Stable 0.1.0, the build new profiles play, use the commit of the release: `--sunrise <commit>`, where `<commit>` is in the name of its Mod SDK release, `sdk-<commit>`. Keep the pins it writes.

The mod's id and version come from this file only, never from `Cargo.toml`.

## Step 3: Read Cargo.toml

**File:** `Cargo.toml`

```toml
[package]
name = "mod-sunrise_hello"
version = "0.1.0"
edition = "2024"

[dependencies]
sunrise-mod-api = { path = ".sunrise/sdk/api/crates/sunrise-mod-api" }
```

- It is an ordinary Rust project.
- Its starter dependency is the mod API from the pinned SDK in `.sunrise/sdk/`. Any `cargo sunrise-mod` command fetches it again after a fresh clone.
- You rarely edit it. To add a crate from crates.io, see [Use other crates](#use-other-crates) below.

## Step 4: Read the code

**File:** `src/lib.rs`

```rust
use mod_api::{self, Hooks, PlayerLoggedInEvent, ServerHost, Text};

#[derive(Default)]
struct Mod;

#[mod_api::sunrise_mod]
impl Hooks for Mod {
    /// A player joined the server (NeoForge's `PlayerLoggedInEvent`): greet them.
    fn player_logged_in(&self, host: &mut dyn ServerHost, event: &mut PlayerLoggedInEvent<'_>) {
        let line = format!("sunrise_hello says hello, {}!", event.name);
        if let Some(player) = host.player(event.player) {
            let _ = player.tell(host, Text::literal(line));
        }
    }
}
```

Line by line:

1. `struct Mod;` is your mod. It holds nothing yet.
2. `impl Hooks for Mod` lists the moments your mod reacts to. Each method is one **hook**.
3. `#[mod_api::sunrise_mod]` subscribes the mod to exactly the hooks in that block, and no others.
4. `player_logged_in` is the hook for "a player joined".
5. `event` is the **event**: what happened. `event.name` is the player's name, `event.player` their id.
6. `host` is the **host**: your way to reach the game. A server hook gets a `ServerHost`.
7. `host.player(event.player)` turns the id into a **handle**, an object for that player. It returns `None` when that real online player cannot be resolved.
8. `player.tell(host, …)` sends them a system chat line. It returns `Result<bool, TextFormError>`; `let _ =` ignores the result.

## Step 5: Check and build it

`check` compiles for wasm32 as well as for your computer, so add that target once:

```sh
rustup target add wasm32-unknown-unknown
cargo sunrise-mod check
```

`check` compiles your code against the pinned SDK's API and lists what the mod uses of its build. Run it after every edit: it is quick because it does not link against the game.

Then build it against the prebuilt game:

```sh
cargo sunrise-mod build
```

It packs the `.smod`, then compiles your code against the prebuilt game of the pinned build. The first build downloads that build's compiled parts and the Rust version it names; it never compiles the game. The book's [Your first native mod](/docs/modding/start/first-mod) shows what each step prints.

> [!WARNING] Native code is not sandboxed
> Native code can do anything you can on your computer. Build and run only code you trust.

## Step 6: Try it

The game needs resources prepared from your own Minecraft: Java Edition 26.3. The tool never downloads Mojang's files. Make them once, as [Prepared resources](/docs/modding/start/first-mod#prepared-resources) shows, then:

```sh
cargo sunrise-mod run --resources <folder> -- --world Hello --creative
```

1. `run` builds the mod and starts the game with it. The game's folder and logs stay in `target/sunrise-mod/run/`, so your own worlds are untouched. Arguments after `--` go to the game.
2. Open the world.
3. Read the chat: `sunrise_hello says hello, <your name>!`

**Change it:** edit the text in `format!(...)`, close the game and run the same command again. That loop, edit, build, play, is how you work on a code mod.

## Step 7: Pack it as one file

`build` has already packed it. Read the file the way the mod registry will:

```sh
cargo sunrise-mod check target/sunrise-mod/sunrise_hello.smod
```

- The `.smod` holds the manifest, `Cargo.toml`, `src/`, and `assets/`, `data/`, `Cargo.lock` and `icon.png` when they hold something.
- It holds source, not a native binary. Each player's launcher compiles that source against the same prebuilt game, after a trust notice.
- `check` reports a mod with code and prints its pins and other checks. Its header includes:

```text
sunrise_hello 0.1.0 (native-mod, format native-1/<sunrise commit>/<mixins commit>, for 26.3)
```

## The five ideas, in one place

- **Hooks:** the moments the game lets your code run. Each is a method of `Hooks`. Implement the ones you need.
- **Events:** the moment's data. Writable fields affect the outcome only where the hook's contract says so. `player_logged_in` is a notice, not a way to refuse a join.
- **Host:** how a hook reaches the game. Server hooks get a `ServerHost`, client hooks a `ClientHost`; hooks on both sides can get `HostSide`. Registration hooks use a registrar. The types keep side-only calls on their side.
- **Handles:** names for game objects, such as a player, an entity or a level. Their methods take the host.
- **Parts:** behaviour attached to a block, item or fluid type, beside the data that defines it. Next to them, **attachments** keep your own state on game objects; a serialization codec makes that state persist with the world.

The reference book explains [hooks and the Host](/docs/modding/concepts/hooks-and-the-host), [Parts](/docs/modding/concepts/parts) and [attachments](/docs/modding/concepts/attachments).

## Find the other hooks

In a checkout of [Sunrise's repository](https://github.com/sunrise-org/sunrise), this opens the API's documentation, with every hook, event and host method:

```sh
cargo doc -p sunrise-mod-api --open
```

Without a checkout, search the pinned build's hooks from your mod's folder:

```sh
cargo sunrise-mod hooks player logged
```

It lists the hooks that match every word you give, in a hook's id, its documentation or the name of its NeoForge counterpart.

The book's [mod API reference](/docs/modding/reference/api) says more. For a complete starter, read [Your first native mod](/docs/modding/start/first-mod).

## Use other crates

A mod may depend on crates from crates.io. Each registry package needs an exact version and checksum in a `Cargo.lock` beside `Cargo.toml`; the book below covers the other build restrictions.

1. Add the crate to `[dependencies]` in `Cargo.toml`.
2. Build: the first `cargo sunrise-mod build` pins the crate in `Cargo.lock`.
3. Keep `Cargo.lock` in the folder: it ships in the `.smod`.

- After you change `Cargo.toml` again, `cargo sunrise-mod build --update-lock` resolves the pins again.
- Other Git dependencies and paths outside the mod are refused; local crates inside the mod are allowed.
- The book's [The mod's crate](/docs/modding/how-to/native-mods/the-mods-crate) has the rules.

## Build it for the sandbox instead

```sh
cargo sunrise-mod build --wasm
```

builds the same crate to `mod.wasm`, records `[wasm]` in the manifest and packs it with its source. A package carries native or wasm code, not both; the wasm package has no `[native]` table. The game checks API layouts and the wasm toolchain before running it in its sandbox. Supported hooks and Parts use the same typed API; APIs marked `Not on wasm` are unavailable. See [Building a mod to mod.wasm](/docs/modding/how-to/wasm-mods).

## Keep it building

Your native binary targets one exact game build. API-only source can fit another build when the surface items it uses are unchanged. To move its SDK pin:

```sh
cargo sunrise-mod update
```

- It repins the mod to the current Nightly build. `cargo sunrise-mod update --sunrise <commit>` repins it to a stable release instead.
- It reports changes to API items your mod uses before repinning, or names a mod made for exactly one build.
- Then build again and fix what the compiler names.

[Fitting another build](/docs/modding/reference/sdk/fit) explains compatibility and the pins.

## Where to go next

- Test it properly: [Test a mod](/docs/test-a-mod).
- Every manifest field: [The manifest](/docs/mod-manifest).
- Commands, config files, sounds and more: the [Native mods](/docs/modding/how-to/native-mods) chapters of the book.
- Listen at published points with API-typed `[[inject]]`: [Injections](/docs/modding/concepts/injections), on native and wasm. Game-code changes are native-only, through `[[native.mixin]]`, `[[native.bridge]]`, `[[native.module]]` and `[[native.loop]]`: [The native route](/docs/modding/concepts/native-route).
