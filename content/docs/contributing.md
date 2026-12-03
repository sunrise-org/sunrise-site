# Contribute

Sunrise's source is public under [PolyForm Shield 1.0.0](https://github.com/sunrise-org/sunrise/blob/main/LICENSE), and it takes pull requests. The one rule that shapes everything: **it plays exactly like vanilla.** Wherever vanilla has a feature, vanilla is the specification.

Questions, ideas, bugs and feature requests go in [GitHub issues](https://github.com/sunrise-org/sunrise/issues). If you want to take something on, say so in its issue so nobody else starts the same work.

## The repository

[github.com/sunrise-org/sunrise](https://github.com/sunrise-org/sunrise) holds the game, plus the tools, tests and docs that build, check and release it. The [launcher](https://github.com/sunrise-org/sunrise-launcher) is a GPUI app in its own repository. [This website](https://github.com/sunrise-org/sunrise-site) is built in a separate repository; its API pages come from the game's `docs/api/`.

- `crates/` is the game, as Rust crates: the client, the server, the world and protocol code, the mod system, the design tokens and more.
- `tools/` holds the parity harness drivers, the parity runner, the release tools and the self-check.
- `tests/` holds the Python tests and `benchmarks/` the published results.
- `docs/` holds the developer documentation, [indexed here](https://github.com/sunrise-org/sunrise/blob/main/docs/README.md): the native client, the design system, world generation, the parity workflow, the release flow and more.

## Build it

You need Rust 1.90 or newer, Python 3.11 or newer, JDK 25 and, on Linux, the ALSA and udev headers (`libasound2-dev libudev-dev`). The [build instructions](https://github.com/sunrise-org/sunrise#build-from-source) explain which Minecraft files you need before running `sunrise-prepare`.

```sh
git clone https://github.com/sunrise-org/sunrise.git
cd sunrise
cargo run --release -p sunrise-prepare -- --prepare --server-jar ~/Downloads/server.jar
cargo run --release -p sunrise-game --bin sunrise-client
```

Prepared files land in the git-ignored `.local/`. Never commit or share them.

## Parity harnesses

A **harness** is a `tools/test_*_parity.py` script. It drives the same inputs through Sunrise and through the vanilla client and server bytecode from your own copy of the game, and checks that the outputs are identical. There are {{HARNESSES}} in the audit.

- **Read the vanilla code before writing Sunrise's.** `tools/rea_vanilla.py` queries the pinned game bytecode, for example `python3 tools/rea_vanilla.py method net.minecraft.world.level.block.DispenserBlock dispenseFrom`. Say in your pull request which vanilla classes and methods you followed.
- **Gameplay changes come with a harness**, new or extended, so the next change cannot silently break them. Copy a nearby one.
- `python3 tools/parity.py` runs the harnesses a change can affect. [The parity workflow](https://github.com/sunrise-org/sunrise/blob/main/docs/parity-workflow.md) explains the rest.
- Sunrise's own features (the launcher, the new menus) follow [the design system](https://github.com/sunrise-org/sunrise/blob/main/docs/design-system.md) and stay off by default wherever they would change the vanilla look.
- Everything players run is Rust. Python and Java are fine for dev tools and harness drivers, never for player-facing code.

## How pull requests are checked

1. **Self-check first.** Run `python3 tools/pr_ready.py` and paste the block it prints into your pull request. It runs the checks relevant to your changes and tells you which parity harnesses they affect.
2. **Push checks:** `format` and `verify-static` run on pull request pushes. Main and rollups also run the lint and unit-test gate. Tests that boot the game and the vanilla parity harnesses run in the daily check on main.
3. **One concern per pull request.** Split by topic, not line count. Use the template: explain the change, cite the vanilla reference and include screenshots when the change is visible.

A Nightly is published by the daily run when its checks pass. Stable releases are cut from a Nightly. See [the release flow](https://github.com/sunrise-org/sunrise/blob/main/docs/release-flow.md).

## What never goes in

Never commit game files, decompiled source or prepared resources. `tools/check_public_tree.py` checks the tree; `git config core.hooksPath .githooks` enables the repository hooks.

[CONTRIBUTING.md](https://github.com/sunrise-org/sunrise/blob/main/CONTRIBUTING.md) is the short version of this page, and the [contributors](https://github.com/sunrise-org/sunrise/graphs/contributors) are listed on GitHub.
