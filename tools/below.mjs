// Round four and five: the caverns, the glasshouse and the courtyard reached on foot with real collisions, a step before each of their
// seventeen paintings; nobody walks off the balcony; the evening; the library, always lit; and, with MOBILE=1, a phone that builds
// the caverns only as somebody comes near, and keeps the two that stand in the open.
//   node --import tsx tools/below.mjs        (MOBILE=1 for the phone)
import { chromium } from "playwright-core";
import { OUTSIDE } from "../src/scripts/ouranos/garden-map.ts";
import { CAVE_FROM, OPEN_PLACES } from "../src/lib/wall.ts";
import { outOfCave, outOfGlass, outOfCourt, stairMid } from "../src/scripts/ouranos/below-map.ts";
const mobile = !!process.env.MOBILE;
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
const p = await (await b.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 240, height: 160 }, isMobile: mobile, hasTouch: mobile })).newPage(), errs = [];
p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (/Shader Error|missing/.test(m.text())) errs.push(m.text().slice(0, 300)); });
await p.addInitScript(() => localStorage.setItem("ouranos-found", "ground castle magician theatre avatars transformation imagination")); // once lit the whole star
await p.goto(`http://localhost:${process.env.PORT ?? 4321}/gallery?shot${mobile ? "&asneeded" : ""}`, { waitUntil: "load", timeout: 90000 });
await p.waitForFunction(() => window.__ouranos, null, { timeout: 90000 }); await p.evaluate(() => window.__ouranos.ready);
const r1 = (v) => +v.toFixed(2), pt = ([x, z]) => [r1(x), r1(z)];
// the places to walk to, and a step in front of each painting hung below (the last of the outdoor spots)
const hung = OUTSIDE.slice(-(OPEN_PLACES - CAVE_FROM)).map((h, i) => [`painting ${i + 1}`, [r1(h.x), r1(h.z), r1(h.turn)]]); // looked at from somewhere in front: see below
const SPOTS = [["caverns' doorway", pt(outOfCave(0, -2.2))], ["landing", pt(outOfCave(0.4, 1.8))], ["foot of the stair", pt(outOfCave(13.6, stairMid(13.6)))], ["hall", pt(outOfCave(19.3, 5))], ["balcony", pt(outOfCave(19.5, 9.8))],
  ...hung.slice(0, 8), hung.at(-1), ["glasshouse door", pt(outOfGlass(0, 7.8))], ["glasshouse aisle", pt(outOfGlass(0, 0))], ...hung.slice(8, -1), ["courtyard gate", pt(outOfCourt(0, 4))], ["by the old tree", pt(outOfCourt(-2.2, 1.6))], ["by the fire", pt(outOfCourt(3.95, 0.2))]];
