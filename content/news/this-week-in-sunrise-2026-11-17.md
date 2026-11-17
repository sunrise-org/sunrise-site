---
title: This week in Sunrise: a launcher, the first Nightly and its SDK
date: 2026-11-17
summary: You can install and play Sunrise with its own launcher now, the first Nightly shipped with a matching mod SDK, and more than 260 pull requests were merged in its first day.
---


Sunrise's first week has been a short one, and a busy one. You can now install and play Sunrise with its own
launcher. The first Nightly built from Sunrise shipped together with a mod SDK built from the same commit. And more
than 260 pull requests were merged in its first day.

![The Sunrise Launcher's Versions page](/media/news/launcher-versions.webp)

## Shipped for players

- **The Sunrise Launcher, 1.0.0 and then 1.0.1.** It installs the game, sets it up from your own copy of Minecraft:
  Java Edition and keeps everything up to date. 1.0.1 fixes Play on Windows, which stopped with exit code 78 in 1.0.0
  ([#2035](https://github.com/sunrise-org/sunrise/pull/2035)). Read more in
  [the launcher's post](/news/sunrise-launcher-1-0).
- **Nightly 2026-11-16**, the first Nightly built from Sunrise
  ([release](https://github.com/sunrise-org/sunrise/releases/tag/nightly)):
  - **No ads, no shop.** Partner ads, the Shop, the Wardrobe, cosmetics, official-server promotion and sponsor links
    are gone ([#1473](https://github.com/sunrise-org/sunrise/pull/1473)).
  - **Mods from Sunrise's own registry.** The launcher lists mods from Sunrise's registry
    ([#1828](https://github.com/sunrise-org/sunrise/pull/1828)).
  - **The crafting table has its recipe book again** on servers and in solo worlds
    ([#1536](https://github.com/sunrise-org/sunrise/pull/1536)).
  - **Controls bound to extra mouse buttons** (past the fifth) keep their binding after a restart
    ([#1696](https://github.com/sunrise-org/sunrise/pull/1696)).
  - **A warden remembers who angered it** after the world is saved and loaded again
    ([#1628](https://github.com/sunrise-org/sunrise/pull/1628)).
  - **Mobs path around waterlogged blocks** the way vanilla does
    ([#1713](https://github.com/sunrise-org/sunrise/pull/1713)).
  - **A broken armour stand's item keeps its custom name**
    ([#1655](https://github.com/sunrise-org/sunrise/pull/1655)).
  - **Command errors point at the right character**, counted the way Java Edition counts them
    ([#1769](https://github.com/sunrise-org/sunrise/pull/1769)).
  - **Saved items stay lean.** A saved stack no longer stores components that only repeat its item's defaults
    ([#1673](https://github.com/sunrise-org/sunrise/pull/1673)).

## For modders

- **The SDK matches the Nightly.** The mod SDK for this Nightly is
  [sdk-234db8d](https://github.com/sunrise-org/sunrise/releases/tag/sdk-234db8df6210165318b2b604dea50275357bfaeb),
  built from the same commit, so your mod builds against exactly what players run.
- **New in the Nightly's API:**
  - scoreboard objectives, display slots and scores, and the client's view of them
    ([#1770](https://github.com/sunrise-org/sunrise/pull/1770));
  - typed payloads sent to all players, a level, players near a point or a chunk's watchers
    ([#1640](https://github.com/sunrise-org/sunrise/pull/1640)), and to a whole group in one call
    ([#1717](https://github.com/sunrise-org/sunrise/pull/1717));
  - place a configured feature from code ([#1643](https://github.com/sunrise-org/sunrise/pull/1643)), and ask whether a
    block needs the correct tool ([#1641](https://github.com/sunrise-org/sunrise/pull/1641));
  - a client mod rebinds and resets its own key mappings ([#1644](https://github.com/sunrise-org/sunrise/pull/1644));
  - new client hooks: `client_block_changed` ([#1727](https://github.com/sunrise-org/sunrise/pull/1727)) and
    `camera_submersion` ([#1546](https://github.com/sunrise-org/sunrise/pull/1546)), plus world text labels
    ([#1460](https://github.com/sunrise-org/sunrise/pull/1460)) and a label's lines and their places
    ([#1686](https://github.com/sunrise-org/sunrise/pull/1686));
  - a block entity can watch a neighbouring container's contents
    ([#1761](https://github.com/sunrise-org/sunrise/pull/1761)), and `LevelHost` reads redstone signals and collision
    shapes ([#1746](https://github.com/sunrise-org/sunrise/pull/1746));
  - the creative tabs' search items, in order ([#1523](https://github.com/sunrise-org/sunrise/pull/1523)).
- **Native mod builds have their own tool**, `cargo sunrise-mod native-build`
  ([#1474](https://github.com/sunrise-org/sunrise/pull/1474), merged on main since the Nightly).
- **Tooling.** `update` repins wasm mods ([#1771](https://github.com/sunrise-org/sunrise/pull/1771)), and the mixins
  patch tool refuses paths outside its root ([#1766](https://github.com/sunrise-org/sunrise/pull/1766)).
- **The book.** Hooks that run on both sides now say when the client predicts
  ([#1559](https://github.com/sunrise-org/sunrise/pull/1559)).
- **Merged on main since the Nightly:** scoreboard teams
  ([#1791](https://github.com/sunrise-org/sunrise/pull/1791)), mod feature types
  ([#1765](https://github.com/sunrise-org/sunrise/pull/1765)), `fishing_medium` for bobbers that fish outside water
  ([#1803](https://github.com/sunrise-org/sunrise/pull/1803)), a mod removing its own config and data files
  ([#1944](https://github.com/sunrise-org/sunrise/pull/1944)), fake-player attacks that start fully charged
  ([#1943](https://github.com/sunrise-org/sunrise/pull/1943)), opening a player's ender chest from an item
  ([#1938](https://github.com/sunrise-org/sunrise/pull/1938)), asking a portal where it leads
  ([#1809](https://github.com/sunrise-org/sunrise/pull/1809)), and per-layer models, textures and tints for worn
  armour ([#1825](https://github.com/sunrise-org/sunrise/pull/1825)).

## In progress

- **Moving colliders.** Every mover now reads entity collisions from one source, the first step of this work
  ([#1812](https://github.com/sunrise-org/sunrise/pull/1812)).
- **Vanilla parity.** Endermen, sculk and loot keep moving closer to vanilla's behaviour
  ([#1709](https://github.com/sunrise-org/sunrise/pull/1709),
  [#1816](https://github.com/sunrise-org/sunrise/pull/1816),
  [#1684](https://github.com/sunrise-org/sunrise/pull/1684),
  [#1698](https://github.com/sunrise-org/sunrise/pull/1698),
  [#1674](https://github.com/sunrise-org/sunrise/pull/1674)).

## Thank you

To everyone who sent pull requests this week, thank you:
[@J5Casey](https://github.com/J5Casey), [@Joeypc6](https://github.com/Joeypc6),
[@mathewneves](https://github.com/mathewneves), [@vnsmoreira](https://github.com/vnsmoreira),
[@Zekrenlight](https://github.com/Zekrenlight), [@darkliro](https://github.com/darkliro),
[@Zaccou](https://github.com/Zaccou), [@InterFixet](https://github.com/InterFixet),
[@Giantcookie392](https://github.com/Giantcookie392) and [@TiggerTakkyTTT](https://github.com/TiggerTakkyTTT).
And to [@UMCEKO](https://github.com/UMCEKO), who renamed everything to Sunrise
([#924](https://github.com/sunrise-org/sunrise/pull/924)) and took out every commercial feature
([#1473](https://github.com/sunrise-org/sunrise/pull/1473)).

## Known issues

- **Windows Play in launcher 1.0.0** stops with exit code 78. Update to 1.0.1: open **Settings › Updates** and choose
  **Check now**.
- **Signing in** goes through the Starling launcher's approved Microsoft app, with its owner's permission, until
  Mojang approves Sunrise's own. Microsoft's sign-in page names Starling; that's expected.
- **Windows** shows a SmartScreen or unknown-publisher warning: the launcher isn't Authenticode-signed yet.
- **macOS:** the app isn't notarized yet. Open it once, then allow it under System Settings › Privacy & Security ›
  Open Anyway.
- **Platforms.** The launcher comes for Windows x64, Linux x86_64 and Apple silicon Macs.

## Want to help?

These issues have a written contract and nobody on them yet. Comment `/claim` on one to take it:

- [#1917](https://github.com/sunrise-org/sunrise/issues/1917): fire protection an entity gains from what it wears.
- [#1916](https://github.com/sunrise-org/sunrise/issues/1916): update a worn or held stack's components in place.
- [#1794](https://github.com/sunrise-org/sunrise/issues/1794): mod-declared portal blocks.

There are more on the [issue list](https://github.com/sunrise-org/sunrise/issues), and [Development](/development)
shows where the mod API stands.

## Get Sunrise

The current launcher is **1.0.1**. Get it from the [download page](/download).

See you next week. Until then, come say hello on [Discord](https://discord.gg/eswQcHfRKC).
