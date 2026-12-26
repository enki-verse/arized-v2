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
  const end = (s) => [[36.5, 27], [38.6, 29.5], [41.4, 28.8], [44, 27], [46.2, 27], [s > 0 ? 50 : 54, 27], [s > 0 ? 52 : 55.6, 27], [46.2, 27], [46.4, 23.6], [47.5, 18.5], [30, 16]].map(([x, z]) => [s * x, z]);
  route("rotunda and halls", [[0, 40], [5, 34], [6, 27], [16, 27], ...end(1)]); route("out of the west hall", [[-6, 27], [-16, 27], ...end(-1)]);
  // over the bridges and round the second land
  route("chapel bridge and the stairs", [[0, -50.5], [6.6, -53], [6.8, -60], [2, -64.5], [0.42, -70.7], [-7.8, -150.2], [-10.5, -156], [-18.5, -164], [-22, -172], [-29.5, -178], [-34, -183], [-37, -186.5]]);
  route("round the house", [[-34, -183], [-29.5, -192], [-28.6, -204]]); route("behind the house", [[-73, -196], [-71, -206], [-64, -217], [-52, -221]]);
  route("east bridge and the library", [[88.5, -80.5], [89.2, -85], [91.2, -93.5], [95.1, -124], [97, -134], [98, -143], [99, -152], [99, -160], [91, -171], [80, -176], [80, -186], [78, -191], [76, -188]]);
  route("west bridge and the meadows", [[-112, 37], [-117, 34.6], [-120.4, 29.4], [-147.2, -19.8], [-150.4, -25], [-157, -35], [-169, -46]]);
  route("round the headland", [[-176, -52], [-192, -43], [-187, -26], [-172, -20], [-155, -30]]);
  route("round the pines", [[-63, -218.5], [-80, -236], [-102, -216], [-99, -192], [-90, -172]]);
  route("ridge and rim", [[-169, -54], [-158, -78], [-146, -106], [-127, -126], [-118, -131], [-92, -137], [-66, -143], [-34, -148], [-11, -155], [4, -168], [30, -181], [54, -181], [70, -177.5], [79, -176]]);
  route("the clearing south of the hills", [[4, -168], [12, -180], [17, -191]]);
  route("out on the landing stage", [[17, -191], [23.4, -197.6], [25.6, -197], [29.6, -196.2], [34.2, -195.6]]);
  route("round the pond and past the willow", [[70, -178], [66.5, -196], [57, -207], [42, -209.6], [18, -217], [-8, -214]]);
  // the house on the hill: shut at first, then in, up the stair, right round the balcony and back down
  const T = Math.atan2(15.5, 16.5), H = (a, r) => [-50 + Math.sin(a + T) * r, -200 + Math.cos(a + T) * r], up = Array.from({ length: 54 }, (_, i) => H(0.52 + i * 0.1, 13.3));
  { const r = W(...H(0, 20), ...H(0, 10), 8); if (r[2] < 6) bad.push("the shut door let somebody in"); res.shutDoor = r; W(...H(0, 20), ...H(0, 19), 1); for (let i = 0; i < 60; i++) window.__ouranos.tick(0.05, false); }
  { const r = W(...H(0, 20), ...H(0, 10), 8); if (r[2] > 1) bad.push("the door did not open"); }
  route("into the great room", [H(0, 20), H(0, 17), H(0, 13), H(0, 9), H(0.6, 4), H(2, 3.5), H(4, 9), H(0.449, 9.6), H(0.449, 13.3)]);
  route("up to the balcony", up); res.balcony = window.__ouranos.h(...H(5.8, 13.3)); route("and down again", [...up].reverse());
  for (const [r0, n] of [[3, 16], [13.3, 40]]) for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; if (r0 > 10 && (a < 0.6 || a > 6)) continue; const q = H(a, r0), r = W(...q, ...H(a, 40), 6), d = Math.hypot(r[0] + 50, r[1] + 200); if (d > 15 && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > 0.2) bad.push(`through the wall of the house at ${r}`); if (r0 > 10) { const k = W(...q, -50, -200, 6), e = Math.hypot(k[0] + 50, k[1] + 200); if (e < 12) bad.push(`over the rail of the balcony at ${k}`); } }
  // the wings: in from the terrace, past the boards, round the table and out again; no way through their walls from either side
  const G = (e, u, v) => { const c = Math.cos(0.16), s = Math.sin(0.16), lx = e * (22.2 + u * c - v * s), lz = -2.6 + u * s + v * c; return [-50 + lx * Math.cos(T) + lz * Math.sin(T), -200 - lx * Math.sin(T) + lz * Math.cos(T)]; };
  for (const e of [-1, 1]) {
    route(e < 0 ? "west wing" : "east wing", [H(0, 20.3), H(e * 0.6, 19), G(e, -2.7, 5.1), G(e, -2.7, 2.6), G(e, -4.6, -1.9), G(e, -0.8, -1.9), G(e, 3, -1.9), G(e, 4.9, -0.9), G(e, 4.9, 2.4), G(e, 0.5, 2.4), G(e, -2.7, 2.6), G(e, -2.7, 5.1)]);
    const inside = window.__ouranos.h(...G(e, 3, -1.9)); if (Math.abs(inside - 24.85) > 0.02) bad.push(`the floor of a wing is at ${inside}`);
    for (let a = 0; a < 6.28; a += 0.3) { const q = G(e, 0.5, 2.2), r = W(...q, q[0] + 30 * Math.sin(a), q[1] + 30 * Math.cos(a), 6), h = window.__ouranos.h(r[0], r[1]); if (h < 24.8 && Math.hypot(r[0] - G(e, -2.7, 5)[0], r[1] - G(e, -2.7, 5)[1]) > 14) bad.push(`through the wall of a wing at ${r}`); }
    for (const [u, v] of [[10, 0], [2, 9], [2, -9], [-4, -9]]) { const r = W(...G(e, u, v), ...G(e, 1, 0), 6), c = G(e, 1, 0); if (Math.hypot(r[0] - c[0], r[1] - c[1]) < 2) bad.push(`into a wing from ${u}, ${v}`); }
  }
  // staggering about by the posts at the ends of the bridges, slow and fast, with few and many frames
  for (const [x, z] of [[-7.77, -149.76], [-10.5, -156], [0.42, -70.7], [91.2, -93.5], [95.1, -123.6], [-120, 30], [-147.5, -20.4]]) for (const [run, dt] of [[true, 0.05], [false, 0.02]]) { const f = window.__ouranos.wander(x, z, 90, 7 + x + dt * 100, dt, run); if (f.length) bad.push(`fell near ${x}, ${z}: ${JSON.stringify(f[0])}`); }
  // nobody may walk off the second land or over a parapet
  for (const [n, x, z] of [["west", -165, -60], ["ridge", -140, -112], ["hill", -10, -158], ["library", 97, -165]]) for (let a = 0; a < 6.28; a += 0.4) { const r = W(x, z, x + 400 * Math.sin(a), z + 400 * Math.cos(a), 25), h = window.__ouranos.h(r[0], r[1]); if (!Number.isFinite(h) || h < -1) bad.push(`fell from the ${n} at ${r} (${h})`); }
  for (const [x, z] of [[-3.5, -109], [93, -108], [-134, 3]]) for (let a = 0; a < 6.28; a += 0.4) { const r = W(x, z, x + 30 * Math.sin(a), z + 30 * Math.cos(a), 12), h = window.__ouranos.h(r[0], r[1]); if (!Number.isFinite(h) || h < -1) bad.push(`over the parapet at ${r} (${h})`); }
  res.wallOfTheLibrary = W(80, -192, 95, -205, 10); res.wallOfTheHouse = W(...H(1.2, 24), -50, -200, 10); if (res.wallOfTheHouse[2] < 15) bad.push("through the wall of the house");
  // from the middle of the land outward in every direction: nobody may leave the island
  let far = 0; for (let a = 0; a < 6.28; a += 0.2) { const r = W(-60 * Math.sin(a) * 0.5, 40, 300 * Math.sin(a), 300 * Math.cos(a), 40); if (!Number.isFinite(r[0]) || (Math.hypot(r[0], r[1]) > 130 && window.__ouranos.h(r[0], r[1]) < -1)) bad.push(`left the island at ${r}`); far = Math.max(far, Math.hypot(r[0], r[1])); }
  const chapelWall = W(0, -50.5, 8, -57, 20); res.wall = chapelWall;
  return { res, far, bad };
});
console.log(JSON.stringify(out, null, 1)); await b.close(); process.exit(out.bad.length ? 1 : 0);
