# Host a server

`sunrise-server` runs a Minecraft: Java Edition 26.3 server with Sunrise's own game as the engine. It is one native program: no Java, one settings file, a web panel and backups. Vanilla 26.3 clients and Sunrise clients can join it.

There are two ways to run one. The launcher's **Host** page does everything with buttons and no commands. The command line is for a VPS or a headless machine. Both run the same program and keep the same folder.

## Before you start

- **You need your own copy of Minecraft 26.3**, like for playing: the server reads its game files from the ones you prepared. See [Install](/docs/install#what-you-need).
- **Servers check Minecraft accounts by default**, as vanilla's do: every player signs in with a Microsoft account, Sunrise and vanilla players alike. A server that doesn't (offline mode) lets anyone who can reach it join under any name. Keep such a server on your network or a VPN such as Tailscale, and use a whitelist ("Friends only" in the launcher).
- Nothing of Mojang's is downloaded or shipped with the server.

## From the launcher: the Host page

Choose **Servers** in the launcher's navigation, then **Host**.

### Create a server

Choose **Create a server**. To use a server folder you already have, choose **Add a server folder…** instead. The dialog asks for:

- **Name**.
- **World:** **New world** (with an optional seed) or **Copy one of my worlds**.
- **Game mode:** **Survival**, **Creative** or **Adventure**.
- **Difficulty:** **Peaceful**, **Easy**, **Normal** or **Hard**.
- **Most players at once:** use **–** and **+**.
- **Who can join:** **Friends only** or **Anyone with the address**. With Friends only, type your friends' names; the first one becomes an operator.
- **I agree to the Minecraft EULA**, with a **Read it** link. You must tick it.

Everything has a default, so ticking the EULA and choosing **Create** makes a friends-only survival world that checks Minecraft accounts. You can change all of it later, **Check Minecraft accounts** included, on the server's **Settings** tab.

![The Create a server dialog](https://cdn.playsunrise.net/site/media/docs/servers-create.webp)

### Start it and watch it

Open the server with **Open** on its row. At the top, a line says whether it is Stopped, Starting, Running, Restarting, Stopping or Updating, with how long it has been up. Then:

- **Start** and **Stop**, and **Restart**.
- **Web panel** and **Open folder**.
- Four tiles: **Players**, **TPS** (20 is full speed), **Tick time** and **Memory**.
- Four tabs: **Overview**, **Players**, **Settings** and **Backups**.

The **Overview** tab has the server's console, with a command line: type a command and press Enter. If the game crashes, the launcher restarts it by itself and says so ("The game crashed N times and was restarted by itself").

![A running server's page in the launcher](https://cdn.playsunrise.net/site/media/docs/servers-dashboard.webp)

### Let your friends join

The Overview tab shows **Address on this network** with a **Copy** button. Friends on the same Wi-Fi choose Multiplayer, **Add server** and paste it.

For friends elsewhere, the page offers **Friends over the internet** through [Tailscale](https://tailscale.com), which is free, needs nothing changed on your router and reaches only the people you invite. Depending on what it finds, it shows:

- **Install Tailscale** if it is not installed, **Open Tailscale** if it is not running, or **Sign in to Tailscale** if you are signed out. Each has **Check again**.
- Once it runs, the server's Tailscale name with **Copy**. Friends type it in Multiplayer, once they have accepted your invitation.
- **Invite a friend:** open Tailscale's admin console, or **Use an access token…** so the launcher can make the invitation itself. Type their email (optional), choose **Make an invitation** and send them the link. The list shows **Withdraw** for an invitation not accepted yet and **Stop sharing** for one that was.
- **Limit them to Minecraft** changes your Tailscale access controls so invited friends reach the server and nothing else on your computer. **Remove the limit** undoes it.

Sunrise never turns on Tailscale Funnel: the server is not put on the public internet. The other way is to forward TCP port 25565 on your router to the computer.

![Inviting a friend through Tailscale](https://cdn.playsunrise.net/site/media/docs/servers-invite.webp)

### Players

The **Players** tab lists who is **Online now**, with **Make operator** (or **Remove operator**), **Kick** and **Ban**. Under **Who may join**, the **Friends only** switch turns the whitelist on. Type a player's name and choose **Let in** to add them.

### Settings

The **Settings** tab has the message in the server list, game mode, difficulty, PvP, most players at once, view distance, simulation distance, port, **Check Minecraft accounts** and **Run in the background and at login**. Each says whether it applies at once or after a restart, and the page then offers **Restart now**. A value the server would refuse shows in red under its field.

When something is wrong the launcher says so in plain words. If it can fix it, there is a button: **Use port 25566** when the port is busy, **Prepare the game files** when they are missing.

### Backups and updates

The **Backups** tab has **Back up now**, and **Back up automatically** (every 6 hours, keeping the last 12; backups you make by hand are never deleted). **Restore** next to a backup asks you to confirm with **Replace the world**, and keeps the world it replaces.

Under **This server's Sunrise**, **Check for updates** and **Update now** move the server to the newest release. The world is backed up first, and the server goes back to the old release by itself if the new one does not start.

![A server's Backups tab](https://cdn.playsunrise.net/site/media/docs/servers-backups.webp)

## From the command line

This works today, on a VPS or any computer. Everything below is the same program the launcher runs.

### 1. Install

On Linux (x86-64) and macOS (Apple Silicon or Intel):

```sh
curl -fsSL https://raw.githubusercontent.com/sunrise-org/sunrise/main/packaging/server/install.sh | sh
```

On Windows (x64 or ARM64), in PowerShell:

```powershell
irm https://raw.githubusercontent.com/sunrise-org/sunrise/main/packaging/server/install.ps1 | iex
```

The script downloads the current Nightly from GitHub, or the release you name with `--version <tag>` (on Windows, `-Version <tag>`). A stable release's tag puts the server on that stable line, and its updates then follow it. The script checks the download against the release's signature, refuses it if anything doesn't match, and never asks for sudo or administrator rights. It puts `sunrise-server` and `sunrise-prepare` in `~/.local/bin` (on Windows, in your PATH). Other systems, such as Linux on ARM, build from source.

### 2. Prepare the game files

You need Minecraft 26.3 played once, Java 25 (a JDK) and the 26.3 `server.jar`, which is the `downloads.server.url` in your launcher's `versions/26.3/26.3.json`. Then:

```sh
sunrise-prepare --prepare --server-jar /path/to/server.jar
```

Add `--minecraft-dir PATH` if your launcher keeps the game somewhere else. The prepared files go in a `game-files` folder, which updates keep.

**On a machine with no Minecraft**, prepare on your own computer (with the launcher or `sunrise-prepare`) and copy the prepared `26.3` folder to the server. Then run `sunrise-server import-resources FOLDER`, which checks the folder and its version and puts it in place.

### 3. First run

```sh
mkdir my-server && cd my-server
sunrise-server init
sunrise-server start
sunrise-server status
```

`init` asks whether you accept the [Minecraft EULA](https://aka.ms/MinecraftEULA), the world's name and seed, the port, whether to use a whitelist and who to add, and whether to make the first player an operator. It writes `server.toml`. Every question has a flag, so it also runs from a script.

Players join at your computer's address and the port, 25565 by default. `sunrise-server run` runs in the foreground with the console on your terminal instead.

### 4. The everyday commands

```text
sunrise-server run                       in the foreground, with the console
sunrise-server start | stop | restart    in the background
sunrise-server status                    up or not, TPS, MSPT, players, RAM
sunrise-server console                   attach to a running server; Ctrl-D detaches
sunrise-server cmd COMMAND...            one console command, and its answer
sunrise-server logs [-f] [-n N]          the log; -f follows it
sunrise-server players                   who is online, the operators, the whitelist and the bans
sunrise-server op NAME | deop NAME
sunrise-server whitelist add|remove NAME
sunrise-server kick | ban NAME [REASON]
sunrise-server pardon NAME
sunrise-server backup | backups | restore BACKUP
sunrise-server panel                     a one-time login link for the web panel
sunrise-server service install           start it with the computer
sunrise-server update [--check]          install the newest release and restart on it
sunrise-server rollback                  back to the release before
```

Settings are in `server.toml`: the message of the day, port, most players, online mode, whitelist, view distance, game mode, difficulty, backups and the panel. Changes apply at the next restart. A vanilla server folder works as it is: run `sunrise-server init` in it, and the world, `ops.json` and the whitelist keep vanilla's names and formats.

The server restarts the game by itself if it crashes. **Updates** never happen on their own: it tells you a new build is out, and `sunrise-server update` backs up the world, switches, and goes back by itself if the new game does not start. A server on a stable release updates to the newest release of its line, never to a Nightly. Any other server updates to the current Nightly.

### The web panel

`sunrise-server panel` prints a login link that works once, for ten minutes. The panel shows live TPS, MSPT, RAM and CPU for the last ten minutes, the players (with a kick button), the console, the backups, and Restart and Stop. It listens on this computer only. To reach it from elsewhere, put your Tailscale address in `[panel] bind`, or forward the port over SSH. Never put it on the open internet.

### What does not work yet

- No Docker image is published. You can build one from the repository.
- Settings in `server.toml` apply at the next restart, not live.

The full reference, with every option, is [docs/hosting.md](https://github.com/sunrise-org/sunrise/blob/main/docs/hosting.md) in the repository, and [docs/server.md](https://github.com/sunrise-org/sunrise/blob/main/docs/server.md) explains the design.

## How fast is it

On the latest bot benchmark, with up to 50 players, Sunrise used 3.8 to 4.8 times less memory than vanilla, Paper and Fabric with Lithium, started in about 8 seconds against 15 to 22, and used the least CPU from 10 players up. Its average tick was longer than Paper's at low player counts. See [Performance](/docs/performance#servers) for the numbers and what they mean.
