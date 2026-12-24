import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

/** A short mark of what is inside each 3D file, for src/lib/asset.ts. */
const marks = Object.fromEntries(["models", "tex", "light"].flatMap((dir) => readdirSync(new URL(`./public/${dir}/`, import.meta.url)).map((f) =>
  [`/${dir}/${f}`, createHash("sha256").update(readFileSync(new URL(`./public/${dir}/${f}`, import.meta.url))).digest("hex").slice(0, 8)])));

export default defineConfig({
  site: "https://arized.art",
  devToolbar: { enabled: false },
  integrations: [sitemap({ filter: (page) => !/\/(thanks|desk|host|selection)/.test(page) })],
  vite: { define: { __ASSETS__: JSON.stringify(marks) } },
});
