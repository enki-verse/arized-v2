// Look closely at paintings with real clicks, taps, wheel, Esc and Back. MOBILE=1 for a phone.
import { chromium } from "playwright-core";
const mob = !!process.env.MOBILE, W = mob ? 390 : 1440, H = mob ? 844 : 900;
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
const p = await (await b.newContext({ viewport: { width: W, height: H }, isMobile: mob, hasTouch: mob })).newPage();
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.goto("http://localhost:4321/gallery?shot", { waitUntil: "load" });
await p.waitForFunction(() => window.__ouranos); await Promise.race([p.evaluate(() => window.__ouranos.ready), p.waitForTimeout(40000)]);
const page = JSON.parse(await p.evaluate(() => document.getElementById("works").textContent)), full = (v) => (Array.isArray(v) ? v.map(full) : page.works[v]);
const data = { rotunda: full(page.plan.rotunda), chapel: full(page.plan.chapel), halls: page.plan.halls.map((h) => ({ end: full(h.end), ahead: full(h.ahead), walls: h.walls.map((w) => ({ set: full(w.set) })) })) };
const ids = (process.argv[2] ?? "").split(",").filter(Boolean);
const all = [...data.rotunda, ...data.halls.flatMap((h) => [h.end, ...h.ahead, ...h.walls.flatMap((w) => w.set)]), data.chapel].filter(Boolean), small = [...all].sort((a, c) => a.w * a.h - c.w * c.h)[0];
const list = { rotunda: data.rotunda[3], hall: data.halls[0].ahead[1], small, wide: [...all].sort((a, c) => c.w / c.h - a.w / a.h)[0] };
const only = process.argv[2] || "rotunda", w = list[only];
await p.evaluate((o) => window.__ouranos.render(o), { x: 0, z: 0, t: 40 });
const st = await p.evaluate((id) => window.__ouranos.close(id), w.id);
await p.waitForTimeout(2500);
const shot = async (n) => { const s = await p.evaluate(() => { for (let i = 0; i < 30; i++) window.__ouranos.tick(0.05, i === 29); return window.__ouranos.look(); }); await p.screenshot({ path: `/tmp/o/l-${mob ? "m" : "d"}-${only}-${n}.jpg`, type: "jpeg", quality: 80 }); return s; };
console.log(only, w.w, w.h, JSON.stringify(await shot(1)));
if (mob) {
  // two fingers spreading, then closing again
  const cdp = await p.context().newCDPSession(p), pts = (g) => [{ x: W / 2 - g, y: 380, id: 0 }, { x: W / 2 + g, y: 380, id: 1 }];
  const pinch = async (from, to) => { await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pts(from) }); for (let i = 1; i <= 6; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pts(from + ((to - from) * i) / 6) }); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await p.waitForTimeout(150); };
  await pinch(40, 120); console.log("pinched out", JSON.stringify(await shot("pinch"))); await pinch(150, 40); console.log("pinched in", JSON.stringify(await shot("in")));
}
if (mob) await p.touchscreen.tap(W * 0.5, H * 0.45); else { await p.mouse.move(W * 0.52, H * 0.45); await p.mouse.wheel(0, -700); }
await p.waitForTimeout(200);
console.log(JSON.stringify(await shot(2)));
if (!mob) { await p.mouse.down(); await p.mouse.move(W * 0.3, H * 0.4, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(100); console.log("dragged", JSON.stringify(await shot(3))); await p.keyboard.press("Escape"); }
else { await p.touchscreen.tap(W * 0.5, H * 0.45); await p.waitForTimeout(100); console.log("tapped out", JSON.stringify(await shot(3))); await p.touchscreen.tap(W * 0.5, 40 + 30); }
await p.waitForTimeout(100);
console.log("closed", JSON.stringify(await shot(4)));
console.log("errors", errs); await b.close();
