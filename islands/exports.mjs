// Finds the component exports of a "use client" module and wraps them for the server render (islands/server.tsx).

export const isClientModule = (code) => /^(?:\s|\/\/[^\n]*\n|\/\*[\s\S]*?\*\/)*["']use client["']/.test(code);

const COMPONENT = /^[A-Z][A-Za-z0-9_]*$/;

// The names a module exports as components: functions or consts whose name starts with a capital letter.
export function componentExports(code) {
  const names = new Set();
  for (const m of code.matchAll(/^export\s+(?:async\s+)?function\s+([A-Za-z0-9_$]+)/gm)) if (COMPONENT.test(m[1])) names.add(m[1]);
  for (const m of code.matchAll(/^export\s+const\s+([A-Za-z0-9_$]+)\s*(?::[^=]+)?=/gm)) if (COMPONENT.test(m[1])) names.add(m[1]);
  for (const m of code.matchAll(/^export\s*\{([^}]*)\}\s*;?\s*$/gm)) {
    for (const part of m[1].split(",")) {
      const [local, exported = local] = part.trim().replace(/^type\s+/, "").split(/\s+as\s+/).map((s) => s.trim());
      if (local && !part.trim().startsWith("type ") && COMPONENT.test(exported)) names.add(exported);
    }
  }
  if (/^export\s+default\s+/m.test(code)) names.add("default");
  return [...names];
}

// The server build's copy of a client module: each component export becomes island(id, component); the rest stays as it is.
export function wrapClientModule(code, file) {
  const names = componentExports(code);
  if (!names.length) return null;
  let out = code;
  const tail = [`import { island as __island } from "@/islands/server";`];
  for (const name of names) {
    if (name === "default") {
      const fn = /^export\s+default\s+(async\s+)?function\s+([A-Za-z0-9_$]+)/m.exec(out);
      if (fn) {
        out = out.replace(fn[0], `${fn[1] ?? ""}function ${fn[2]}`);
        tail.push(`export default __island(${JSON.stringify(`${file}#default`)}, ${fn[2]});`);
      } else {
        out = out.replace(/^export\s+default\s+/m, "const __default = ");
        tail.push(`export default __island(${JSON.stringify(`${file}#default`)}, __default);`);
      }
      continue;
    }
    const decl = new RegExp(`^export\\s+((?:async\\s+)?function\\s+${name}\\b|const\\s+${name}\\b)`, "m");
    if (decl.test(out)) {
      out = out.replace(decl, "$1");
    } else {
      out = out.replace(/^export\s*\{([^}]*)\}\s*;?\s*$/gm, (whole, list) => {
        const kept = list
          .split(",")
          .map((p) => p.trim())
          .filter((p) => p && (p.split(/\s+as\s+/).at(-1)?.trim() !== name || p.startsWith("type ")));
        return kept.length ? `export { ${kept.join(", ")} };` : "";
      });
    }
    const local = new RegExp(`(?:^|,|\\{)\\s*([A-Za-z0-9_$]+)\\s+as\\s+${name}\\b`).exec(code)?.[1] ?? name;
    tail.push(`const __island_${name} = __island(${JSON.stringify(`${file}#${name}`)}, ${local});`, `export { __island_${name} as ${name} };`);
  }
  return `${out}\n${tail.join("\n")}\n`;
}
