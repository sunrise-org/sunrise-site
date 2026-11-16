import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { componentExports, isClientModule, wrapClientModule } from "./exports.mjs";

// Two registries: the site's client components, and the perf viewer's (whose CSS modules only its pages load).
const VIRTUAL = { "virtual:sunrise-islands": "site", "virtual:sunrise-islands/perf": "perf" };
const SOURCES = ["components", "perf", "lib"];

const files = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return e.name === "node_modules" ? [] : files(path);
    return /\.(tsx|ts)$/.test(e.name) && !/\.test\.ts$/.test(e.name) ? [path] : [];
  });

const idOf = (root, path) => relative(root, path).replace(/\.(tsx|ts)$/, "");

// Every client component's lazy import, keyed by the island id the server writes into data-c.
export function islandRegistry(root, part) {
  const lines = [];
  for (const dir of SOURCES.filter((d) => (part === "perf" ? d === "perf" : d !== "perf"))) {
    for (const path of files(join(root, dir))) {
      const code = readFileSync(path, "utf8");
      if (!isClientModule(code)) continue;
      const id = idOf(root, path);
      for (const name of componentExports(code)) {
        lines.push(`  ${JSON.stringify(`${id}#${name}`)}: () => import(${JSON.stringify(path)}).then((m) => m[${JSON.stringify(name)}]),`);
      }
    }
  }
  return `export default {\n${lines.join("\n")}\n};\n`;
}

export function islands({ root }) {
  return {
    name: "sunrise-islands",
    enforce: "pre",
    resolveId(id) {
      return id in VIRTUAL ? `\0${id}` : null;
    },
    load(id) {
      const part = id.startsWith("\0") ? VIRTUAL[id.slice(1)] : undefined;
      return part ? islandRegistry(root, part) : null;
    },
    transform(code, id, options) {
      if (!options?.ssr || !/\.(tsx|ts)$/.test(id) || id.includes("node_modules") || !isClientModule(code)) return null;
      const path = id.split("?")[0];
      if (!SOURCES.some((dir) => path.startsWith(join(root, dir)))) return null;
      return wrapClientModule(code, idOf(root, path));
    },
  };
}