const edge = { from: pt(outOfCave(19.5, 9.6)), to: pt(outOfCave(19.5, 16)) }; // straight out over the balcony's rail
const out = mobile ? { bad: [] } : await p.evaluate(({ spots, edge }) => {
  const o = window.__ouranos, bad = [], ways = {}; let at = [-34, -148];
  for (let [name, to] of [...spots, ["back again", at]]) {
    let way = null;
    if (to.length === 3) { const [x, z, turn] = to; for (const d of [1.6, 1.2, 0.9]) { for (const a of [0, 0.35, -0.35, 0.7, -0.7]) { const q = [x + Math.sin(turn + a) * d, z + Math.cos(turn + a) * d]; if ((way = o.route(at, q))) { to = q; break; } } if (way) break; } if (!way) to = [x, z]; } // a painting: a step or so before it
    else way = o.route(at, to);
    if (!way) { bad.push(`no way to ${name}`); continue; }
    let q = at, far = 0; for (const n of way) { const r = o.walk(q[0], q[1], n[0], n[1]); far += Math.hypot(n[0] - q[0], n[1] - q[1]); if (r[2] > 1.5) { bad.push(`${name}: stuck at ${r[0].toFixed(1)}, ${r[1].toFixed(1)}`); break; } q = n; }
    if (Math.hypot(q[0] - to[0], q[1] - to[1]) > 1.6) bad.push(`${name}: the way ends ${Math.hypot(q[0] - to[0], q[1] - to[1]).toFixed(1)} m short`);
    ways[name] = Math.round(far); at = to;
  }
  const over = o.walk(...edge.from, ...edge.to); if (over[2] < 3) bad.push(`somebody walks off the balcony: ${over}`);
  return { bad, ways, over: over.map((v) => +v.toFixed(1)) };
}, { spots: SPOTS, edge });
const live = mobile ? { bad: [] } : await p.evaluate(async () => {
  const o = window.__ouranos, bad = [], go = (n, dt = 0.05) => { for (let i = 0; i < n; i++) o.tick(dt, false); };
  const lit = () => { o.tick(0.05, true); const c = document.querySelector("canvas"), d = Object.assign(document.createElement("canvas"), { width: 40, height: 30 }), x = d.getContext("2d"); x.drawImage(c, 0, 0, 40, 30); const a = x.getImageData(0, 0, 40, 30).data; let s = 0; for (let i = 0; i < a.length; i += 4) s += a[i] + a[i + 1] + a[i + 2]; return s / 3600; };
  for (const n of ["caverns", "glasshouse", "courtyard"]) if (!o.below.built(n)) bad.push(`${n} not built`);
  // the evening: darker, and back again
  o.stand(60, -200, 1.2); go(4); const day = lit(); o.evening(true); go(60); const eve = lit(); o.evening(false); go(60); const back = lit();
  if (!(eve < day * 0.85) || Math.abs(back - day) > day * 0.1) bad.push(`the evening: ${day} ${eve} ${back}`);
  // the library stays lit for everybody, also for somebody who once lit the whole star that used to be there
  o.stand(80, -186, Math.PI); go(4, 0.1); const first = lit(); go(160, 0.1); const later = lit();
  if (!(later > first * 0.9) || first < 15) bad.push(`the library grows dark: ${first} ${later}`);
  return { bad, light: [day, eve, back].map((v) => +v.toFixed(1)), library: [first, later].map((v) => +v.toFixed(1)) };
});
const phone = !mobile ? { bad: [] } : await p.evaluate(async () => {
  const o = window.__ouranos, bad = [], go = (n, dt = 0.05) => { for (let i = 0; i < n; i++) o.tick(dt, false); }, wait = (ms) => new Promise((r) => setTimeout(r, ms)), built = () => ["caverns", "glasshouse", "courtyard"].filter((n) => o.below.built(n));
  o.stand(0, 20, 0); go(4); await wait(2000); go(4); const home = built(), open = "glasshouse,courtyard"; if (`${home}` !== open) bad.push(`from far away only the two in the open should stand, but: ${home}`); // what can be seen across the meadow is always there; the caverns are not
  const before = o.weigh ? (await o.weigh()) : null;
  o.stand(104, -150, 1.57); for (let i = 0; i < 60 && !o.below.built("glasshouse"); i++) { go(2); await wait(500); } const near = built(); if (!near.includes("glasshouse")) bad.push("the glasshouse is not built close by");
  const with_ = o.weigh ? (await o.weigh()) : null;
  o.stand(0, 20, 0); go(4); await wait(300); go(4); const after = built(); if (`${after}` !== open) bad.push(`after leaving: ${after}`);
  o.stand(-103, -124, 0); for (let i = 0; i < 60 && !o.below.built("caverns"); i++) { go(2); await wait(500); } if (!o.below.built("caverns")) bad.push("the caverns are not built close by");
  o.stand(0, 20, 0); go(4); await wait(300); go(4); if (`${built()}` !== open) bad.push(`after leaving the caverns: ${built()}`);
  return { bad, home, near, after, weight: { before, with: with_ } };
});
const all = [...out.bad, ...live.bad, ...phone.bad];
console.log(JSON.stringify({ ...out, ...live, ...phone, bad: all, errs }, null, 1)); await b.close(); process.exit(all.length + errs.length ? 1 : 0);
