// Finding the way: every place reachable from every other, the whole tour, next and previous, and the map picture (MAP=1).
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";
const mob = !!process.env.MOBILE, W = mob ? 390 : 1280, H = mob ? 844 : 800;
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
const p = await (await b.newContext({ viewport: { width: W, height: H }, isMobile: mob, hasTouch: mob })).newPage();
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.goto("http://localhost:4321/gallery?shot" + (process.env.RAW ? "&raw" : ""), { waitUntil: "load" });
await p.waitForFunction(() => window.__ouranos); await Promise.race([p.evaluate(() => window.__ouranos.ready), p.waitForTimeout(process.env.MAP ? 100000 : 40000)]);
if (process.env.MAP) {
  await p.setViewportSize({ width: 1000, height: 1000 }); await p.waitForTimeout(800);
  await p.evaluate(() => { window.__ouranos.map(); document.querySelectorAll("body > :not(canvas), .ui, #start").forEach((e) => { if (!e.querySelector?.("canvas")) e.style.visibility = "hidden"; }); });
  writeFileSync("/tmp/o/map.png", Buffer.from((await p.evaluate(() => document.querySelector("canvas").toDataURL("image/png"))).split(",")[1], "base64"));
  await b.close(); process.exit();
}
const spots = { arrival: [0, 56], court: [0, 37], rotunda: [0, 6], eastEnd: [42, 27], eastRoom2: [24, 27.4], westEnd: [-42, 27], chapel: [0, -57], westTholos: [-57, -15], eastTholos: [57, -15], westLook: [-108, 37.5], eastLook: [86, -80], behind: [0, -20], houseDoor: [-35.6, -184.8], greatRoom: [-47, -203], balcony: [-61.5, -206.6], eastSteps: [52, 27], westSteps: [-55.6, 27], library: [80, -186], westMeadows: [-166, -51], ridge: [-146, -106], northPath: [18, -217] };
console.log("no way:", await p.evaluate((s) => { const k = Object.keys(s), bad = []; for (const a of k) for (const c of k) if (a < c) { const r = window.__ouranos.route(s[a], s[c]); if (!r) bad.push(a + " > " + c); } return bad; }, spots));
console.log("cut off:", JSON.stringify((await p.evaluate(() => window.__ouranos.islands())).slice(1).map((s) => s.map((q) => q.map((v) => +v.toFixed(1))))));
const stops = await p.evaluate(() => window.__ouranos.stops());
console.log("works", stops.all.length, "tour", stops.tour.length);
// neighbours in the order should be neighbours on the wall: anything further apart than this is a walk to another place
console.log("apart:", stops.at.slice(1).map((q, i) => [Math.hypot(q[0] - stops.at[i][0], q[2] - stops.at[i][2]), stops.all[i], stops.all[i + 1]]).filter(([d]) => d > 5).map(([d, a, c]) => `${d.toFixed(1)} m ${a} > ${c}`).join("\n       "));
// every step of the tour, then next all the way round: where it lands, how long it takes, how fast it turns
const run = (kind, n) => p.evaluate(([kind, n]) => {
  const o = window.__ouranos, out = [];
  if (kind === "tour") o.tour(); else o.visit(o.stops().all[0]);
  for (let i = 0; i < n; i++) {
    let t = 0, turn = 0, last = o.look().yaw; const from = o.look().pos;
    if (i) o.onward(1);
    while (o.look().travelling && t < 30) { o.tick(0.05, false); t += 0.05; const y = o.look().yaw; if (y !== undefined) { turn = Math.max(turn, Math.abs(Math.atan2(Math.sin(y - last), Math.cos(y - last))) / 0.05); last = y; } }
    const l = o.look(); out.push([l.work, +t.toFixed(1), +turn.toFixed(1), from.join(","), l.pos.join(",")]);
  }
  return out;
}, [kind, n]);
const show = (r) => r.map((x) => x.join("  ")).join("\n");
if (process.argv[2] === "ways") { await b.close(); process.exit(); }
if (process.argv[2] !== "all") console.log(show(await run("tour", stops.tour.length)));
else console.log(show(await run("all", stops.all.length)));
await p.evaluate(() => window.__ouranos.tick(0.05, true)); await p.screenshot({ path: `/tmp/o/nav-${mob ? "m" : "d"}.jpg`, type: "jpeg", quality: 80, timeout: 120000 });
console.log("errors", errs); await b.close();
