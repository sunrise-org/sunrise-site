# Install and first launch

Download the launcher, let it install Sunrise, then prepare the game from your own copy of Minecraft. It takes a few minutes, and you do the preparation once.

## What you need

- **A Microsoft account that owns Minecraft: Java Edition.** Like other launchers, Sunrise's launcher plays only while such an account is signed in.
- **Minecraft: Java Edition 26.3, played once.** Install it with the official Minecraft launcher (or Prism Launcher, MultiMC, the Modrinth App, ATLauncher or GDLauncher) and start 26.3 once, so it downloads its files. Sunrise reads them from there and never copies them anywhere else.
- **Java 25, a JDK**, for the one-time preparation only (the game itself needs no Java). Nothing to install: the launcher uses the Java the Minecraft launcher downloaded for 26.3, or downloads that same Java from Mojang. A JDK you installed yourself (for example [Eclipse Temurin 25](https://adoptium.net/temurin/releases/?version=25)) works too.
- **A computer on the [supported list](/docs/features#supported-systems).** On Linux and Windows that means a graphics card with Vulkan (or DirectX 12 on Windows).

## Download the launcher

Get the newest launcher from the [Download button on the home page](/), which picks the right file for your system, or from [the launcher releases on GitHub](https://github.com/sunrise-org/sunrise/releases?q=launcher&expanded=true).

### Linux

1. Download `sunrise-launcher-linux-x86_64.AppImage` from [the download page](/download).
2. Make it executable (`chmod +x sunrise-launcher-linux-x86_64.AppImage`) and run it.

`sunrise-launcher-linux-x86_64.tar.gz` holds the same launcher: extract it and run `sunrise-launcher`.

### macOS

Not every launcher release has a macOS build. When it has one, [the download page](/download) offers `sunrise-launcher-macos-arm64.dmg`, for Apple Silicon (M1 or newer); there is no build for Intel Macs.

1. Open the disk image and drag the launcher onto **Applications**, then open it from there.
2. It isn't notarized by Apple, so macOS says it can't check it: open it once, then go to **System Settings, Privacy & Security** and choose **Open Anyway**.

### Windows

1. Download `sunrise-launcher-setup.exe` from [the download page](/download) and run it. It is not code-signed yet, so Windows SmartScreen may stop it: choose **More info**, then **Run anyway**.
2. It installs the launcher for your account, with no administrator needed, and adds a Start menu shortcut.

The launcher updates itself from there. **Apps & features** removes it.

> [!TIP] Rather not install it?
> `sunrise-launcher-windows-x64.zip` holds the same launcher. Extract it first (right-click, **Extract All**), then run `sunrise-launcher.exe` from the extracted folder. Run from inside the ZIP, Windows uses a temporary copy it throws away.

Every release also carries `SHA256SUMS` and a signature, `SHA256SUMS.sig`, if you want to check your download. The launcher does not check that signature for you yet.

## First launch

1. Open the launcher. On the **Play** page, if it says "No version installed yet", choose **Choose a version**. On the **Versions** page, install the newest one. The launcher installs it in its own folder.
2. Back on **Play**, the launcher says "Not prepared. Sunrise needs the files of your own Minecraft 26.3." Choose **Prepare**. It finds your Minecraft folder by itself in the usual places. If it cannot, it lists where it looked, and **Choose…** next to the Minecraft folder lets you point it at yours.
3. Wait a few minutes. When it says "Prepared for Minecraft 26.3", choose **Play**.

The game opens on vanilla's title screen. Your worlds, options and logs live in the game folder, which is not inside a version's folder, so updating or removing a version never touches them:

- Linux: `~/.local/share/horizon`
- macOS: `~/Library/Application Support/horizon`
- Windows: `%APPDATA%\horizon`

> [!NOTE] Sign in to play
> Without a signed-in account, the launcher shows **Sign in to play**. Choose **Open link**, enter the code it shows on Microsoft's page in your browser, and the launcher goes on by itself. Until an account that owns Java Edition is signed in, **Play** asks you to sign in instead of starting the game. Once one is, you can also play under an offline name.

## Updating

- **Sunrise.** Each profile follows a channel, Stable or Nightly (see [below](#stable-and-nightly)). The launcher looks for a newer build on that channel when it starts and every 30 minutes while it is open. When it finds one, **Update game** appears on Home. **Play** keeps starting the build you have until you choose it. Your worlds stay where they are.
- **The launcher.** It updates itself from its own releases. When one is ready it says **A new version is available**: choose **Update**, the launcher closes, installs it and opens again. If you close it instead, the update goes in then and the next start is the new launcher.

### Stuck on an old launcher? Download it again once

A launcher can only update itself where it is allowed to write. One opened from the disk image, a Mac app that was never moved out of Downloads (macOS runs it from a read-only copy), or a ZIP opened on Windows without extracting it finds every update and cannot put it in place. Launcher 0.2.41 and older say so only in **Settings**, next to the launcher's version ("the update failed: …"), so nothing on the home screen tells you that it is stuck on an old version. Newer ones say it in the sidebar, with **Download again**.

Settings shows which launcher you have. If it is older than the newest [launcher release](https://github.com/sunrise-org/sunrise/releases?q=launcher&expanded=true), download the launcher again from the home page and install it as described above: on macOS, drag it onto Applications and open it from there; on Windows, extract the ZIP first. Your instances, worlds and settings stay where they are, because they are not inside the launcher. You only do this once: from then on it updates itself.

## Stable and Nightly

Sunrise comes in two channels:

- **Stable** is the numbered releases, starting with [26.3-0.1.0](https://github.com/sunrise-org/sunrise/releases/tag/26.3-0.1.0). Use it to play. A new profile follows Stable.
- **Nightly** is the latest Sunrise. It comes out a few times a day, so it has the newest changes first. Before a Nightly goes out, the game has to start and draw a world on our test machine, and nothing goes out while a serious problem is open.

Profiles made with an older launcher stay on Nightly. To move one to Stable, open the build picker on Home and choose **Latest Stable**. **Latest Nightly** moves it back. You can also pick one exact build there, and the profile keeps playing that build until you change it.

The game shows which build you play. Give that when you report a bug.

## The Versions page

It lists the builds you have installed, then the current Nightly and the stable releases you can install. You can install a version, remove it, or choose which one **Play** starts. Each release's notes are on the **Patch notes** page, and on [GitHub](https://github.com/sunrise-org/sunrise/releases).

## Something went wrong

See [Logs, crashes and bug reports](/docs/troubleshooting).
