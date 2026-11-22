# Recipes: loot tables

Copy-paste drops: a block that drops itself, an ore with Fortune and Silk Touch, a chest's loot, and loot rules of your own in code. Replace `my_mod` with your mod id.

Loot tables are **vanilla 26.3 data pack files** in `data/my_mod/loot_table/`, inside your mod's folder and its one `.smod`. The path gives the table's id: `data/my_mod/loot_table/blocks/ruby_block.json` is `my_mod:blocks/ruby_block`.

> [!NOTE] Checked against `de8b4e2`
> Checked against the mod API at [sunrise-org/sunrise `de8b4e2`](https://github.com/sunrise-org/sunrise/tree/de8b4e2526df9d7f611515b78123a26a3914176f), which Sunrise merges. The three Rust examples below were compile-checked together against `sunrise-mod-api`; they were not tried in game.

## How loot files work

- A table has `pools`. Each pool rolls `rolls` times and picks from its `entries`.
- In 26.3, a single condition is `condition` and a list of changes is `modifier`. Each one names its `type`.
- For the custom blocks and mobs below, use `<id>:blocks/<name>` and `<id>:entities/<name>`. The game finds their tables by that path.

> [!TIP] Start from a vanilla file
> When in doubt, copy the vanilla table closest to what you want from the game's prepared data, and change it.

## A block that drops itself

**Status:** Works today.

**You get:** `my_mod:ruby_block` drops itself when mined with the right tool, and sometimes not in an explosion.

**File:** `data/my_mod/loot_table/blocks/ruby_block.json`

```json
{
  "type": "minecraft:block",
  "pools": [
    {
      "rolls": 1,
      "condition": { "type": "minecraft:survives_explosion" },
      "entries": [{ "type": "minecraft:item", "name": "my_mod:ruby_block" }]
    }
  ],
  "random_sequence": "my_mod:blocks/ruby_block"
}
```

This follows the sample block table from `cargo sunrise-mod new`, with the mod id and block name replaced.

**Try it:** `cargo sunrise-mod build`, install `target/sunrise-mod/my_mod.smod` in your game folder's `sunrise-mods/`, start Sunrise, place the block in survival and mine it.

**Common mistakes:**

- The block drops nothing: the file's path doesn't match the block's id, or the block has `requires_tool` and isn't in a `mineable/...` tag. See [A plain block](/docs/recipes-blocks#a-plain-block).
- The file sits in `loot_tables/` (old name). In 26.3 the folder is `loot_table/`.

## An ore with Fortune and Silk Touch

**Status:** Works today.

**You get:** ruby ore drops rubies, more with Fortune, and drops itself with Silk Touch.

**File:** `data/my_mod/loot_table/blocks/ruby_ore.json`

```json
{
  "type": "minecraft:block",
  "pools": [
    {
      "rolls": 1,
      "entries": [
        {
          "type": "minecraft:alternatives",
          "children": [
            {
              "type": "minecraft:item",
              "name": "my_mod:ruby_ore",
              "condition": {
                "type": "minecraft:match_tool",
                "predicate": {
                  "predicates": {
                    "minecraft:enchantments": [{ "enchantments": "minecraft:silk_touch", "levels": { "min": 1 } }]
                  }
                }
              }
            },
            {
              "type": "minecraft:item",
              "name": "my_mod:ruby",
              "modifier": [
                { "type": "minecraft:apply_bonus", "enchantment": "minecraft:fortune", "formula": "minecraft:ore_drops" },
                { "type": "minecraft:explosion_decay" }
              ]
            }
          ]
        }
      ]
    }
  ],
  "random_sequence": "my_mod:blocks/ruby_ore"
}
```

- `alternatives` takes the first child whose condition holds: Silk Touch first, then the gem.
- `apply_bonus` with `ore_drops` is vanilla's Fortune rule for ores.

To make the ore generate, see [An ore](/docs/recipes-worldgen#an-ore).

## A drop that is a matter of luck

**Status:** Works today.

**You get:** a block that drops a ruby one time in four, on top of itself.

Add this pool to the block's table, beside the pool that drops the block:

```json
{
  "rolls": 1,
  "condition": { "type": "minecraft:random_chance", "chance": 0.25 },
  "entries": [{ "type": "minecraft:item", "name": "my_mod:ruby" }]
}
```

`chance` is 0 to 1. To drop a range of items, add `"modifier": [{ "type": "minecraft:set_count", "count": { "type": "minecraft:uniform", "min": 1, "max": 3 } }]` to the entry.

## A mob's drops

**Status:** Works today.

A mob `my_mod:ghoul` drops from `data/my_mod/loot_table/entities/ghoul.json`. The full recipe is in [Mobs: what it drops](/docs/recipes-entities#what-it-drops).

## A chest's loot

**Status:** Works today.

**You get:** a table `my_mod:chests/ruby_cache` with rubies and bread, for a chest in your structure or for a command.

**File:** `data/my_mod/loot_table/chests/ruby_cache.json`

```json
{
  "type": "minecraft:chest",
  "pools": [
    {
      "rolls": { "type": "minecraft:uniform", "min": 2, "max": 4 },
      "entries": [
        {
          "type": "minecraft:item",
          "name": "my_mod:ruby",
          "weight": 1,
          "modifier": [{ "type": "minecraft:set_count", "count": { "type": "minecraft:uniform", "min": 1, "max": 3 } }]
        },
        { "type": "minecraft:item", "name": "minecraft:bread", "weight": 3 }
      ]
    }
  ],
  "random_sequence": "my_mod:chests/ruby_cache"
}
```

- `weight` is how likely an entry is against the others in its pool: bread here is three times as likely.
- `rolls` can be a number or a range.

**Try it:** `/loot give @s loot my_mod:chests/ruby_cache` rolls the table once (including its 2 to 4 pool rolls) and gives you the items.

## Add to a vanilla table

**Status:** Works today, with Rust code. A global loot modifier is another way to add to the output (see below).

**You get:** dungeon chests sometimes hold a ruby.

**File:** `src/lib.rs`

```rust
use mod_api::*;

#[derive(Default)]
struct Mod;

#[mod_api::sunrise_mod]
impl Hooks for Mod {
    // Once per table, as the server loads its data. Change the table's JSON.
    fn loot_table_load(&self, _: &dyn DataLoadContext, event: &mut LootTableLoadEvent<'_>) {
        if event.id != "minecraft:chests/simple_dungeon" {
            return;
        }
        let pool = mod_api::serde_json::json!({
            "rolls": 1,
            "condition": { "type": "minecraft:random_chance", "chance": 0.25 },
            "entries": [{ "type": "minecraft:item", "name": "my_mod:ruby" }]
        });
        if let Some(pools) = event.table["pools"].as_array_mut() {
            pools.push(pool);
        }
    }
}
```

- It runs on the server, after the data packs, before anything rolls the table.
- Adding a pool is safer than replacing the table. If you replace a mob's table, keep its `random_sequence`: without one, the mob drops nothing.

**Try it:** Run `cargo sunrise-mod run --resources <folder> -- --world Test --creative` from the mod folder, then run `/loot give @s loot minecraft:chests/simple_dungeon` a few times.

> [!NOTE] NeoForge's global loot modifiers
> A [global loot modifier](https://github.com/sunrise-org/sunrise/blob/94256510f74e6843754e0a93fd9e4da7e45b1056/docs/modding/src/how-to/global-loot-modifiers.md) in `data/<ns>/loot_modifiers/` can add to the output without editing the original table. The built-in `neoforge:add_table` appends another table's drops.

## A loot function of your own

**Status:** Works today, with Rust code.

**You get:** `my_mod:multiply`, a loot function that multiplies the count by its signed 32-bit `factor` (default 1), saturating on overflow.

**In a loot table** (an entry's `modifier`):

```json
{
  "type": "minecraft:item",
  "name": "my_mod:ruby",
  "modifier": [{ "type": "my_mod:multiply", "factor": 3 }]
}
```

**File:** `src/lib.rs`

```rust
use mod_api::*;

struct Multiply;

impl ModLootFunction for Multiply {
    fn validate(&self, data: &LootEntryData) -> Result<(), String> {
        let factor = &data.value()["factor"];
        if factor.is_null() || factor.as_i64().is_some_and(|n| i32::try_from(n).is_ok()) {
            Ok(())
        } else {
            Err("factor must be a signed 32-bit integer".into())
        }
    }

    fn apply(
        &self,
        data: &LootEntryData,
        mut stack: LootStack,
        _: &mut dyn LootTypeContext,
    ) -> Result<LootStack, String> {
        let factor = data.value()["factor"].as_i64().unwrap_or(1) as i32;
        stack.count = stack.count.saturating_mul(factor);
        Ok(stack)
    }
}

#[derive(Default)]
struct Mod;

#[mod_api::sunrise_mod]
impl Hooks for Mod {
    fn register(&self, r: &mut dyn Registrar, _: &RegistrationContext) {
        r.register_loot_function_type(&Identifier::parse("my_mod:multiply").unwrap(), Multiply);
    }
}
```

- `validate` checks the entry when the table loads, before it can roll.
- `stack` is the item about to drop: its `item`, `count`, `damage`, `enchantments`, components and more.
- `context.snapshot()` gives optional facts about the roll, such as the tool, block, entity and player.
- A count of 0 or less drops nothing.

## A loot condition of your own

**Status:** Works today, with Rust code.

**You get:** `my_mod:raining`, a condition that checks the captured level's rain flag for a block break or a mob death. It does not check local biome precipitation or shelter.

**In a loot table** (a pool's or an entry's `condition`):

```json
{
  "rolls": 1,
  "condition": { "type": "my_mod:raining" },
  "entries": [{ "type": "minecraft:item", "name": "my_mod:ruby" }]
}
```

**File:** `src/lib.rs`

```rust
use mod_api::*;

struct Raining;

impl ModLootCondition for Raining {
    fn validate(&self, _: &LootEntryData) -> Result<(), String> {
        Ok(())
    }

    fn test(&self, _: &LootEntryData, context: &mut dyn LootTypeContext) -> Result<bool, String> {
        Ok(context.snapshot().place.as_ref()
            .and_then(|place| place.level.as_ref())
            .is_some_and(|level| level.raining))
    }
}

#[derive(Default)]
struct Mod;

#[mod_api::sunrise_mod]
impl Hooks for Mod {
    fn register(&self, r: &mut dyn Registrar, _: &RegistrationContext) {
        r.register_loot_condition_type(&Identifier::parse("my_mod:raining").unwrap(), Raining);
    }
}
```

**Common mistakes:**

- Forgetting to register a function or condition: an unknown type refuses the table during load.
- A type without a namespace (`"type": "raining"`) means `minecraft:raining`, not yours.
- Expecting every field of `context.snapshot()`: which ones are set depends on which part of the game rolls the table. Always handle `None`.

The function and condition get a loot context, not a full Host. Use `context.tags()` to check an item against a tag: see [Tags](/docs/recipes-tags#inside-a-loot-function). Details: [A mod's own loot functions and conditions](/docs/modding/how-to/items/loot-functions-and-conditions).

## What isn't here yet

- **Every context field populated for every kind of roll.** **Partly:** the typed fields above are there, some only for some rolls; always handle absent optional fields.
- **Exploration maps from a custom function.** A function that asks for a map's structure search changes nothing in block and mob drops.
- More gaps: [the mod API gaps doc](https://github.com/sunrise-org/sunrise/blob/main/docs/design/mod-api/host-helpers-and-remaining-gaps.md).
