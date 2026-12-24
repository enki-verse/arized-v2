// Full-size pictures end to end: the desk, the real worker (in miniflare) and a stand-in bucket.
// Run in the repo after a build: node --experimental-strip-types tools/originals.mjs   (PW=folder that has playwright-core and miniflare@4)
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
process.env.DESK_PORT ??= "4397"; process.env.ORIGINALS_AT = "http://localhost:8797";
const { chromium, O, PASS, post, S, signedIn, stop } = await import("./desk-server.mjs");
const { find, look, measure } = await import("../src/scripts/desk/match.ts");
const { Miniflare } = createRequire(resolve(process.env.PW ?? ".") + "/x.js")("miniflare");
const mf = new Miniflare({ modules: true, scriptPath: "originals/worker.js", port: 8797, compatibilityDate: "2026-08-01", bindings: { SITE: S, ORIGINS: S }, r2Buckets: ["SHELF"] }); await mf.ready;
const bucket = await mf.getR2Bucket("SHELF"), H = await signedIn(), ask = (b, h = H) => post("/api/desk/original", b, h), desk = async () => (await fetch(S + "/api/desk", { headers: H })).json();

/* sizes, read from the files themselves: a JPEG lying on its side, and a TIFF with its numbers at the end */
{
  const exif = [0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0], sof = [0xff, 0xc0, 0, 11, 8, 0x0f, 0xa0, 0x17, 0x70, 1, 1, 0x11, 0, 0, 0, 0];
  assert.deepEqual(await measure(new Blob([new Uint8Array([0xff, 0xd8, ...exif, ...sof])])), { w: 4000, h: 6000 }); assert.deepEqual(await measure(new Blob([new Uint8Array([0xff, 0xd8, ...sof])])), { w: 6000, h: 4000 });
  const far = 3e6, t = new Uint8Array(far + 40), d = new DataView(t.buffer); t.set([0x49, 0x49, 42, 0]); d.setUint32(4, far, true); d.setUint16(far, 2, true); [[256, 9000], [257, 7000]].forEach(([k, v], i) => { const e = far + 2 + i * 12; d.setUint16(e, k, true); d.setUint16(e + 2, 4, true); d.setUint32(e + 4, 1, true); d.setUint32(e + 8, v, true); });
  assert.deepEqual(await measure(new Blob([t])), { w: 9000, h: 7000 }); assert.equal(await measure(new Blob([new Uint8Array(50)])), null);
  const art = (id, title) => ({ id, title }), works = [art("night-garden", "Night garden"), art("night-garden-2", "Night garden"), art("blue-door", "Blue door 60x40cm")], pic = (f) => look(Float32Array.from({ length: 576 }, (_, i) => f(i))), a = pic((i) => i % 50), b = pic((i) => (i * 7) % 90), looks = new Map([["night-garden", a], ["night-garden-2", a], ["blue-door", b]]);
  assert.deepEqual(find("IMG_2041.JPG", b, works, looks), { id: "blue-door", sure: true }); assert.deepEqual(find("IMG_2041.JPG", null, works, looks), null); assert.deepEqual(find("blue_door 2023.tif", null, works, looks), { id: "blue-door", sure: true });
  assert.equal(find("IMG_1.JPG", a, works, looks).sure, false, "the same painting twice in the catalogue is for Ari to settle"); assert.deepEqual(find("blue door.jpg", a.map((v, i) => (i % 3 ? -v : v)), works, looks), { id: "blue-door", sure: false });
}

