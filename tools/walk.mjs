// Walk the island with real collisions: along every path, into the chapel, and off the edges (which must hold).
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
const p = await b.newPage();
await p.goto("http://localhost:4321/gallery?shot&raw", { waitUntil: "load" });
await p.waitForFunction(() => window.__ouranos, null, { timeout: 60000 });
const out = await p.evaluate(() => {
  const W = window.__ouranos.walk, res = {}, bad = [];
  const route = (name, pts) => { let at = pts[0]; for (const q of pts.slice(1)) { const r = W(at[0], at[1], q[0], q[1]); if (r[2] > 1.5) bad.push(`${name}: stuck at ${r[0]}, ${r[1]} on the way to ${q}`); at = q; } res[name] = "ok"; };
  route("west headland", [[0, 45], [0, 58], [-9, 61], [-26, 56], [-46, 62], [-66, 70], [-88, 67], [-106, 55], [-110.5, 41]]);
  route("east headland", [[14, -2], [30, -6], [48, -14], [52, -19], [60, -20], [72, -30], [86, -47], [93, -66], [89, -78]]);
  route("west belvedere", [[-14, -2], [-30, -6], [-48, -14], [-52, -15]]);
  const wind = []; for (let z = -13; z >= -50; z -= 3) wind.push([3.5 * Math.sin(z * 0.15), z]);
  route("chapel", [...wind, [0, -50.5], [0, -54], [0, -58.5]]);
  route("rotunda and halls", [[0, 40], [5, 34], [6, 27], [16, 27], [19, 29], [32, 29]]);
  // from the middle of the land outward in every direction: nobody may leave the island
  let far = 0; for (let a = 0; a < 6.28; a += 0.2) { const r = W(-60 * Math.sin(a) * 0.5, 40, 300 * Math.sin(a), 300 * Math.cos(a), 40); if (!Number.isFinite(r[0]) || Math.hypot(r[0], r[1]) > 130) bad.push(`left the island at ${r}`); far = Math.max(far, Math.hypot(r[0], r[1])); }
  const chapelWall = W(0, -50.5, 8, -57, 20); res.wall = chapelWall;
  return { res, far, bad };
});
console.log(JSON.stringify(out, null, 1)); await b.close(); process.exit(out.bad.length ? 1 : 0);
