import js from "@eslint/js";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";

const node = { process: "readonly", console: "readonly", URL: "readonly", Buffer: "readonly", setTimeout: "readonly", clearTimeout: "readonly", fetch: "readonly", WebSocket: "readonly" };

export default defineConfig([
  globalIgnores(["dist/**", ".astro/**", "node_modules/**", "lib/perf/generated/horizon_perf.js", "src/env.d.ts"]),
  js.configs.recommended,
  ...tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  { rules: { "no-empty": ["error", { allowEmptyCatch: true }], "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", destructuredArrayIgnorePattern: "^_" }] } },
  { files: ["scripts/**", "islands/*.mjs", "*.config.*"], languageOptions: { globals: node } },
  // The Markdown renderer keeps placeholders in control characters, which never occur in the docs.
  { files: ["components/docs-markdown.ts"], rules: { "no-control-regex": "off" } },
]);