/* nothing opens without the desk */
const W = "the-fairy-raid-230cm-140cm", start = { work: W, name: "Fairy raid.jpg", bytes: 100 };
assert.equal((await ask({ start }, O)).status, 401); assert.equal((await ask({ start }, { ...H, origin: "https://elsewhere.example" })).status, 405);
assert.equal((await ask({ start: { ...start, work: "no-such" } })).status, 400); assert.equal((await ask({ start: { ...start, name: "a.html" } })).status, 415); assert.equal((await ask({ start: { ...start, bytes: 3e9 } })).status, 413);
const one = await (await ask({ start })).json(), other = await (await ask({ start })).json(), at = new URL(one.at), token = at.searchParams.get("pass"); assert.match(one.key, /^the-fairy-raid-230cm-140cm\/\d{8}-[0-9a-f]{8}-fairy-raid\.jpg$/);
const stat = async (u, method = "GET") => (await fetch(u, { method, ...(method === "PUT" && { body: "x" }) })).status, D = process.env.ORIGINALS_AT;
assert.equal(await stat(`${D}/${one.key}`), 403); assert.equal(await stat(one.at), 403, "a pass to send is not a pass to read"); assert.equal(await stat(one.at, "DELETE"), 403); assert.equal(await stat(`${D}/${other.key}?pass=${token}&start=1`, "POST"), 403, "a pass is for one file");
{ const [body, mark] = token.split("."), t = JSON.parse(Buffer.from(body, "base64url")); assert.equal(await stat(`${D}/${one.key}?pass=${Buffer.from(JSON.stringify({ ...t, op: "get" })).toString("base64url")}.${mark}`), 403, "a changed pass is no pass"); assert.equal(await stat(`${D}/${one.key}?pass=${body}.AAAA`), 403); }
{ const { pass } = await import("../netlify/shared/originals.ts"), { getStore } = await import("@netlify/blobs"); assert.equal(await stat(await pass(getStore("originals"), "get", one.key, -1)), 403, "an old pass is no pass"); }
assert.equal((await ask({ keep: { key: one.key, name: "x" } })).status, 409, "nothing goes on the shelf until it has arrived"); assert.equal((await ask({ get: one.key })).status, 404);
assert.doesNotMatch(await (await fetch(S + "/api/originals/key")).text(), /PRIVATE/);

/* on the desk */
const b = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] }), errs = [];
const enter = async (width, height) => { const p = await (await b.newContext({ viewport: { width, height }, isMobile: width < 500, hasTouch: width < 500, acceptDownloads: true })).newPage(); p.setDefaultTimeout(10000); p.on("pageerror", (e) => errs.push(e.message)); await paint(p); await p.goto(S + "/desk/#works"); await p.fill("#inPass", PASS); await p.click("#in button"); await p.waitForSelector("#works:not([hidden])"); return p; };
// each painting gets a look of its own from its address, as the real ones have
const draw = (s, w, h) => { let n = 7; for (const c of s) n = (n * 31 + c.charCodeAt(0)) >>> 0; const r = () => ((n = (n * 1103515245 + 12345) >>> 0) >>> 8) / 2 ** 24, k = document.createElement("canvas"); k.width = w; k.height = h; const g = k.getContext("2d"); for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) { g.fillStyle = `rgb(${r() * 255},${r() * 255},${r() * 255})`; g.fillRect((x * w) / 5, (y * h) / 5, w / 5 + 1, h / 5 + 1); } return k.toDataURL("image/jpeg", 0.9).split(",")[1]; };
const maker = await b.newPage(), jpg = async (s, w, h) => Buffer.from(await maker.evaluate(`(${draw})(${JSON.stringify(s)},${w},${h})`), "base64");
const paint = (p) => p.route(/\.netlify\/images/, async (r) => { const u = new URL(r.request().url()).searchParams.get("url"); return u.startsWith("/pictures/") ? r.continue() : r.fulfill({ contentType: "image/jpeg", body: await jpg(decodeURIComponent(u).split("/").pop().replace(/\.[^.]*$/, ""), 120, 100) }); });
const press = (p, name, on = p) => on.getByRole("button", { name, exact: true }).first().click(), saying = (p, re) => p.waitForFunction((r) => !document.getElementById("said").hidden && new RegExp(r).test(document.getElementById("said").textContent), re.source), shot = (p, n, o = {}) => p.screenshot({ path: `/tmp/originals-${n}.png`, ...o });
const p = await enter(1200, 900), works = JSON.parse(await p.textContent("#base")).catalogue.works, face = (id) => works.find((w) => w.id === id).images.thumbnail.split("/").pop().replace(/\.[^.]*$/, "");

