import { chromium } from "playwright-core";
const mobile = !!process.env.MOBILE;
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
const page = await (await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: mobile, hasTouch: mobile })).newPage();
await page.goto("http://localhost:4321/gallery?shot", { waitUntil: "load", timeout: 90000 });
await page.waitForFunction(() => window.__ouranos, null, { timeout: 60000 });
await page.evaluate(() => window.__ouranos.ready);
for (const v of JSON.parse(process.argv[2])) {
  await page.evaluate(v => (window.__ouranos.render(v), window.__ouranos.render({ ...v, keepShadow: true })), v); // the second draw is an ordinary frame, without the shadow map
  console.log(JSON.stringify(v), await page.evaluate(() => window.__ouranos.info()));
}
await browser.close();
