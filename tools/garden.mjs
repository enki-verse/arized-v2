// The garden: every new place reached on foot from the house's foot, with real collisions; then the things that answer the visitor.
//   node tools/garden.mjs [walk|live]     (both, when neither is named)
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 240, height: 160 } }), errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.goto(`http://localhost:${process.env.PORT ?? 4321}/gallery?shot` + (process.env.RAW ? "&raw" : ""), { waitUntil: "load", timeout: 90000 });
await p.waitForFunction(() => window.__ouranos, null, { timeout: 90000 }); await p.evaluate(() => window.__ouranos.ready);
const SPOTS = {
  "shelter by the maze": [-161.6, -42.5], "shelter on the dry ridge": [-150.1, -92.1], "shelter by the long bridge": [-52.4, -147.4], "shelter under the pines": [-99.7, -207.1], "shelter by the pond": [15.6, -183.1],
  "pavilion": [-183, -59.2], "telescope": [19.2, -219.8], "statue": [-150.2, -21.7], "stream": [31.6, -177.4], "frame": [9.5, -62.5], "the maze's pool": [-175, -31.36], "first flower": [-166, -30], "second flower": [-169.1, -36.9],
  "third flower": [-169.1, -25.7], "fourth flower": [-178.3, -30.2], "hooded figure": [-180.7, -40.8], "first bowl": [-179.7, -28], "second bowl": [-183.9, -36.4], "foot of the hill's stairs": [-72.1, -142.4], "head of the hill's stairs": [-55.5, -177.8],
};
const only = process.argv[2], out = only === "live" ? { bad: [] } : await p.evaluate((spots) => {
  const o = window.__ouranos, bad = [], ways = {}; let at = [-34, -148];
  for (const [name, to] of [...Object.entries(spots), ["back again", at]]) {
    const way = o.route(at, to); if (!way) { bad.push(`no way to ${name}`); continue; }
    let q = at, far = 0; for (const n of way) { const r = o.walk(q[0], q[1], n[0], n[1]); far += Math.hypot(n[0] - q[0], n[1] - q[1]); if (r[2] > 1.5) { bad.push(`${name}: stuck at ${r[0]}, ${r[1]} on the way to ${n.map((v) => +v.toFixed(1))}`); break; } q = n; }
    if (Math.hypot(q[0] - to[0], q[1] - to[1]) > 1.6) bad.push(`${name}: the way ends ${Math.hypot(q[0] - to[0], q[1] - to[1]).toFixed(1)} m short`);
    ways[name] = Math.round(far); at = to;
  }
  // down the hill by the stairs, and nobody walks through a hedge or into a pond
  const steps = [[-55.5, -177.8], [-57.6, -172.6], [-61.1, -166.5], [-63.6, -160], [-67, -153.9], [-69.5, -147.3], [-72.1, -142.4]];
  for (const s of [steps, [...steps].reverse()]) s.slice(1).forEach((q, i) => { const r = o.walk(...s[i], ...q); if (r[2] > 1) bad.push(`the hill's stairs: stuck at ${r}`); });
  let through = 0; for (let a = 0; a < 6.28; a += 0.13) { const c = [-175, -33.2], r = o.walk(c[0] + 16 * Math.sin(a), c[1] + 16 * Math.cos(a), c[0] + 2 * Math.sin(a), c[1] + 2 * Math.cos(a), 12); if (r[2] < 1) through++; }
  if (through > 3) bad.push(`${through} straight ways into the middle of the maze`);
  const wet = [[-63.3, -170.2], [-67.2, -164.6], [-69.1, -158.2], [-72.7, -152.4], [-74.8, -146]].filter(([x, z]) => o.walk(x + 6, z, x, z, 6)[2] < 1.6).length; if (wet) bad.push(`${wet} ponds let somebody in`);
  return { bad, ways, through };
}, SPOTS);
const live = only === "walk" ? { bad: [] } : await p.evaluate(async () => {
  const o = window.__ouranos, bad = [], go = (n, dt = 0.05) => { for (let i = 0; i < n; i++) o.tick(dt, false); }, wait = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (i) => document.getElementById(i), took = {}; let since = performance.now(); const at = (n) => { took[n] = Math.round(performance.now() - since); since = performance.now(); };
  // the frame's painting fades in from the one spot, and goes when the visitor steps aside
  o.stand(9.5, -62.5, Math.PI - 2.865); for (let i = 0; i < 12 && o.frame.shown < 0.9; i++) { go(2); await wait(1000); go(70); } if (o.frame.shown < 0.9) bad.push(`the frame stays empty: ${o.frame.shown}`); o.stand(11, -62.8, 0); go(60); if (o.frame.shown > 0.05) bad.push("the painting stays in the frame");
  at("frame"); // the telescope finds the castle
  o.spy.open(); go(2); const say = () => document.querySelector("#scope")?.textContent.replace(/\s+/g, " ").trim(), before = say(); o.spy.look(-9999, -9999); const k = (5.2 * Math.PI / 180) / (Math.min(innerWidth, innerHeight) * 0.86); o.spy.look(0.3 / k, 0.105 / k); go(60); const found = say(); if (!/Floating Castle/.test(found) || /Floating Castle/.test(before)) bad.push(`the telescope: ${before} / ${found}`); o.spy.shut(); go(2);
  at("telescope"); // the lamp
  const lit = () => { o.tick(0.05, true); const c = document.querySelector("canvas"), d = Object.assign(document.createElement("canvas"), { width: 40, height: 30 }), x = d.getContext("2d"); x.drawImage(c, 0, 0, 40, 30); const a = x.getImageData(0, 0, 40, 30).data; let s = 0; for (let i = 0; i < a.length; i += 4) s += a[i] + a[i + 1] + a[i + 2]; return s / 3600; };
  o.stand(83.5, -186.5, 0.75); go(4); const on = lit(); o.far.lamp(); go(80); const off = lit(); o.far.lamp(); go(80); const again = lit(); if (off > on * 0.8 || Math.abs(again - on) > on * 0.1) bad.push(`the lamp: ${on} ${off} ${again}`);
  at("lamp"); // the map: what has been walked past above is on it, and the rest can be asked for
  const outlines = document.querySelectorAll(".place.unseen").length, all = document.querySelectorAll(".place").length; $("mapAll").click(); const left = document.querySelectorAll(".place.unseen").length; if (left) bad.push(`${left} places still outlines`);
  return { bad, took, found, lamp: [on, off, again].map((v) => +v.toFixed(1)), map: { all, outlines, left, said: $("mapFound").textContent } };
});
console.log(JSON.stringify({ ...out, live, errs }, null, 1)); await b.close(); process.exit(out.bad.length + live.bad.length + errs.length ? 1 : 0);