// one painting: a file of two pieces goes up, comes down the same, and is deleted
await p.fill("#wFind", "fairy raid"); await p.locator("#wOut .work").first().click(); await p.waitForSelector(".shelf"); assert.match(await p.textContent(".shelf"), /None kept yet.*website's picture is [\d,]+ x [\d,]+ pixels/);
const big = Buffer.concat([await jpg(face(W), 6000, 3600), Buffer.alloc(20e6, 7)]); await p.locator('.shelf input[type="file"]').setInputFiles([{ name: "Fairy raid FULL.jpg", mimeType: "image/jpeg", buffer: big }]); await saying(p, /full-size picture is kept/);
assert.match(await p.textContent(".shelf .rows"), /Fairy raid FULL\.jpg6,000 x 3,600 pixels · 20 MB · prints up to 51 x 30 cm/); await shot(p, "shelf");
{ const [d] = await Promise.all([p.waitForEvent("download"), press(p, "Download", p.locator(".shelf"))]); assert.equal(d.suggestedFilename(), "Fairy raid FULL.jpg"); const c = []; for await (const x of await d.createReadStream()) c.push(x); assert.ok(Buffer.concat(c).equals(big), "it comes back just as it went"); }
const kept = (await desk()).originals[W][0]; assert.equal(kept.bytes, big.length); assert.equal((await bucket.list()).objects.length, 1);
await press(p, "Delete", p.locator(".shelf")); await press(p, "Press again to delete for good", p.locator(".shelf")); await saying(p, /Deleted/); assert.equal((await bucket.list()).objects.length, 0); assert.deepEqual((await desk()).originals, {});

// new paintings bring their full-size file with them, and can stay off the website
await p.setInputFiles("#wFiles", [{ name: "night-garden_120cm x 90cm 2026.jpg", mimeType: "image/jpeg", buffer: await jpg("night", 4000, 3000) }]); await p.waitForSelector(".newone"); await p.getByLabel("Keep off the website").check(); await press(p, "Add it"); await saying(p, /1 painting is added. Only you can see/);
{ const d = await desk(); assert.deepEqual([d.originals["night-garden"][0].w, d.originals["night-garden"][0].name], [4000, "night-garden_120cm x 90cm 2026.jpg"]); assert.ok(d.edits.hidden.includes("night-garden")); assert.ok(!JSON.stringify(d.edits).includes("4000"), "the shelf stays out of what is published"); }

// a folder: found by look whatever the name, by name when it can't be opened, the larger of two, and one of nothing
const [x, y, z] = works.filter((w) => w.id !== W && !/^untitled/i.test(w.title) && works.filter((o) => o.title === w.title).length === 1).slice(3, 6), tif = `${z.title}.tif`;
const files = [{ name: "IMG_0001.JPG", mimeType: "image/jpeg", buffer: await jpg(face(x.id), 3000, 2500) }, { name: "IMG_0001 2.JPG", mimeType: "image/jpeg", buffer: await jpg(face(x.id), 900, 750) }, { name: "DSC_77.jpg", mimeType: "image/jpeg", buffer: await jpg(face(y.id), 2500, 2000) }, { name: tif, mimeType: "image/tiff", buffer: Buffer.concat([Buffer.from("II*\0"), Buffer.alloc(5000)]) }, { name: "holiday.jpg", mimeType: "image/jpeg", buffer: await jpg("a beach", 800, 600) }, { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") }];
await p.setInputFiles("#mFiles", files); await p.waitForSelector(".pairs"); await shot(p, "folder", { fullPage: false });
const rows = await p.locator(".pairs li").evaluateAll((l) => l.map((r) => [r.querySelector("small").textContent, r.querySelector("strong").textContent, r.querySelector("input").checked])), row = (n) => rows.find((r) => r[0].includes(n));
assert.equal(rows.length, 5); assert.deepEqual(row("IMG_0001.JPG").slice(1), [x.title, true]); assert.deepEqual(row("IMG_0001 2.JPG").slice(1), [x.title, false]); assert.deepEqual(row("DSC_77").slice(1), [y.title, true]); assert.deepEqual(row(tif).slice(1), [z.title, true]); assert.deepEqual(row("holiday").slice(1), ["No painting found", false]);
await p.getByRole("button", { name: /^Keep 3 pictures/ }).click(); await saying(p, /3 full-size pictures are kept/); { const d = await desk(); for (const w of [x, y, z]) assert.equal(d.originals[w.id].length, 1); } assert.equal(await p.locator(".pairs li").count(), 2);
await p.setInputFiles("#mFiles", files.slice(0, 1)); await saying(p, /kept already/);
// which ones still need one
await p.fill("#wFind", ""); await p.selectOption("#wWhich", "full"); assert.equal(await p.textContent("#wCount"), `${works.length + 1 - 4} paintings`); await p.selectOption("#wWhich", "small"); const few = parseInt(await p.textContent("#wCount")); assert.ok(few > 100 && few < 140, String(few));

// the backup: everything first, then only what is new, and it opens as an ordinary zip
const slow = p.locator("#bOut"), again = (n) => p.route(/raw\.githubusercontent\.com/, async (r) => (r.request().url().includes(n) ? r.abort() : r.fulfill({ contentType: "image/jpeg", headers: { "access-control-allow-origin": "*" }, body: Buffer.from(r.request().url()) })));
const lost = works.find((w) => w.id !== W && ![x, y, z].includes(w)), dir = await mkdtemp(join(tmpdir(), "zip-")); await again(encodeURIComponent(lost.images.large.split("/").pop()));
const unpack = async (name) => { const [d] = await Promise.all([p.waitForEvent("download", { timeout: 60000 }), slow.getByRole("button", { name }).click()]), f = join(dir, d.suggestedFilename()); await d.saveAs(f); execFileSync("unzip", ["-tq", f]); return { f, names: execFileSync("unzip", ["-Z1", f], { encoding: "utf8" }).trim().split("\n") }; };
{ const { f, names } = await unpack(/^Back up everything/), d = await desk(), shot1 = names.find((n) => n.endsWith("DSC_77.jpg")); assert.equal(names.length, works.length + 1); assert.equal(names[0], "paintings.csv"); assert.ok(execFileSync("unzip", ["-p", f, shot1]).equals(files[2].buffer)); assert.ok(names.includes("Night garden (2026)/night-garden_120cm x 90cm 2026.jpg"));
  const csv = execFileSync("unzip", ["-p", f, "paintings.csv"], { encoding: "utf8" }); assert.match(csv, /"The Fairy Raid","2024","Oil on canvas","230 x 140 cm","For sale","6700"/); assert.match(csv, /"Night garden","2026".*"no","night-garden_120cm x 90cm 2026\.jpg \(4000 x 3000 pixels\)"/); assert.equal(d.backup.at, 0, "not noted until Ari says it is put away"); assert.match(await slow.textContent(), /Could not be fetched/); await slow.scrollIntoViewIfNeeded(); await shot(p, "backup"); }
await press(p, "It's saved somewhere safe", slow); await saying(p, /Noted/); assert.equal((await desk()).backup.keys.length, works.length); await p.unroute(/raw\.githubusercontent\.com/); await again("nothing");
assert.equal((await unpack(/^Back up what's new \(1 picture\)/)).names.length, 2); await press(p, "It's saved somewhere safe", slow); await saying(p, /Noted/); await p.waitForFunction(() => /Nothing new since then/.test(document.getElementById("bOut").textContent)); await p.click('[data-tab="today"]'); assert.match(await p.textContent("#tOut"), /Backup of your paintingsUp to date/); await shot(p, "today");

const m = await enter(390, 844); await m.fill("#wFind", x.title); await m.locator("#wOut .work").first().click(); await m.waitForSelector(".shelf"); await m.locator(".shelf").scrollIntoViewIfNeeded(); await shot(m, "phone-shelf"); await m.setInputFiles("#mFiles", [files[4], { ...files[2], name: "new.jpg" }]); await m.waitForSelector(".pairs"); await shot(m, "phone-folder"); assert.ok(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "too wide on a phone");
assert.deepEqual(errs, []); await b.close(); await mf.dispose(); await stop(); console.log("full-size pictures: all good");
process.exit(0);
