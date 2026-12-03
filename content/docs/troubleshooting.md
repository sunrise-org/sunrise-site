# Logs, crashes and bug reports

When something breaks, Sunrise writes down what happened. Send us that and the bug is much easier to fix. This page says where it is and how to report it.

## If the game crashes

The launcher notices. It shows what went wrong, in one line. If **Details…** appears, open it for the full message. The profile's game folder holds its logs and any crash report.

## Where the files are

Everything is in the game folder of the profile that crashed. The default profile uses:

- Linux: `~/.local/share/sunrise/game` (or under `$XDG_DATA_HOME` if set)
- macOS: `~/Library/Application Support/sunrise/game`
- Windows: `%APPDATA%\sunrise\game`

Inside it:

- `logs/latest.log` is the log of the current or last run. Older runs are kept as `logs/<date>-<number>.log.gz`.
- `crash-reports/crash-<date>_<time>-client.txt` is written when the game crashes. It holds the error, where it happened, your computer, your graphics card, your render settings, your resource packs and the last 50 lines of the log.

On the command line, `sunrise-launcher logs --crash` prints the newest crash report from the default game folder and `sunrise-launcher logs --lines 200` prints the end of its log.

## What to try first

- **The game does not start, or crashes straight away.** Update the launcher and Sunrise, and your graphics drivers. On Windows, try **Graphics API: DirectX 12** (see [Settings](/docs/settings#graphics-api)).
- **"The game's files couldn't be prepared".** Sign in with a Microsoft account that owns Java Edition and press **Play**: with no Minecraft installed, the launcher downloads 26.3 from Mojang for your account and prepares it. To use an install you already have, point it at **Settings > Minecraft folder > Choose…** and try again.
- **Preparation says Java 25 is needed.** The launcher uses the Java the Minecraft launcher downloaded for 26.3, or downloads it from Mojang. If it still can't (no internet, say), install a Java 25 JDK, for example Eclipse Temurin 25.
- **Slow or stuttering.** Lower the render distance, turn LOD off, or pick the **Performance** preset. The performance overlay (**Options > Sunrise Settings > Extras**) shows what is slow.
- **A resource pack broke something.** Switch it off, or take it out of its folder.

## Reporting a bug

Report it in **GitHub issues**: [github.com/sunrise-org/sunrise/issues](https://github.com/sunrise-org/sunrise/issues). Search first; someone may have reported it already.

Include:

- what you did and what you expected;
- the game build shown on Home and the launcher version shown in Settings;
- your system and graphics card;
- the crash report, or the end of `latest.log`, if there is one. Read it first: logs can hold your player name and server addresses, and lines of chat.

A Sunrise bug is any place where it differs from vanilla 26.3, so "vanilla does X and Sunrise does Y" is the best report there is.

## Data the launcher can send

The launcher can send performance statistics, crash reports, bug reports and benchmarks, but only the kinds you allow, and everything is off until you say yes. See [Privacy](/privacy) for what is sent, how long it is kept and how to delete it.
