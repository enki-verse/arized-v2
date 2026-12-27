import { chromium } from "playwright-core";
const [,, url, outDir, viewsJson, size = "1440x900"] = process.argv;
const [w, h] = size.split("x").map(Number);
const views = JSON.parse(viewsJson);
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
const mobile = !!process.env.MOBILE;
const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile })).newPage();
const errors = [];
page.on("pageerror", e => errors.push(e.message));
page.on("console", m => { if (m.type() === "error" || m.type() === "warning") errors.push(m.text()); });
await page.goto(url + "/gallery?shot" + (process.env.RAW ? "&raw" : "") + (process.env.Q ?? ""), { waitUntil: "load", timeout: 90000 });
await page.waitForFunction(() => window.__ouranos, null, { timeout: 120000 });
const t0 = Date.now();
await Promise.race([page.evaluate(() => window.__ouranos.ready), page.waitForTimeout(240000)]);
console.log("textures ready in", Date.now() - t0, "ms");
for (const [name, v] of Object.entries(views)) {
  const t = Date.now();
  if (v.pre) await page.evaluate(v.pre);
  await page.evaluate(v => window.__ouranos.render(v), v);
  await page.screenshot({ path: `${outDir}/o-${size}-${name}.jpg`, type: "jpeg", quality: 75, timeout: 560000 });
  console.log(name, Date.now() - t, "ms");
}
if (errors.length) console.log("ERRORS", [...new Set(errors)].slice(0, 10));
await browser.close();
