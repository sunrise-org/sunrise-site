# Settings worth knowing

Sunrise plays like vanilla out of the box. This page covers the settings that are different or new: graphics, distant terrain, resource packs, controllers and a few optional extras.

Sunrise adds **Sunrise Settings...** and **Mods...** to vanilla's **Options** screen. Open **Video Settings** for graphics, **Controls** for Controller Settings, and **Sunrise Settings** for Extras.

## Graphics: presets and settings

**Options > Video Settings** holds both vanilla and Sunrise graphics options. Its pages are General, Quality, Performance, Shaders, Advanced and HDR.

- **General** has the preset (Full Performance, Performance, Balanced, Quality, Ultra or Custom) and LOD distance.

Vanilla's own settings (render distance, field of view, frame rate, VSync, GUI scale and the rest) stay on Video Settings, where vanilla has them.

Every row has a one-line description and its cost in frame time: none, low, medium or high. Changes apply at once, except worker threads, the graphics API and translucent batching, which apply at the next start. A preset sets the quality settings together, and changing one of them turns the preset into **Custom**.

Two settings are worth knowing on laptops and handhelds. **Battery mode** (Performance group, off by default) caps the frame rate at 60 in a world and 30 in menus, and uses half the automatic worker threads. The **performance overlay** (**Options > Sunrise Settings > Extras**) shows the frame rate, frame times and a graph over the game.

MSAA is not available; use FXAA or TAA instead.

## Distant terrain (LOD)

**LOD Distance** draws far-away terrain as simplified columns, so you can see much farther than the render distance. It is **off by default**. Turn it on in **Options > Video Settings > General** with the slider, up to 1024 chunks.

- Keep the normal render distance modest next to it. For example 12 chunks with a LOD distance of 256. **Full Detail Distance** sets the nearby range.
- LOD does not raise the simulation distance: far terrain is only drawn, not simulated.
- Detail arrives gradually. A big radius does not mean everything is drawn right away.
- Far terrain is made from the world's seed, so places you have not visited are drawn too, close to what they will be. Small features, fluid edges and lighting can differ from the real chunks.
- Sunrise caps far terrain on integrated graphics and holds it back on computers with four threads.

## Graphics API

macOS uses Metal. On Windows and Linux there is a choice in **Options > Video Settings > Advanced > Graphics API**:

- **Auto** (the default) tries Vulkan, then DirectX 12 on Windows, then OpenGL. On Windows ARM64 it tries DirectX 12 before Vulkan.
- Choose **Vulkan**, **OpenGL** or (on Windows) **DirectX 12** to select one yourself.

The change applies at the next start. If Vulkan gives you trouble on Windows, try DirectX 12.

## Shader packs

Put a shader pack in the `shaderpacks` folder of the game folder (beside `options.txt`) and pick it in **Options > Video Settings > Shaders > Shader Packs**.

- **Sunrise's own packs** (`.sshader`, WGSL written for Sunrise's renderer) are on the launcher's **Mods** page, in the Shader packs tab, and the launcher installs them into `shaderpacks/`. Pack authors: see [Publish a mod](/docs/publish-a-mod).
- **Iris/OptiFine packs** (a `shaders/` folder inside the `.zip`) load from the same folder, through a separate loader written from a spec of the format. Not every pack looks exactly as it does on Iris yet.

## Resource packs

Java Edition resource packs work. Put the folder or `.zip` in the `resourcepacks` folder of the game folder and pick it on the **Resource Packs** screen, which is vanilla's screen. The game reloads every loader from the pack, as vanilla does.

The launcher's **Mods** page can download them from Modrinth (see [Mods and data packs](/docs/mods#finding-resource-packs-and-modpacks)).

[Resource packs: what works](https://github.com/sunrise-org/sunrise/blob/main/docs/resource-packs.md) lists everything a 26.3 resource pack can change and whether Sunrise honours it.

## Controllers

Sunrise plays with PlayStation (DualShock 4 and DualSense), Xbox (360, One and Series) and Nintendo Switch Pro controllers, and with the Steam Deck's built-in controls. Vanilla has no controller support at all, so this is Sunrise's own. With no controller connected, nothing changes.

- Settings are in **Options, Controls, Controller Settings**: on or off, vibration, look sensitivity, inverting the axes, deadzones, button glyphs and remapping.
- Menus, the inventory and chat work with a controller, with an on-screen keyboard for text.
- On a DualSense you can also set adaptive triggers and the lightbar.
- On the Steam Deck, Steam's default layout works with no setup.

## Extras

**Options > Sunrise Settings > Extras** holds small, optional conveniences such as auto-reconnect, Mouse Tweaks-style inventory controls and inventory sorting. **Fullbright** and **dynamic lights** are on the **Quality** page of **Video Settings**. Dynamic lights let a torch, lantern or other light source that you hold, that lies dropped as an item, or a burning mob light the blocks around it. The effect is client-side only, so other players do not see it. The FPS counter, the keystroke display, zoom and the minimap are official mods, listed under **Options > Mods** when installed on a compatible build.

## Where your settings are stored

In the game folder, next to `options.txt`. That file keeps vanilla's own keys and values, so a vanilla client can share the folder. Sunrise's own settings are in `sunrise-graphics.txt`, `sunrise-controller.txt` and a few more beside it.
