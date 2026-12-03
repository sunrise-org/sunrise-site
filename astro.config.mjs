import { fileURLToPath } from "node:url";
import react from "@astrojs/react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";
import { islands } from "./islands/vite-plugin.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
// The only environment the browser code sees, fixed at build time; tokens and secrets never reach it.
const PUBLIC_ENV = Object.fromEntries(["SITE_URL", "GAME_REPO", "GAME_REF"].map((name) => [`process.env.${name}`, JSON.stringify(process.env[name] ?? "")]));

export default defineConfig({
  site: (process.env.SITE_URL || "https://playsunrise.net").replace(/\/+$/, ""),
  output: "static",
  trailingSlash: "never",
  // /docs/install is docs/install.html, so Caddy serves it without a trailing-slash redirect.
  build: { format: "file", inlineStylesheets: "never", concurrency: 1 },
  integrations: [react()],
  devToolbar: { enabled: false },
  prefetch: false,
  markdown: { syntaxHighlight: false },
  vite: {
    plugins: [tailwindcss(), islands({ root })],
    define: PUBLIC_ENV,
    resolve: { alias: { "@": root.replace(/\/$/, "") } },
    // No inline scripts or styles: the CSP allows 'self' only (scripts/caddyfile.mjs).
    build: { assetsInlineLimit: 0 },
  },
});
