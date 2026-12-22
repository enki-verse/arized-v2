import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://arized.art",
  devToolbar: { enabled: false },
  integrations: [sitemap({ filter: (page) => !/\/(thanks|numbers|host)/.test(page) })],
});
