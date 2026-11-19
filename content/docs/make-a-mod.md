# Make a mod: quickstart

Install the mod tool, make your first mod folder and pack it into one `.smod` file.

## What you will have at the end

- A folder on your computer with your mod's files in it.
- One file, `my_first_mod.smod`, that holds the whole mod.

That is the whole idea of Sunrise modding: **one folder while you work, one `.smod` file when you share it.** The same is true when your mod has Rust code in it. [How a mod works](/docs/how-mods-work) explains why.

## Step 1: Open a terminal

Every command on these pages is typed in a terminal, then run with Enter.

- **Windows:** open the Start menu, type `PowerShell` and open it.
- **macOS:** open **Terminal**, in Applications, then Utilities.
- **Linux:** open your usual terminal.

> [!TIP] One terminal is enough
> The commands are the same on all three systems unless a step says otherwise. Keep the same window open as you go.

## Step 2: Install Rust

The mod tool runs through `cargo`, Rust's build tool, and builds code mods with Rust. You need Rust 1.95 or newer.

1. Go to [rustup.rs](https://rustup.rs).
2. **Windows:** download and run `rustup-init.exe`. If it offers to install the Visual Studio C++ build tools, accept: Rust needs them on Windows.
3. **macOS and Linux:** paste this line in the terminal:

   ```sh
   curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
   ```

4. **Close the terminal and open a new one,** so it finds the new commands.
5. Check it worked:

   ```sh
   cargo --version
   ```

   It prints a version, such as `cargo 1.x.y`. If it says the command is not found, open a new terminal again.

## Step 3: Install the mod tool

`cargo sunrise-mod` makes, checks, builds and runs mods. It is all you install: you don't need Sunrise's launcher to make or test a mod. Sunrise publishes it ready-built for Linux (x86_64), macOS (Apple silicon) and Windows (x64), signed with Sunrise's release key.

1. Open [Install the mod tool](/docs/modding/start/install-tool) and paste the block for your computer into this terminal. It takes the tool from the release the current Nightly names, checks Sunrise's signature and the tool's checksum, and only then puts `cargo-sunrise-mod` on your `PATH`.
2. Check it worked:

   ```sh
   cargo sunrise-mod --help
   ```

   It prints the tool's usage, a long line that starts with `usage: cargo sunrise-mod new <path>`. An older tool prints the same line after `error:`; that also means it is installed. `error: no such command: sunrise-mod` means the tool's folder is not on your `PATH` yet: open a new terminal and try again.

- To update the tool later, run the same block again.
- No ready-built tool for your computer? Build it from source: `cargo install --locked --git https://github.com/sunrise-org/sunrise cargo-sunrise-mod`.
- [Install the mod tool](/docs/modding/start/install-tool) also says when to take the newest tool from main instead of the Nightly's.

## Step 4: Make your mod folder

1. Go to the folder where you keep your projects. For example, your Documents folder:

   ```sh
   cd ~/Documents
   ```

   This works in PowerShell, Terminal and Linux shells alike.

2. Make the mod:

   ```sh
   cargo sunrise-mod new my_first_mod --name "My First Mod"
   ```

3. The tool answers:

   ```text
   Created my_first_mod (mod id my_first_mod). Next: cd my_first_mod && cargo sunrise-mod build, then copy target/sunrise-mod/my_first_mod.smod into your game folder's sunrise-mods/ (docs/modding/src/start/first-content-mod.md)
   ```

You now have a folder `my_first_mod` with a manifest and one example block, Glowing Amethyst.

> [!NOTE] The folder name becomes the mod's id
> ASCII letters and digits are kept, with letters lowercased, and every other character becomes `_`. So `new My-Mod` makes the id `my_mod`. The id is the mod's namespace: its block is `my_first_mod:glowing_amethyst`.

## Step 5: Pack it into one file

1. Go into the folder:

   ```sh
   cd my_first_mod
   ```

2. Pack it:

   ```sh
   cargo sunrise-mod build
   ```

3. The tool answers with the path of your new file (on Windows, path separators may appear as `\`):

   ```text
   Built ./target/sunrise-mod/my_first_mod.smod
   ```

That `.smod` is your whole mod. You can now [test it](/docs/test-a-mod), or send it to a friend.

## Step 6: Pick what to build next

- **[Build your first block](/docs/build-your-first-block).** Walks through every file the tool just made, then adds your own.
- **[Add code to your mod](/docs/mod-code).** One Rust file that greets players when they join.
- **[How a mod works](/docs/how-mods-work).** Registries, ids and where each file goes, explained in plain words.
- **[Using an AI agent](/docs/modding/for-agents).** The same steps on one page, written for a coding agent to follow.

## The tool's commands

Run them inside your mod's folder.

- `cargo sunrise-mod new <folder>` makes a mod from the example template. Add `--name "Name"` to set its display name.
- `cargo sunrise-mod new <folder> --template native` makes a mod with Rust code (the manifest, `Cargo.toml` and `src/lib.rs`), pins it to the current Nightly's build and fetches that build's SDK into `.sunrise/sdk/`. `--template wasm` makes one for the game's sandbox.
- `cargo sunrise-mod check`, in a mod with Rust code, compiles it against the pinned SDK for your computer and for wasm32, and lists what it uses of the API. It is the quick loop after each edit.
- `cargo sunrise-mod build` checks your files and packs them into `target/sunrise-mod/<id>.smod`. For a native mod it then compiles your code against the prebuilt game of the pinned build. The first build downloads that build's compiled parts once, for every project.
- `cargo sunrise-mod build --wasm` first builds your Rust to `mod.wasm`, for the game's sandbox.
- `cargo sunrise-mod run` builds the mod and starts the game with it turned on. For a native mod, name your [prepared resources](/docs/modding/start/first-mod#prepared-resources) with `--resources <folder>`. For a content mod, name the game with `--game <path to sunrise-client>`. Arguments after `--` go to the game.
- `cargo sunrise-mod check <file>` reads a `.smod` the way the mod registry does. Add `--json` for JSON.
- `cargo sunrise-mod hooks <words>` searches the pinned build's hooks, offline.
- `cargo sunrise-mod update` repins a native mod to the current Nightly build. Use `--sunrise <build>` to select a build.
- `cargo sunrise-mod --version` prints the commit the tool was built from.

> [!NOTE] Which build these guides follow
> These guides were last compared with the modding book and the mod tool's source at [sunrise-org/sunrise `57b3c8c`](https://github.com/sunrise-org/sunrise/tree/57b3c8c185e650c366850ee5d9c2f01e97076302). The book's pages on this site, under [Modding Sunrise](/docs/modding), are copied from that same commit. The commands were compared with that source, not run.
