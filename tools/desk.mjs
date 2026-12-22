// The studio desk end to end: the real functions against a local store, the built site, and a browser on phone and computer.
// Run in the repo after a build: node --experimental-strip-types tools/desk.mjs   (PW=folder that has playwright-core)
import { createServer } from "node:http";
import { readFile, mkdtemp } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, extname, resolve } from "node:path";
import assert from "node:assert/strict";
import { BlobsServer } from "@netlify/blobs/server";
const { chromium } = createRequire(resolve(process.env.PW ?? ".") + "/x.js")("playwright-core");

const blobs = new BlobsServer({ directory: await mkdtemp(join(tmpdir(), "desk-")), token: "t" }), { port } = await blobs.start();
process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(JSON.stringify({ edgeURL: `http://localhost:${port}`, uncachedEdgeURL: `http://localhost:${port}`, token: "t", siteID: "s", deployID: "d" })).toString("base64");
process.env.OURANOS_NUMBERS_PASSWORD = "only-for-this-test";
const fn = Object.fromEntries(await Promise.all([["/api/desk", "desk"], ["/api/desk/in", "desk-in"], ["/api/ouranos-numbers", "ouranos-numbers"]].map(async ([p, f]) => [p, (await import(`../netlify/functions/${f}.mts`)).default])));
const form = (await import("../netlify/functions/desk-form.mts")).default;
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png" };
const server = createServer(async (q, a) => {
  const u = new URL(q.url, "http://localhost:4398"), run = fn[u.pathname];
  if (run) {
    const body = await new Promise((r) => { const c = []; q.on("data", (d) => c.push(d)); q.on("end", () => r(Buffer.concat(c))); });
    const r = await run(new Request(u, { method: q.method, headers: q.headers, body: body.length ? body : undefined }), { geo: { country: { code: "AU" } } });
    a.writeHead(r.status, Object.fromEntries(r.headers)); return a.end(Buffer.from(await r.arrayBuffer()));
  }
  const file = join("dist", extname(u.pathname) ? u.pathname : join(u.pathname, "index.html"));
  try { const b = await readFile(file); a.writeHead(200, { "Content-Type": types[extname(file)] ?? "application/octet-stream" }); a.end(b); } catch { a.writeHead(404); a.end(); }
}).listen(4398);
const S = "http://localhost:4398", O = { origin: S, "content-type": "application/json" };
const post = (p, b, h = O) => fetch(S + p, { method: "POST", headers: h, body: JSON.stringify(b) });

// papers arrive
await form.formSubmitted({ data: { artwork: "The Fairy Raid", link: "https://arized.art/artworks/the-fairy-raid-230cm-140cm", name: "Test Collector", email: "collector@example.com", message: "Is this one still available?\n<img src=x onerror=window.bad=1>" } });
await form.formSubmitted({ data: { topic: "A commission", name: "Test Two", email: "two@example.com", message: "Hello", newsletter: "yes" } });
await form.formSubmitted({ data: { source: "footer", name: "", email: "Three@example.com" } });
await form.formSubmitted({ data: { source: "footer", name: "Again", email: "three@example.com" } });
await post("/api/ouranos-numbers", { page: "/about/", first: true, from: "l.instagram.com" });
// the lock
assert.equal((await fetch(S + "/api/desk")).status, 401);
assert.equal((await fetch(S + "/api/desk", { headers: { cookie: "__Host-desk=99999999999999.abc" } })).status, 401);
assert.equal((await post("/api/desk/in", { password: "wrong" })).status, 401);
assert.equal((await post("/api/desk/in", { password: "only-for-this-test" }, { ...O, origin: "https://elsewhere.example" })).status, 405);
const set = (await post("/api/desk/in", { password: "only-for-this-test" })).headers.get("set-cookie"), c = set.split(";")[0];
assert.match(set, /HttpOnly; Secure; SameSite=Strict/);
const [until, mark] = c.split("=")[1].split(".");
assert.equal((await fetch(S + "/api/desk", { headers: { cookie: `__Host-desk=${Number(until) + 1}.${mark}` } })).status, 401); // a changed date breaks the seal
const all = await (await fetch(S + "/api/desk", { headers: { cookie: c } })).json();
assert.deepEqual([all.enquiries.length, all.letters.length, all.site[0].from], [2, 2, { "instagram.com": 1 }]);
const key = all.enquiries[0].key;
assert.equal((await post("/api/desk", { key, state: "sold" }, { ...O, cookie: c, origin: "https://elsewhere.example" })).status, 405);
assert.equal((await post("/api/desk", { key: "../ouranos-numbers/x", remove: true }, { ...O, cookie: c })).status, 400);
assert.equal((await post("/api/desk", { key, state: "sold" })).status, 401);

const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
for (const [name, W, H] of [["phone", 390, 844], ["wide", 1200, 820]]) {
  const x = await b.newContext({ viewport: { width: W, height: H }, isMobile: W < 500, hasTouch: W < 500 }), p = await x.newPage(), errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(S + "/desk/"); await p.waitForSelector("#in:not([hidden])");
  await p.fill("#inPass", "wrong"); await p.click("#in button"); await p.waitForFunction(() => /not right/.test(document.getElementById("inSaid").textContent));
  await p.fill("#inPass", "only-for-this-test"); await p.click("#in button"); await p.waitForSelector("#desk:not([hidden])");
  await p.screenshot({ path: `/tmp/desk-${name}-today.png` });
  await p.click('[data-tab="enquiries"]'); await p.waitForSelector(".paper");
  const card = p.locator(".paper", { hasText: "Test Collector" });
  if (W < 500) await card.locator("textarea").first().fill("Dear Test,\n\nYes, it is & it's 230 cm wide.\n\nAri"); else assert.match(await card.locator("textarea").first().inputValue(), /230 cm/); // kept from the phone
  await card.locator("textarea").first().blur(); await p.waitForTimeout(300);
  const href = await card.locator("a.btn").getAttribute("href"); assert.ok(href.startsWith("mailto:collector@example.com?subject=Re%3A%20The%20Fairy%20Raid"), href); assert.ok(href.includes("it%20is%20%26%20it's"));
  await card.getByRole("button", { name: W < 500 ? "Answered" : "Closed" }).click(); await p.waitForTimeout(400);
  assert.equal(await card.count(), W < 500 ? 1 : 0); if (W > 500) { await p.click('[data-show="all"]'); assert.equal(await card.count(), 1); }
  await p.screenshot({ path: `/tmp/desk-${name}-enquiries.png`, fullPage: true });
  assert.equal(await p.evaluate(() => window.bad), undefined);
  for (const t of ["numbers", "openings", "letters"]) { await p.click(`[data-tab="${t}"]`); await p.waitForTimeout(150); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), t + " too wide"); await p.screenshot({ path: `/tmp/desk-${name}-${t}.png` }); }
  if (W > 500) {
    const del = p.locator("#lOut tr", { hasText: "two@example.com" }).getByRole("button"); await del.click(); assert.equal(await p.locator("#lOut tr").count(), 2); await del.click(); await p.waitForTimeout(300); assert.equal(await p.locator("#lOut tr").count(), 1);
    await p.reload(); await p.waitForSelector("#desk:not([hidden])"); assert.equal(await p.locator("#lOut tr").count(), 1);
    await p.click("#out"); await p.waitForSelector("#in:not([hidden])"); await p.reload(); await p.waitForSelector("#in:not([hidden])");
  }
  assert.deepEqual(errs, []);
}
await b.close(); server.close(); await blobs.stop(); console.log("desk ok"); process.exit(0);
