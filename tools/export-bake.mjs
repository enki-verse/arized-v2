// Send the island's buildings to Blender: writes scene.glb and planted.json for blender/bake.py.
//   node export-bake.mjs [out folder, default /tmp/bake]      (the dev server must be running)
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
const out = process.argv[2] ?? "/tmp/bake";
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 320, height: 200 } });
await page.goto("http://localhost:4321/gallery?shot&raw", { waitUntil: "load", timeout: 90000 });
await page.waitForFunction(() => window.__ouranos, null, { timeout: 120000 });
const [download, planted] = await Promise.all([
  page.waitForEvent("download", { timeout: 300000 }),
  page.evaluate(async () => {
    await window.__ouranos.ready; // the second land is built after the first
    const { glb, planted } = await window.__ouranos.bake();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([glb])); a.download = "scene.glb"; a.click();
    return planted;
  }),
]);
await download.saveAs(`${out}/scene.glb`);
writeFileSync(`${out}/planted.json`, JSON.stringify(planted));
console.log("wrote", out, Object.entries(planted).map(([k, v]) => `${k} ${v.length}`).join(", "));
await browser.close();
