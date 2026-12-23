// The project `cargo sunrise-mod new` writes, filled in the browser. The text is the tool's own template
// (content/mod-template/template.json, copied from the game by scripts/sync-mod-template.mjs); the fill rules are
// those of `new` in the tool's main.rs. components/mod-template.test.ts runs the real tool and compares every byte.
import { COMMIT, GAME_VERSION } from "./sdk-builds.ts";
import template from "../content/mod-template/template.json" with { type: "json" };

export type ModKind = "content" | "native";
export type ModProject = { id: string; name: string; kind: ModKind; description?: string; authors?: string[]; license?: string; game?: string; sunrise?: string };
export type Problem = "id" | "reserved" | "name" | "description" | "authors" | "license" | "sunrise";
// text null: an empty folder.
export type ModFile = { path: string; text: string | null };

export const TEMPLATE_SOURCE = template.source;
export const ID_PATTERN = /^[a-z0-9_]{1,64}$/;

// Ids the registry reserves for the site's own pages; keep in step with the registry's list (sunrise#2886).
export const RESERVED_IDS = ["account", "edit", "generator", "index", "mine", "policy", "registry-page", "submit"];

const FILES: Record<string, string> = template.files;
// The manifest names a mod's display name as a TOML string: `new` writes it through toml_edit, which keeps a plain
// "..." for these and quotes anything else another way, so those names are refused rather than written differently.
const PLAIN_NAME = /^[^"\\\p{Cc}]+$/u;

/** The id the tool would make from a folder named like the mod: lowercase letters and digits, the rest `_`. */
export function idFromName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 64);
}

// A lone surrogate has no UTF-8 form, so it would write a TOML file the tool can't read.
const broken = (text: string) => !text.isWellFormed();

/** Why the project can't be written, or null. The id rule is the manifest's: `[a-z0-9_]`, 1 to 64 characters. */
export function problem({ id, name, kind, game, sunrise, description, authors, license }: Pick<ModProject, "id" | "name" | "kind" | "game" | "sunrise" | "description" | "authors" | "license">): Problem | null {
  if (!ID_PATTERN.test(id)) return "id";
  if (RESERVED_IDS.includes(id)) return "reserved";
  if (!PLAIN_NAME.test(name) || broken(name)) return "name";
  if (broken(description ?? "")) return "description";
  if ((authors ?? []).some(broken)) return "authors";
  if (broken(license ?? "")) return "license";
  if (kind === "native" && !(GAME_VERSION.test(game ?? "") && COMMIT.test(sunrise ?? ""))) return "sunrise";
  return null;
}

// A TOML basic string: JSON's escapes are TOML's, bar DEL.
const tomlString = (text: string) => JSON.stringify(text).replace(/\u007f/g, "\\u007f");

/** The files `cargo sunrise-mod new` writes for these inputs (no `.sunrise/`, which the next `cargo sunrise-mod` command fetches). */
export function modFiles(project: ModProject): ModFile[] {
  const wrong = problem(project);
  if (wrong) throw new Error(`mod ${wrong} is not valid`);
  const { id, name, kind } = project;
  const native = kind === "native";
  // `{id}` first, and `{name}` only where a file takes the display name, so a name holding "{id}" stays as typed.
  const fill = (file: string, text: string) => {
    const withId = text.replaceAll("{id}", id);
    if (file === "sunrise-mod.toml") return withId.replaceAll("{name}", () => tomlString(name));
    if (file === "README.md") return withId.replaceAll("{name}", () => name);
    return withId;
  };
  let manifest = fill("sunrise-mod.toml", FILES[`${kind}/sunrise-mod.toml`]);
  // Not in `new`'s own output: what the form adds to the manifest's empty `description` and `authors` lines.
  const authors = project.authors ?? [];
  if (project.description) manifest = manifest.replace('description = ""\n', () => `description = ${tomlString(project.description!)}\n`);
  const license = project.license ? `license = ${tomlString(project.license)}\n` : "";
  if (authors.length || license) {
    manifest = manifest.replace("authors = []\n", () => `authors = [${authors.map(tomlString).join(", ")}]\n${license}`);
  }
  if (native) manifest += `\n[native]\ngame = ${tomlString(project.game!)}\nsunrise = ${tomlString(project.sunrise!)}\n`;

  const files: ModFile[] = native
    ? [
        { path: "Cargo.toml", text: fill("Cargo.toml", FILES["native/api.toml"]) },
        { path: "src/lib.rs", text: fill("src/lib.rs", FILES["native/lib.rs"]) },
        { path: "sunrise-mod.toml", text: manifest },
        { path: ".gitignore", text: FILES.gitignore },
        { path: "README.md", text: fill("README.md", FILES["native/README.md"]) },
      ]
    : [
        { path: "sunrise-mod.toml", text: manifest },
        ...(
          [
            ["data/{id}/sunrise/block/glowing_amethyst.json", "block"],
            ["assets/{id}/blockstates/glowing_amethyst.json", "blockstate"],
            ["assets/{id}/models/block/glowing_amethyst.json", "model"],
            ["assets/{id}/items/glowing_amethyst.json", "item"],
            ["assets/{id}/lang/en_us.json", "lang"],
            ["data/{id}/loot_table/blocks/glowing_amethyst.json", "loot"],
            ["data/{id}/recipe/glowing_amethyst.json", "recipe"],
            ["data/minecraft/tags/block/mineable/pickaxe.json", "pickaxe"],
          ] as const
        ).map(([path, file]) => ({ path: path.replace("{id}", id), text: fill(path, FILES[`content/${file}.json`]) })),
        { path: ".gitignore", text: FILES.gitignore },
      ];
  files.push({ path: "page.toml", text: FILES["page.toml"] }, { path: "page/.gitkeep", text: "" });
  if (native) files.push({ path: "assets", text: null }, { path: "data", text: null });
  files.push({ path: ".github/workflows/sunrise-release.yml", text: FILES["sunrise-release.yml"] });
  return files;
}
