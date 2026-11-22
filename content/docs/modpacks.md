# Modpacks

A Sunrise modpack (`.spack`) groups mods from the Sunrise registry and runs as its own profile. Java modpacks, including Modrinth `.mrpack` and CurseForge packs, don't run in Sunrise.

## Play a Sunrise modpack

1. Open **Mods** in the launcher and find a pack under **Modpacks**.
2. Install it. The launcher installs the listed mods into a separate profile with its own saves and settings.
3. Select that profile and play.

A modpack can include resource packs and its own settings. You can also install resource packs, data packs and shader packs separately. See [Mods and data packs](/docs/mods#finding-resource-packs-and-modpacks).

## From the command line

```text
sunrise-launcher mods install <id> --source sunrise
sunrise-launcher modpack list
sunrise-launcher modpack play <id>
sunrise-launcher modpack remove <id>
```

Use the pack's registry ID. **Remove deletes the pack's profile, including its saves.**
