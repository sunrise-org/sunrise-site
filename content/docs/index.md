# What is Sunrise?

Sunrise is Minecraft: Java Edition 26.3, rewritten in Rust. It is a fork of Horizon under new management: its own team runs it now, with no monetary goal, so there are no ads, no shop and no personal revenue.

## Sunrise in four lines

- **A new game program.** It is written from scratch in Rust, not a mod of the Java game.
- **It plays like vanilla.** It reads the same worlds and plays by the same rules as Java Edition 26.3.
- **It is a fork.** Sunrise builds on Horizon's game and adds its own work on top, such as the typed mod API.
- **You bring your own Minecraft.** Sunrise ships no Minecraft files. It builds its game files from your own copy.

## Where Sunrise comes from

**Horizon** is the original project: Minecraft: Java Edition rewritten in Rust. It was founded by Ludovic Marie.

**Sunrise** is a fork of Horizon under new management. Its own team runs it now, on top of Horizon's game, and it has no monetary goal: no ads, nothing to pay for, and no telemetry unless you allow it. On top of Horizon, Sunrise adds:

- **The typed mod API**, led by Ari, with these modding guides.
- **Java mods** through compatibility layers: Forge first, Fabric later.
- **More than one game version** from the same launcher.
- **A built-in profiler** whose captures you can share.

Some of this is still in progress; [Development](/development) links to the issue board, and the [mod API gaps doc](https://github.com/sunrise-org/sunrise/blob/main/docs/design/mod-api/host-helpers-and-remaining-gaps.md) shows what the mod API still lacks.

Sunrise keeps Horizon's rule: wherever vanilla has a feature, vanilla is the specification.

## Who makes Sunrise

Sunrise is made by its team: **Umut, Xmilon, Ari and Isloka**, with every contributor who sends a pull request.

- **Ari** leads the mod API, which came to Sunrise from [arismoko/horizon](https://github.com/arismoko/horizon). The modding guides here follow it.
- **This website** is made by **Xmilon and Umut**.

The whole team is listed at the bottom of this page.

> [!NOTE] Not an official Minecraft product
> Sunrise is not approved by or associated with Mojang or Microsoft. You need your own copy of Minecraft: Java Edition 26.3.
