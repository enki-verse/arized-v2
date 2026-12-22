// How long a visitor waits on a slow connection (default 8 Mbit/s, phone): when the island can be entered, when the paintings are up, when the finest trees arrive.
import { chromium } from "playwright-core";
const mbit = +(process.argv[2] ?? 8), url = process.argv[3] ?? "http://localhost:4322/gallery";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
const p = await (await b.newContext({ viewport: { width: 195, height: 300 }, isMobile: true, hasTouch: true })).newPage();
const cdp = await p.context().newCDPSession(p), errs = [];
p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (/Ouranos/.test(m.text())) errs.push(m.text()); });
await cdp.send("Network.enable"); await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 60, downloadThroughput: (mbit * 1e6) / 8, uploadThroughput: 1e6 });
const t0 = Date.now(), at = () => ((Date.now() - t0) / 1000).toFixed(1) + " s"; let trees = 0, fine = 0, bytes = 0;
p.on("requestfinished", async (r) => { const u = r.url(); try { bytes += (await r.sizes()).responseBodySize; } catch {} if (/scan-(olive|fig|pine|laurel)\.glb/.test(u) && ++trees === 4) console.log("trees down", at()); if (/-hi\.glb/.test(u) && ++fine === 4) console.log("finest trees down", at()); });
await p.goto(url, { waitUntil: "commit" });
await p.waitForFunction(() => !document.getElementById("enter")?.disabled, null, { timeout: 90000, polling: 100 });
console.log("can enter", at(), (bytes / 1e6).toFixed(1) + " MB so far");
while (fine < 4 && Date.now() - t0 < 55000) await p.waitForTimeout(200);
console.log("total", (bytes / 1e6).toFixed(1) + " MB", "errors", errs); await b.close();
