import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { defineCollection } from "astro:content";

const BASE = "content/docs";

// The player docs and the modding book copy, as written: components/docs-data.ts renders them, so nothing is rendered here.
export const collections = {
  docs: defineCollection({
    loader: {
      name: "docs-markdown",
      async load({ store, generateDigest }) {
        store.clear();
        const files = (await readdir(BASE, { recursive: true })).filter((f) => f.endsWith(".md"));
        for (const file of files) {
          const body = await readFile(join(BASE, file), "utf8");
          store.set({ id: file.replaceAll("\\", "/").replace(/\.md$/, ""), data: {}, body, digest: generateDigest(body) });
        }
      },
    },
  }),
};
