// Walk the island with real collisions: along every path, into the chapel, and off the edges (which must hold).
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
const p = await b.newPage();
await p.goto("http://localhost:4321/gallery?shot&raw", { waitUntil: "load" });
await p.waitForFunction(() => window.__ouranos, null, { timeout: 60000 }); await p.evaluate(() => window.__ouranos.ready);
const out = await p.evaluate(() => {
  const W = window.__ouranos.walk, res = {}, bad = [];
  const route = (name, pts) => { let at = pts[0]; for (const q of pts.slice(1)) { const r = W(at[0], at[1], q[0], q[1]); if (r[2] > 1.5) bad.push(`${name}: stuck at ${r[0]}, ${r[1]} on the way to ${q}`); at = q; } res[name] = "ok"; };
  route("west headland", [[0, 45], [0, 58], [-9, 61], [-26, 56], [-46, 62], [-66, 70], [-88, 67], [-106, 55], [-110.5, 41]]);
  route("east headland", [[14, -2], [30, -6], [48, -14], [52, -19], [60, -20], [72, -30], [86, -47], [93, -66], [89, -78]]);
  route("west belvedere", [[-14, -2], [-30, -6], [-48, -14], [-52, -15]]);
  const wind = []; for (let z = -13; z >= -50; z -= 3) wind.push([3.5 * Math.sin(z * 0.15), z]);
  route("chapel", [...wind, [0, -50.5], [0, -54], [0, -58.5]]);
  route("rotunda and halls", [[0, 40], [5, 34], [6, 27], [16, 27], [42, 27], [47, 27], [47.5, 18.5], [30, 16]]); route("out of the west hall", [[-6, 27], [-16, 27], [-42, 27], [-47, 27], [-47.5, 18.5], [-30, 16]]);
  // over the bridges and round the second land
  route("chapel bridge and the stairs", [[0, -50.5], [6.6, -53], [6.8, -60], [2, -64.5], [0.42, -70.7], [-7.8, -150.2], [-10.5, -156], [-18.5, -164], [-22, -172], [-29.5, -178], [-34, -183], [-37, -186.5]]);
  route("round the house", [[-34, -183], [-29.5, -192], [-28.6, -204]]); route("behind the house", [[-73, -196], [-71, -206], [-64, -217], [-52, -221]]);
  route("east bridge and the library", [[88.5, -80.5], [89.2, -85], [91.2, -93.5], [95.1, -124], [97, -134], [98, -143], [99, -152], [99, -160], [91, -171], [80, -176], [80, -186], [78, -191], [76, -188]]);
  route("west bridge and the meadows", [[-112, 37], [-117, 34.6], [-120.4, 29.4], [-147.2, -19.8], [-150.4, -25], [-157, -35], [-169, -46]]);
  route("round the headland", [[-176, -52], [-192, -43], [-187, -26], [-172, -20], [-155, -30]]);
  route("round the pines", [[-63, -218.5], [-80, -236], [-102, -216], [-99, -192], [-90, -172]]);
  route("ridge and rim", [[-169, -54], [-158, -78], [-146, -106], [-127, -126], [-118, -131], [-92, -137], [-66, -143], [-34, -148], [-11, -155], [4, -168], [30, -181], [54, -181], [70, -177.5], [79, -176]]);
  route("the clearing south of the hills", [[4, -168], [12, -180], [17, -191]]);
  route("out on the landing stage", [[17, -191], [23.4, -197.6], [27, -196.2], [31, -195.6], [36.4, -195]]);
  // nobody may walk off the second land or over a parapet
  for (const [n, x, z] of [["west", -165, -60], ["ridge", -140, -112], ["hill", -10, -158], ["library", 97, -165]]) for (let a = 0; a < 6.28; a += 0.4) { const r = W(x, z, x + 400 * Math.sin(a), z + 400 * Math.cos(a), 25), h = window.__ouranos.h(r[0], r[1]); if (!Number.isFinite(h) || h < -1) bad.push(`fell from the ${n} at ${r} (${h})`); }
  for (const [x, z] of [[-3.5, -109], [93, -108], [-134, 3]]) for (let a = 0; a < 6.28; a += 0.4) { const r = W(x, z, x + 30 * Math.sin(a), z + 30 * Math.cos(a), 12), h = window.__ouranos.h(r[0], r[1]); if (!Number.isFinite(h) || h < -1) bad.push(`over the parapet at ${r} (${h})`); }
  res.wallOfTheLibrary = W(80, -192, 95, -205, 10); res.wallOfTheHouse = W(-33, -182, -50, -200, 10);
  // from the middle of the land outward in every direction: nobody may leave the island
  let far = 0; for (let a = 0; a < 6.28; a += 0.2) { const r = W(-60 * Math.sin(a) * 0.5, 40, 300 * Math.sin(a), 300 * Math.cos(a), 40); if (!Number.isFinite(r[0]) || (Math.hypot(r[0], r[1]) > 130 && window.__ouranos.h(r[0], r[1]) < -1)) bad.push(`left the island at ${r}`); far = Math.max(far, Math.hypot(r[0], r[1])); }
  const chapelWall = W(0, -50.5, 8, -57, 20); res.wall = chapelWall;
  return { res, far, bad };
});
console.log(JSON.stringify(out, null, 1)); await b.close(); process.exit(out.bad.length ? 1 : 0);
