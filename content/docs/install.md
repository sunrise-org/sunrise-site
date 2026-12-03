# Install and first launch

Download the launcher, let it install Sunrise, then prepare the game from your own copy of Minecraft. It takes a few minutes, and you do the preparation once.

## What you need

- **A Microsoft account that owns Minecraft: Java Edition.** Like other launchers, Sunrise's launcher plays only while such an account is signed in.
- **Minecraft: Java Edition 26.3 game files.** The launcher can use an existing install or download the files from Mojang for your signed-in account.
- **Java 25, a JDK**, for the one-time preparation only (the game itself needs no Java). Nothing to install: the launcher uses the Java the Minecraft launcher downloaded for 26.3, or downloads that same Java from Mojang. A JDK you installed yourself (for example [Eclipse Temurin 25](https://adoptium.net/temurin/releases/?version=25)) works too.
- **A computer on the [supported list](/docs/features#supported-systems).** On Linux and Windows that means a graphics card with Vulkan or OpenGL (or DirectX 12 on Windows).

## Download the launcher

Get the newest launcher from the [Download button on the home page](/), which picks the right file for your system, or from [the launcher releases on GitHub](https://github.com/sunrise-org/sunrise-launcher/releases).

### Linux

1. Download `sunrise-launcher-linux-x86_64.AppImage` from [the download page](/download).
2. Make it executable (`chmod +x sunrise-launcher-linux-x86_64.AppImage`) and run it.

`sunrise-launcher-linux-x86_64.tar.gz` holds the same launcher: extract it and run `sunrise-launcher`.

### macOS

Launcher releases have an Apple Silicon build, `sunrise-launcher-macos-arm64.dmg` (M1 or newer), on the [download page](/download). There is no build for Intel Macs.

1. Open the disk image and drag the launcher onto **Applications**, then open it from there.
2. It isn't notarized by Apple, so macOS says it can't check it: open it once, then go to **System Settings, Privacy & Security** and choose **Open Anyway**.

### Windows

1. Download `sunrise-launcher-setup.exe` from [the download page](/download) and run it. It is not code-signed yet, so Windows SmartScreen may stop it: choose **More info**, then **Run anyway**.
2. It installs the launcher for your account, with no administrator needed, and adds a Start menu shortcut.

The launcher updates itself from there. **Apps & features** removes it.

> [!TIP] Rather not install it?
> `sunrise-launcher-windows-x64.zip` holds the same launcher. Extract it first (right-click, **Extract All**), then run `sunrise-launcher.exe` from the extracted folder. Run from inside the ZIP, Windows uses a temporary copy it throws away.

The release also carries `SHA256SUMS` and a signature, `SHA256SUMS.sig`, if you want to check your initial download. The launcher verifies signed checksums when it updates itself.

## First launch

1. On **Home**, choose **Sign in with Microsoft** if you aren't signed in.
2. Choose **Install and play** (or **Play** if Sunrise is already installed). The launcher installs the profile's build if needed, prepares the files, then starts the game.
3. If you want to point Sunrise at an existing Minecraft installation, use **Choose…** next to **Minecraft folder** in the launcher's **Settings**.

The game opens on vanilla's title screen. Your worlds, options and logs live in your profile's game folder, outside the version's folder, so updating or removing a version never touches them. The default profile's game folder is:

- Linux: `~/.local/share/sunrise/game` (or under `$XDG_DATA_HOME` if set)
- macOS: `~/Library/Application Support/sunrise/game`
- Windows: `%APPDATA%\sunrise\game`

`SUNRISE_HOME` overrides the default. To move the launcher's data, use **Settings > Storage > Data folder > Move…**.

> [!NOTE] Sign in to play
> Without a signed-in account, the launcher shows **Sign in to play**. Choose **Open link**, enter the code it shows on Microsoft's page in your browser, and the launcher goes on by itself. Until an account that owns Java Edition is signed in, **Play** asks you to sign in instead of starting the game. Once one is, you can also play under an offline name.

## Updating

- **Sunrise.** Each profile follows a channel, Stable or Nightly (see [below](#stable-and-nightly)). The launcher looks for a newer build on that channel when it starts and every 30 minutes while it is open. When it finds one, **Update game** appears on Home. **Play** keeps starting the build you have until you choose it. Your worlds stay where they are.
- **The launcher.** It updates itself from its own releases. When a newer version is available, choose **Update to …** next to the launcher version in **Settings**. When the download is ready, choose **Update** to install it and restart the launcher.

### Stuck on an old launcher? Download it again once

A launcher can only update itself where it is allowed to write. A copy opened from the disk image, a Mac app that was never moved out of Downloads, or a ZIP opened on Windows without extracting it may find the update but be unable to install it. When an update fails, **Settings** shows the reason next to the launcher version and can offer **Download again**.

Settings shows which launcher you have. If it is older than the newest [launcher release](https://github.com/sunrise-org/sunrise-launcher/releases), download the launcher again from the home page and install it as described above: on macOS, drag it onto Applications and open it from there; on Windows, extract the ZIP first. Your profiles, worlds and settings stay where they are, because they are not inside the launcher.

## Stable and Nightly

Sunrise comes in two channels:

- **Stable** is the numbered releases, starting with [26.3-0.1.0](https://github.com/sunrise-org/sunrise/releases/tag/26.3-0.1.0). Use it to play. A new profile follows Stable. If no Stable build is available, it falls back to Nightly.
- **Nightly** is the latest Sunrise. It has the newest changes first. Before a Nightly goes out, the game has to start and draw a world on our test machine, and nothing goes out while a serious problem is open.

Profiles made with an older launcher stay on Nightly. To move one to Stable, open the build picker on Home and choose **Latest Stable**. **Latest Nightly** moves it back. You can also pick one exact build there, and the profile keeps playing that build until you change it.

The game shows which build you play. Give that when you report a bug.

## The Versions page

It lists the builds you have installed, then the current Nightly and the stable releases you can install. You can install a version, remove it, or choose which one **Play** starts. Each release's notes are on [GitHub](https://github.com/sunrise-org/sunrise/releases).

## Something went wrong

See [Logs, crashes and bug reports](/docs/troubleshooting).
