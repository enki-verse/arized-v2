// The house on the hill as visitors get it: the great room comes when they are near, the doors open by themselves, and The Castle is found. MOBILE=1 for a phone.
import { chromium } from "playwright-core";
const mob = !!process.env.MOBILE, W = mob ? 390 : 640, H = mob ? 844 : 420, tag = mob ? "m" : "d";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
const p = await (await b.newContext({ viewport: { width: W, height: H }, isMobile: mob, hasTouch: mob })).newPage();
const bad = []; p.on("pageerror", (e) => bad.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && /Ouranos/.test(m.text())) bad.push(m.text()); });
const check = (what, ok, more = "") => { console.log(ok ? "ok  " : "BAD ", what, more); if (!ok) bad.push(what); };
const snap = (n) => p.screenshot({ path: `/tmp/o/g-${tag}-${n}.jpg`, type: "jpeg", quality: 80, timeout: 120000 });
const run = (s, draw = false) => p.evaluate(([s, d]) => { const n = Math.round(s / 0.05); for (let i = 0; i < n; i++) window.__ouranos.tick(0.05, d && i === n - 1); return window.__ouranos.look(); }, [s, draw]);
const T = Math.atan2(15.5, 16.5), at = (a, r) => [-50 + Math.sin(a + T) * r, -200 + Math.cos(a + T) * r];
const stand = (a, r, look = 0) => p.evaluate(([x, z, y]) => window.__ouranos.stand(x, z, y), [...at(a, r), a + T + look]); // look 0 is towards the middle of the house
const walk = (from, to, s) => p.evaluate(([f, t, s]) => window.__ouranos.walk(...f, ...t, s), [at(...from), at(...to), s]);
const great = () => p.evaluate(() => window.__ouranos.great()), arrived = async () => { for (let i = 0; i < 120; i++) { await run(0.05); if (await great()) return; await p.waitForTimeout(500); } throw new Error("the great room did not come"); };
await p.goto("http://localhost:4321/gallery?shot&asneeded", { waitUntil: "load" });
await p.waitForFunction(() => window.__ouranos, null, { timeout: 60000 }); await p.waitForFunction(() => !document.getElementById("enter").disabled, null, { timeout: 60000 }); await p.evaluate(() => document.getElementById("enter").click());
await p.evaluate(() => window.__ouranos.ready); await run(0.2);
check("no great room from the first island", !(await great()));
await stand(0, 95); await run(0.2); await p.waitForTimeout(1500); check("nor from the foot of the hill", !(await great()));
await stand(0, 74); await run(0.1); await arrived(); check("it comes on the way up", true);
let r = await walk([0, 26], [0, 10], 6); check("shut doors hold", r[2] > 5, r.join(" "));
await stand(0, 21); await run(2.5, true); await snap("door"); r = await walk([0, 21], [0, 9], 8); check("they open by themselves", r[2] < 1, r.join(" "));
await stand(0, 8.5); await run(0.2, true); await snap("room");
await p.evaluate(([x, z]) => window.__ouranos.stand(x, z, 0), at(-0.2, 13.2)); await run(0.1); // the passage below the castle is not the place
await stand(0, 14); await run(0.1, true); check("nothing to read in the doorway", !(await p.evaluate(() => document.getElementById("bookCall").classList.contains("show"))));
{ const [x, z] = at(5.9, 13.3), [cx, cz] = at(0, 13.05); await p.evaluate((v) => window.__ouranos.stand(...v), [x, z, Math.atan2(x - cx, z - cz)]); } await run(0.1, true); let l = await run(0.05); check("on the balcony, by the castle", (await p.evaluate(() => document.getElementById("bookCall").classList.contains("show") && document.getElementById("bookCallSaid").textContent)), l.pos.join(" ")); await snap("castle");
check("the star is dark", (await p.evaluate(() => window.__ouranos.lit())) === 0);
if (mob) await p.tap("#bookCall"); else await p.keyboard.press("e");
await p.waitForTimeout(700); const said = await p.locator("#ideaText").innerText(); check("the idea opens", /reality tunnel/.test(said) && (await p.evaluate(() => document.getElementById("idea").classList.contains("show"))), said.length); await snap("idea");
if (mob) await p.tap("#ideaClose"); else await p.keyboard.press("Escape"); await run(0.2);
check("and closes", !(await p.evaluate(() => document.getElementById("idea").classList.contains("show")))); check("a point of the star is lit", (await p.evaluate(() => window.__ouranos.lit())) === 1);
// the blackboards in the wings: each can be read, in its own words, without a way out to the website
const wing = (e, u, v) => { const c = Math.cos(0.16), s = Math.sin(0.16), lx = e * (22.2 + u * c - v * s), lz = -2.6 + u * s + v * c; return [-50 + lx * Math.cos(T) + lz * Math.sin(T), -200 - lx * Math.sin(T) + lz * Math.cos(T)]; };
const said7 = [];
for (const [e, u, v, ends, words] of [[1, -4.75, -1.5, 0, /extrinsic appearance/], [1, -0.85, -1.5, 0, /process of extrusion/], [1, 3.05, -1.5, 0, /reality tunnel/], [1, 4, -0.9, 1, /Our higher self/], [-1, 4, -0.9, 1, /everything we consciously experience/], [-1, 3.05, -1.5, 0, /medium of the ground of being/], [-1, -0.85, -1.5, 0, /restructure our theatre/], [-1, -4.75, -1.5, 0, /beauty provides reliable navigation/]]) {
  const from = wing(e, u, v), to = ends ? wing(e, 6, v) : wing(e, u, -3.5); await p.evaluate((a) => window.__ouranos.stand(...a), [...from, Math.atan2(from[0] - to[0], from[1] - to[1])]); await run(0.15, u === -0.85);
  if (u === -0.85) await snap(e > 0 ? "wing-e" : "wing-w");
  const call = await p.locator("#bookCallSaid").textContent(); if (mob) await p.tap("#bookCall"); else await p.keyboard.press("e"); await p.waitForTimeout(80);
  const text = await p.locator("#ideaText").textContent(); check(`board: ${await p.locator("#ideaText h2").textContent()}`, /board/i.test(call) && words.test(text) && !(await p.locator("#ideaText a").count())); said7.push(text);
  if (mob) await p.tap("#ideaClose"); else await p.keyboard.press("Escape"); await run(0.1);
}
{ // the large one on the wall of the great room: read from where a visitor would stand, and nothing left standing in the middle
  const a = (12 / 14) * Math.PI * 2, from = at(a, 8.4), to = at(a, 11); await p.evaluate((a) => window.__ouranos.stand(...a), [...from, Math.atan2(from[0] - to[0], from[1] - to[1])]); await run(0.15, true); await snap("board");
  const call = await p.locator("#bookCallSaid").textContent(); if (mob) await p.tap("#bookCall"); else await p.keyboard.press("e"); await p.waitForTimeout(80);
  check(`board: ${await p.locator("#ideaText h2").textContent()}`, /board/i.test(call) && !said7.includes(await p.locator("#ideaText").textContent()) && !(await p.locator("#ideaText a").count()));
  if (mob) await p.tap("#ideaClose"); else await p.keyboard.press("Escape"); await run(0.1);
}
check("eight different boards, and the whole star is lit", new Set(said7).size === 8 && (await p.evaluate(() => window.__ouranos.lit())) === 7);
await p.evaluate(() => window.__ouranos.stand(80, -186, 0)); await run(0.3, true); await snap("star"); check("the room is put away from the library", !(await great()));
await stand(0, 60); await run(0.1); await arrived(); check("and comes back", true);
// from painting to painting, without walking there
await p.evaluate(() => window.__ouranos.stand(0, 56, 0)); await run(0.2); check("gone again at the arrival", !(await great()));
await p.evaluate(() => window.__ouranos.visit("luna")); await run(20); await p.evaluate(() => window.__ouranos.onward(1)); await run(12); await arrived(); await run(20, true); l = await run(0.1); check("Next leads from the chapel over the bridge to the first shelter", Math.hypot(l.pos[0] + 52.1, l.pos[1] + 149.9) < 4, l.pos.join(" ")); await snap("next");
console.log(bad.length ? `BAD: ${bad.join("; ")}` : "all good"); await b.close(); process.exit(bad.length ? 1 : 0);
