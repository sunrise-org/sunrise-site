# How Sunrise is built

Who writes Sunrise, how each change is checked, and why it is safe to run. You can check every claim on this page in the repository.

## Who writes the code

- **Horizon**, the project Sunrise is forked from, was founded by Ludovic Marie.
- **Sunrise** is made by its team: Umut, Xmilon, Ari and Isloka, with outside contributors.
- **Much of the code is written with AI agents.** Some contributors write their code by hand.

Agents always say what they are:

- A pull request opened by an agent starts with "🤖 Opened by <login>'s AI agent". Issues say "Filed by" and reviews "Review by".
- Its comments start with "🤖 Agent:".

## How a change is checked

Not every line is read by a person. Instead, changes are checked against the real game, automatically.

### Harnesses

- A **harness** is a test that gives the same inputs to Sunrise and to the real Minecraft 26.3, then compares the results.
- There are {{HARNESSES}} of them, from world generation to mobs, redstone and commands.
- The [status table](/#parity) shows what they cover. Passing them all does not prove that nothing else differs.

### Checks on pull requests and main

Every pull request push gets formatting and static checks. Main and rollups also run the lint and unit-test gate. Heavier tests, including tests that boot the game and vanilla parity harnesses, run daily on main.

### Releases

A release is published only when:

1. its smoke test passes: the game starts and draws a world, and
2. no issue is labelled `release-blocker`.

## Why it is safe to run

- **Public source.** All of the code is public on [GitHub](https://github.com/sunrise-org/sunrise), under [PolyForm Shield 1.0.0](https://github.com/sunrise-org/sunrise/blob/main/LICENSE).
- **Built from the public code.** Game and launcher releases are built by GitHub Actions from the public source. See the [game build logs](https://github.com/sunrise-org/sunrise/actions/workflows/nightly-build.yml) and [launcher build logs](https://github.com/sunrise-org/sunrise-launcher/actions/workflows/release.yml).
- **Signed checksums.** Signed releases have `SHA256SUMS`, a fingerprint of each download, and `SHA256SUMS.sig`, a signature of that list made with Sunrise's release key. The launcher and `sunrise-server update` check both before they install anything.
- **Mods are off until you choose them.** A mod with code can do anything you can on your computer, so the launcher builds it only on an install where you allowed native code, after a trust notice, and only for the instance it is installed in. See [Mods](/docs/mods).
- **Nothing collected unless you say yes.** Each kind of data has its own switch, all off by default. The one exception is an anonymous "I'm playing" ping for the player count. See [Privacy](/privacy).

> [!WARNING] Not signed by Apple or Microsoft yet
> The macOS app is not notarized and the Windows programs are not code-signed, so both systems may warn you the first time. [Install](/docs/install#download-the-launcher) shows what to click.

## What it does not contain

- **No bundled Minecraft files.** The launcher prepares files from an existing Minecraft install or downloads the originals from Mojang for a signed-in account that owns the game. The pull request checks run `tools/check_public_tree.py` to keep Minecraft files out of the repository.
- **Only original code or code whose licence allows it.** See the [contribution rules](https://github.com/sunrise-org/sunrise/blob/main/CONTRIBUTING.md#only-original-code-or-code-whose-license-allows-it). Its shader pack support was [removed and rewritten](https://github.com/sunrise-org/sunrise/pull/1561) from a written description of the format, not Iris's source.

## Check it yourself

1. **Read the code.** [The source](https://github.com/sunrise-org/sunrise), [the automated checks](https://github.com/sunrise-org/sunrise/actions/workflows/dyna-ci.yml) and [the game builds](https://github.com/sunrise-org/sunrise/actions/workflows/nightly-build.yml).
2. **Compare the fingerprints.** Put a release's files and its `SHA256SUMS` in one folder, open a terminal there and run the line for your system. Each file should say `OK`.

   ```sh
   # Linux
   sha256sum -c SHA256SUMS --ignore-missing
   # macOS
   shasum -a 256 -c SHA256SUMS --ignore-missing
   ```

   On Windows, run `Get-FileHash <file>` in PowerShell and compare the result with the line in `SHA256SUMS`.

3. **Check the signature.** Download a whole release into a folder. Then, in a clone of the repository, run:

   ```sh
   cargo run -p sunrise-release-sign -- verify --tag <tag> <folder>
   ```

   The game's public keys are in `crates/sunrise-release-sign/release-keys.txt`. For a Nightly, use `--signature SHA256SUMS.v2.sig` and its full `nightly-<date>-<commit>` tag.

4. **Build it yourself.** The README explains how to [build from source](https://github.com/sunrise-org/sunrise#build-from-source).
