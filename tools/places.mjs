// The cloister, the studio, the sky theatre, the letterbox and the mirror: walked to on foot, with real collisions, and used.
//   node tools/places.mjs
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 240, height: 160 } }), errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (/Shader Error|did not arrive|are missing/.test(m.text())) errs.push(m.text().slice(0, 300)); });
await p.goto(`http://localhost:${process.env.PORT ?? 4321}/gallery?shot`, { waitUntil: "load", timeout: 90000 });
await p.waitForFunction(() => window.__ouranos, null, { timeout: 90000 }); await p.evaluate(() => window.__ouranos.ready);
const out = await p.evaluate(async () => {
  const o = window.__ouranos, bad = [], $ = (i) => document.getElementById(i), wait = (ms) => new Promise((r) => setTimeout(r, ms)), go = (n, dt = 0.05) => { for (let i = 0; i < n; i++) o.tick(dt, false); }, until = async (f, s = 15) => { for (let i = 0; i < s * 4 && !f(); i++) { await wait(250); go(4); } return f(); };
  // on foot, from the foot of the house's hill, to everything that can be read or used, and back
  const all = o.made.readables; let at = [-34, -148]; const start = at, ways = {};
  for (const [name, x, z, near] of [...all.map((r) => [r.say || "radio", r.x, r.z, r.near]), ["the way back", ...start, 1]]) {
    // what is on a wall or a table is reached from somewhere before it
    let way = null; for (const d of [0, 0.6, 0.9, 1.2]) { for (let a = 0; a < 6.28 && !way; a += 0.39) if (d < near) way = o.route(at, [x + Math.sin(a) * d, z + Math.cos(a) * d]); if (way) break; } if (!way) { bad.push(`no way to ${name}`); continue; }
    let q = at; for (const n of way) { const r = o.walk(q[0], q[1], n[0], n[1]); if (r[2] > 1.5) { bad.push(`${name}: stuck at ${r[0]}, ${r[1]}`); break; } q = [r[0], r[1]]; }
    const off = Math.hypot(q[0] - x, q[1] - z); if (off > near + 0.1) bad.push(`${name}: the way ends ${off.toFixed(1)} m short`); ways[name] = +off.toFixed(1); at = q;
  }
  // everything read has words behind it
  for (const r of all) if (r.idea && !(document.querySelector(`#ideas template[data-idea="${r.idea}"]`)?.content.textContent.trim().length > 20)) bad.push(`no words for ${r.idea}`);
  const act = (say) => { const r = all.find((x) => x.say === say); if (!r) bad.push(`nothing says "${say}"`); return r; };
  // the bench: stillness comes with sitting, and goes with standing up
  const bench = act("Sit for a while"); o.stand(bench.x, bench.z, 0); go(4); bench.act(); go(60, 0.25); const still = o.made.still; if (!o.seat || still < 0.95) bad.push(`the bench: ${!!o.seat} ${still}`);
  o.stand(bench.x + 6, bench.z, 0); o.sit(null); go(20, 0.25); if (o.made.still > 0.05) bad.push(`the stillness stays: ${o.made.still}`);
  // the radio goes from off to noise to music and off again
  const radio = act("Turn the radio on"), said = []; for (let i = 0; i < 3; i++) { radio.act(); said.push(radio.say); } if (said.join() !== "Turn the dial,Turn the radio off,Turn the radio on") bad.push(`the radio says ${said}`);
  // four colours: blue and yellow make green
  act("Mix the four colours").act(); const tubes = [...$("mixTubes").children], rgb = () => getComputedStyle($("mixPile")).backgroundColor.match(/\d+/g).map(Number); if (!$("mix").classList.contains("show") || tubes.length !== 4) bad.push("the palette does not open"); tubes[0].click(); tubes[1].click(); tubes[1].click(); const green = rgb(); if (!(green[1] > green[0] && green[1] > green[2])) bad.push(`blue and yellow make ${green}`); $("mixClose").click(); if ($("mix").classList.contains("show")) bad.push("the palette stays open");
  // the ring in the theatre fills once somebody is there, and lets its pictures go again
  const t = o.made.theatre; o.stand(t.seat.x, t.seat.z, t.seat.look); if (!(await until(() => t.showing.held > 0 && t.showing.here > 0.95))) bad.push(`the ring stays empty: ${JSON.stringify(t.showing)}`); o.stand(-34, -148, 0); if (!(await until(() => t.showing.held === 0))) bad.push(`the ring keeps its pictures: ${JSON.stringify(t.showing)}`);
  // the letterbox opens the letter, which cannot go without words
  o.post.open(); const form = $("post"); if (!o.post.shown || form.checkValidity()) bad.push("the letterbox: an empty letter could be sent"); o.post.shut(); if (o.post.shown) bad.push("the letter stays open");
  return { bad, ways, still, said, green };
});
console.log(JSON.stringify({ ...out, errs }, null, 1)); await b.close(); process.exit(out.bad.length + errs.length ? 1 : 0);
