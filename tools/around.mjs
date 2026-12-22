// The running page with real input: hints, map, jump, link to a painting, next, enquiry (sending is faked), tap to walk. MOBILE=1 for a phone.
import { chromium } from "playwright-core";
const mob = !!process.env.MOBILE, W = mob ? 390 : 1000, H = mob ? 844 : 640, tag = mob ? "m" : "d";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
const c = await b.newContext({ viewport: { width: W, height: H }, isMobile: mob, hasTouch: mob }), p = await c.newPage();
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
let posted = null; await p.route("**/gallery", (r) => { if (r.request().method() === "POST") { posted = r.request().postData(); return r.fulfill({ status: 200, body: "ok" }); } return r.continue(); });
const snap = (n) => p.screenshot({ path: `/tmp/o/a-${tag}-${n}.jpg`, type: "jpeg", quality: 80 });
const KEYS = { "#mapBtn": "m", "#tourBtn": "t" }; // on a computer the mouse is looking around, so these two are keys
const press = (s) => mob ? p.tap(s) : KEYS[s] ? p.keyboard.press(KEYS[s]) : p.click(s);
await p.goto("http://localhost:4321/gallery?shot" + (process.env.RAW ? "&raw" : ""), { waitUntil: "load" });
await p.waitForFunction(() => window.__ouranos); await Promise.race([p.evaluate(() => window.__ouranos.ready), p.waitForTimeout(30000)]);
const run = (s, draw = true) => p.evaluate(([s, d]) => { const n = Math.round(s / 0.05); for (let i = 0; i < n; i++) window.__ouranos.tick(0.05, d && i === n - 1); return window.__ouranos.look(); }, [s, draw]);
await p.waitForFunction(() => !document.getElementById("enter").disabled, null, { timeout: 20000 });
await p.evaluate(() => document.getElementById("enter").click()); await p.waitForTimeout(300); await run(0.5); await p.waitForTimeout(800); await run(0.1); await p.waitForTimeout(500);
console.log("hint:", await p.textContent("#tip")); await snap("hint");
if (mob) { const at = (await run(0.1)).pos; await p.touchscreen.tap(W * 0.5, H * 0.72); await p.waitForTimeout(100); await run(0.4); await snap("tap"); console.log("tapped the ground:", at, "to", (await run(4)).pos); }
await press("#mapBtn"); await p.waitForTimeout(1200); await snap("map");
await press(".place:has-text('East gallery')"); await p.waitForTimeout(900); await run(0.2); await p.waitForTimeout(400); await snap("jump"); console.log("jumped:", (await run(0.1)).pos);
await press("#tourBtn"); let l = await run(6); await p.waitForTimeout(400); console.log("tour:", l.work); await snap("tour");
l = await run(12); console.log("moved on by itself:", l.work);
await press("#lNext"); l = await run(5); console.log("next:", l.work);
await press("#lAsk"); await p.waitForTimeout(300); await p.fill("#askName", "mta test"); await p.fill("#ask [type=email]", "test@example.com"); await snap("ask");
console.log("tour waits:", (await run(15)).work === l.work); await press("#askSend"); await p.waitForTimeout(500); console.log(await p.textContent("#askSaid"), decodeURIComponent(posted ?? "nothing").slice(0, 160)); await press("#askClose");
await p.goBack(); await p.waitForTimeout(300); console.log("back:", (await run(2)).on, p.url().split("/").pop());
await p.goto("about:blank"); await p.goto("http://localhost:4321/gallery?shot" + (process.env.RAW ? "&raw" : "") + "#temple"); await p.waitForFunction(() => window.__ouranos); await p.waitForFunction(() => !document.getElementById("enter").disabled, null, { timeout: 60000 });
await p.evaluate(() => document.getElementById("enter").click()); await p.waitForTimeout(300); console.log("from a link:", (await run(3)).work); await p.goBack(); await p.waitForTimeout(300); console.log("stepped back:", JSON.stringify(await run(2)));
console.log("errors", errs); await b.close();
