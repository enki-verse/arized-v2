// A live opening with a host and a guest in two real pages. Needs `npx wrangler dev -c live/wrangler.jsonc --port 8799 --var HOST_KEY:test-host --var ORIGINS:http://localhost:4321`.
import { chromium } from "playwright-core";
const U = "http://localhost:8799";
const { code } = await (await fetch(U + "/openings", { method: "POST", headers: { Origin: "http://localhost:4321", "x-key": "test-host", "content-type": "application/json" }, body: JSON.stringify({ title: "Solstice opening", start: Date.now() }) })).json();
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] }), errs = [];
const visitor = async (host) => {
  const p = await (await b.newContext({ viewport: { width: 1000, height: 640 } })).newPage(); p.on("pageerror", (e) => errs.push(e.message));
  if (host) await p.addInitScript(() => sessionStorage.setItem("ouranos-host", "test-host"));
  await p.goto(`http://localhost:4321/gallery?shot&live=${encodeURIComponent(U)}&opening=${code}${host ? "&host" : ""}`); await p.waitForFunction(() => window.__ouranos); await Promise.race([p.evaluate(() => window.__ouranos.ready), p.waitForTimeout(25000)]);
  await p.waitForFunction(() => !document.getElementById("enter").disabled); await p.evaluate(() => document.getElementById("enter").click()); await p.waitForTimeout(800); return p;
};
const [h, g] = await Promise.all([visitor(true), visitor(false)]);
const run = (p, s) => p.evaluate(async (s) => { for (let i = 0; i < s / 0.05; i++) { window.__ouranos.tick(0.05, false); await new Promise((r) => setTimeout(r, 12)); } window.__ouranos.tick(0.05, true); return { ...window.__ouranos.opening(), at: window.__ouranos.look().pos, work: window.__ouranos.look().work }; }, s);
const both = async (s) => Promise.all([run(h, s), run(g, s)]), show = (n, [a, c]) => console.log(n, "\n  host ", JSON.stringify(a), "\n  guest", JSON.stringify(c));
const snap = (p, n) => p.screenshot({ path: `/tmp/o/op-${n}.jpg`, type: "jpeg", quality: 85 });
show("arrived", await both(3));
await h.keyboard.down("w"); await both(9); await h.keyboard.up("w"); show("host walked ahead", await both(6)); await snap(g, "guest-follows"); await h.evaluate(() => window.__ouranos.turn(3.1)); await run(h, 0.2); await snap(h, "host-sees-guest");
await h.evaluate(() => window.__ouranos.visit("temple")); show("host looks at Temple", await both(12));
await h.mouse.move(520, 250); await h.waitForTimeout(200); await h.mouse.move(540, 260); await both(1); console.log("spot on the guest's painting:", (await run(g, 0.1)).spot); await snap(g, "guest-sees-spot"); await snap(h, "host");
await h.keyboard.press("Escape"); show("host steps back", await both(4)); await snap(g, "guest-beside-host");
await g.keyboard.down("s"); await both(2); await g.keyboard.up("s"); console.log("guest walks alone:", (await run(g, 0.2)).with); await h.evaluate(() => window.__ouranos.visit("rolling")); console.log("not pulled along:", (await both(5))[1].work ?? "nothing open");
await g.evaluate(() => document.getElementById("liveStay").click()); console.log("rejoined:", (await both(6))[1].work);
await h.evaluate(() => { const e = document.getElementById("liveEnd"); e.click(); e.click(); }); await g.waitForTimeout(600); console.log("ended:", (await run(g, 0.2)).said);
console.log("errors", errs); await b.close();
