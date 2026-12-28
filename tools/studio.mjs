// The rest of the desk end to end: arranging Ouranos, paintings, real-world exhibitions, recordings, Claude's drafts, and what a build takes in.
// Run in the repo after a build: node --experimental-strip-types tools/studio.mjs   (PW=folder that has playwright-core)
import assert from "node:assert/strict";
import { readFile, rm, writeFile } from "node:fs/promises";
import { chromium, claude, form, O, PASS, post, S, signedIn, stop } from "./desk-server.mjs";
import { hangWall } from "../src/lib/wall.ts";
import { cut, RATE, tighten, unwav, wav } from "../src/scripts/desk/sound.ts";
import { hide } from "../netlify/shared/claude.ts";
import { onPreBuild } from "../plugins/desk/index.js";

const H = await signedIn(), get = async (p) => (await fetch(S + p, { headers: H })).json(), ok = async (p, b) => { const r = await post(p, b, H); assert.equal(r.status, 200, `${p} ${JSON.stringify(b).slice(0, 90)} ${r.status}`); return r.json(); };
// nothing is open to strangers, or to other sites
for (const p of ["/api/desk/hang", "/api/desk/site", "/api/desk/picture", "/api/desk/voice", "/api/desk/claude"]) { assert.equal((await post(p, {})).status, 401, p); assert.equal((await post(p, {}, { ...H, origin: "https://elsewhere.example" })).status, 405, p); }
assert.equal((await fetch(S + "/api/hang?draft=abcdef12")).status, 401);
assert.equal(await get("/api/hang"), null);

// words about people never leave
const said = hide({ name: "Jane Roe", email: "jane@example.com", message: "Hi, Jane here (jane@example.com, 0412 345 678). ROE family. Janet too." });
assert.equal(said, "Hi, [name] here ([email], [number]). [name] family. Janet too.");
// sound: a file and back loses nothing; a cut takes out just what was marked, without a click; long pauses shrink and short ones stay
const tone = (secs, hz, v = 0.3) => Array.from({ length: Math.round(secs * RATE) }, (_, i) => v * Math.sin((2 * Math.PI * hz * i) / RATE));
const talk = Float32Array.from([...tone(1, 200), ...tone(1.6, 1, 0), ...tone(0.4, 900), ...tone(0.3, 1, 0), ...tone(1, 200)]), strong = (x, hz) => { let a = 0, b = 0; x.forEach((v, i) => { a += v * Math.sin((2 * Math.PI * hz * i) / RATE); b += v * Math.cos((2 * Math.PI * hz * i) / RATE); }); return Math.hypot(a, b) / x.length; };
{ const back = unwav(await wav(talk).arrayBuffer()); assert.equal(back.length, talk.length); assert.ok(back.slice(500, -1300).every((v, i) => Math.abs(v - talk[i + 500]) < 1e-4)); const c = cut(talk, 2.6, 3); assert.ok(Math.abs(c.length / RATE - 3.89) < 0.001); assert.ok(strong(talk, 900) > 0.01 && strong(c, 900) < 0.001); const jump = (x) => x.reduce((m, v, i) => Math.max(m, i ? Math.abs(v - x[i - 1]) : 0), 0); assert.ok(jump(cut(talk, 0.3012, 0.7049)) < 0.08, "no click at the join"); const t = tighten(talk); assert.equal(t.count, 1); assert.ok(Math.abs(t.x.length / RATE - 3.09) < 0.03, String(t.x.length / RATE)); }
// a close hang never overlaps
{ const set = Array.from({ length: 17 }, (_, i) => ({ w: 0.2 + (i % 4) * 0.08, h: 0.22 + (i % 3) * 0.1, status: i % 2 ? "available" : "sold" })), { spots } = hangWall(set, true); assert.equal(spots.length, 17); for (const a of spots) for (const b of spots) if (a !== b) assert.ok(Math.abs(a.x - b.x) >= (a.w.w + b.w.w) / 2 - 1e-9 || Math.abs(a.y - b.y) >= (a.w.h + b.w.h) / 2 - 1e-9); }

await form.formSubmitted({ data: { artwork: "The Fairy Raid", link: "https://arized.art/artworks/the-fairy-raid-230cm-140cm", name: "Test Collector", email: "collector@example.com", message: "Collector here. Is this one still available?" } });

const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const errs = [], enter = async (W, h) => {
  const x = await b.newContext({ viewport: { width: W, height: h }, isMobile: W < 500, hasTouch: W < 500, permissions: ["microphone"] }), p = await x.newPage(); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message)); p.on("dialog", (d) => d.accept()); await p.goto(S + "/desk/"); await p.fill("#inPass", PASS); await p.click("#in button"); await p.waitForSelector("#desk:not([hidden])"); return p;
};
const tab = (p, t) => p.click(`[data-tab="${t}"]`), press = (p, name, at = p) => at.getByRole("button", { name, exact: true }).first().click(), saying = (p, re) => p.waitForFunction((r) => !document.getElementById("said").hidden && new RegExp(r).test(document.getElementById("said").textContent), re.source), shot = (p, n, o = {}) => p.screenshot({ path: `/tmp/studio-${n}.png`, ...o });
const p = await enter(1200, 850);

/* arranging Ouranos */
await tab(p, "hangs"); await press(p, "Start from the first hang"); await p.waitForSelector(".plan");
await p.fill("#gOut input", "The Sky Castle"); await p.fill("#gOut textarea", "New paintings from this year.\nCome in.");
await shot(p, "hang-rotunda", { fullPage: true });
await p.locator('.plan [aria-label^="East hall, green room"]').click(); await shot(p, "hang-room", { fullPage: true });
const wall = p.locator(".one", { hasText: "Wall on the right" }), before = await wall.locator("svg [role=button]").count();
await press(p, "Add a painting", wall); await p.fill("#chooseFind", "floating"); await p.waitForTimeout(100); await shot(p, "choose"); await p.fill("#chooseFind", "raid"); await p.locator(".pickme").first().click();
assert.equal(await wall.locator("svg [role=button]").count(), before + 1); assert.equal(await p.locator("dialog[open]").count(), 0);
const names = () => wall.locator("svg [role=button]").evaluateAll((l) => l.map((g) => [g.getAttribute("aria-label"), g.querySelector("image").x.baseVal.value]).sort((a, b) => a[1] - b[1]).map((x) => x[0]));
const row = await names(), mine = row.find((n) => /raid/i.test(n)); await wall.locator(`svg [aria-label="${mine}"]`).click();
const side = row.indexOf(mine) ? ["Move left", -1] : ["Move right", 1]; await press(p, side[0], wall); const now = await names(); assert.equal(now.indexOf(mine), row.indexOf(mine) + side[1], "moved the way it was told");
await p.waitForFunction(() => document.getElementById("gState").textContent === "Saved");
await press(p, "← All exhibitions"); await p.waitForSelector("#gOut .paper"); let h = (await get("/api/desk")).hangs[0];
assert.equal(h.title, "The Sky Castle"); assert.equal(h.opens, null); assert.equal(await get("/api/hang"), null, "a draft is not public"); assert.equal((await get(`/api/hang?draft=${h.id}`)).id, h.id);
const every = JSON.stringify(h.plan).match(/"[a-z0-9-]{3,}"/g).filter((x) => !/"(rotunda|chapel|halls|library|house|open|ahead|behind|walls|room|side|group|set)"/.test(x)); assert.equal(new Set(every).size, every.length, "each painting hangs once");
// on a date, then now
assert.equal((await ok("/api/desk/hang", { open: h.id, at: Date.now() + 1500 })).opens > Date.now(), true); assert.equal(await get("/api/hang"), null); await new Promise((r) => setTimeout(r, 1700)); assert.equal((await get("/api/hang")).title, "The Sky Castle");
assert.equal((await post("/api/desk/hang", { remove: h.id }, H)).status, 409); await ok("/api/desk/hang", { open: h.id, at: null });
await p.reload(); await p.waitForSelector("#gOut .paper"); await shot(p, "hangs"); await press(p, "Open now"); await press(p, "Press again to open it to everyone"); await saying(p, /open/); assert.equal((await get("/api/hang")).id, h.id);

/* the gallery takes it in, and a draft shows only to Ari */
const other = await ok("/api/desk/hang", { save: { title: "Only two", words: "", plan: { rotunda: [null, "the-fairy-raid-230cm-140cm"], halls: [{ walls: [{ room: 1, side: -1, group: false, set: ["who-is-dreaming-who", "gone-from-the-catalogue", "the-fairy-raid-230cm-140cm"] }] }] } } });
assert.deepEqual(other.plan.halls[0].walls.find((w) => w.room === 1 && w.side === -1).set, ["who-is-dreaming-who", "gone-from-the-catalogue"]);
{
  const g = await p.context().newPage(), bad = []; g.on("pageerror", (e) => bad.push(e.message));
  await g.goto(`${S}/gallery/?shot&hang&draft=${other.id}`); await g.waitForFunction(() => window.__ouranos, null, { timeout: 60000 });
  assert.deepEqual((await g.evaluate(() => window.__ouranos.stops().all)).sort(), ["the-fairy-raid-230cm-140cm", "who-is-dreaming-who"]); assert.equal(await g.locator("#draft").isVisible(), true); assert.equal(await g.textContent("#showTitle"), "Only two");
  await g.goto(`${S}/gallery/?shot&hang`); await g.waitForFunction(() => window.__ouranos, null, { timeout: 60000 }); assert.equal(await g.textContent("#showTitle"), "The Sky Castle"); assert.equal((await g.evaluate(() => window.__ouranos.stops().all)).length, every.length); assert.equal(await g.locator("#draft").isVisible(), false);
  assert.deepEqual(bad, []); await g.close();
}

/* recordings */
await tab(p, "voices"); await press(p, "Choose a painting"); await p.fill("#chooseFind", "raid"); await p.locator(".pickme").first().click();
// the painting is large, goes closer where it is clicked, and stays there when recording starts
const large = () => p.evaluate(() => { const r = document.querySelector(".pane"), i = r.querySelector("img"); return { w: i.offsetWidth, h: i.offsetHeight, l: r.scrollLeft, t: r.scrollTop, W: r.clientWidth, H: r.clientHeight }; });
await p.waitForFunction(() => document.querySelector(".pane img").naturalWidth); await p.waitForTimeout(200); const whole = await large(); assert.ok(whole.h > 450 && whole.w <= whole.W && whole.h <= whole.H + 1, JSON.stringify(whole)); assert.equal(await p.getByRole("button", { name: "Record", exact: true }).evaluate((b) => b.getBoundingClientRect().bottom <= innerHeight), true, "Record is on the screen with the painting"); await shot(p, "before-recording");
{ const r = await p.locator(".pane img").boundingBox(); await p.mouse.click(r.x + r.width * 0.7, r.y + r.height * 0.6); } const near = await large(); assert.ok(Math.abs(near.w / whole.w - 3) < 0.05); assert.ok(Math.abs((near.l + near.W / 2) / near.w - 0.7) < 0.03 && Math.abs((near.t + near.H / 2) / near.h - 0.6) < 0.03, "closer to the spot that was clicked");
await press(p, "Record"); await p.waitForSelector("#vTime"); { const r = await p.locator(".pane").boundingBox(), x = r.x + 300, y = r.y + 200; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x - 100, y - 50, { steps: 4 }); await p.mouse.up(); } const dragged = await large(); assert.deepEqual([dragged.w, dragged.l - near.l, dragged.t - near.t], [near.w, 100, 50]); await p.waitForTimeout(3000); await shot(p, "recording"); assert.equal(await p.locator("#vTime").evaluate((b) => b.getBoundingClientRect().bottom <= innerHeight), true); 
// pausing leaves the time where it is; more goes on the end; a piece is marked, cut and brought back
await press(p, "Pause"); const held = await p.textContent("#vTime"); assert.match(held, /^Paused at 0:0[3-6] of 1:30$/); await p.waitForTimeout(1500); assert.equal(await p.textContent("#vTime"), held); await press(p, "Continue"); await p.waitForTimeout(1500); await press(p, "Stop"); await p.waitForSelector(".tape canvas");
const lasts = () => p.getAttribute(".tape canvas", "aria-label").then((t) => Number(t.match(/([\d.]+) seconds/)[1])), mark = async (a, c) => { const r = await p.locator(".tape canvas").boundingBox(); await p.mouse.move(r.x + r.width * a, r.y + 50); await p.mouse.down(); await p.mouse.move(r.x + r.width * c, r.y + 50, { steps: 5 }); await p.mouse.up(); };
const one = await lasts(); assert.ok(one > 3 && one < 7.5, String(one)); await press(p, "Add more to the end"); await p.waitForSelector("#vTime"); await p.waitForTimeout(2300); await press(p, "Stop"); await p.waitForSelector(".tape canvas"); const two = await lasts(); assert.ok(two > one + 0.8, `${one} then ${two}`);
await mark(0.2, 0.4); assert.match(await p.textContent(".tape .sub"), /seconds marked/); await shot(p, "editing"); assert.equal(await p.getByRole("button", { name: "Keep it" }).evaluate((b) => b.getBoundingClientRect().bottom <= innerHeight), true, "everything is on the screen while editing");
await press(p, "Play this piece"); await p.waitForFunction(() => [...document.querySelectorAll(".tape button")][0].textContent === "Stop"); await p.waitForFunction(() => [...document.querySelectorAll(".tape button")][0].textContent === "Play this piece");
await press(p, "Cut it out"); const three = await lasts(); assert.ok(Math.abs(three - two * 0.8) < 0.15, `${two} cut to ${three}`); await press(p, "Undo"); assert.equal(await lasts(), two); await press(p, "Closer"); assert.equal(await p.locator(".tape input").isVisible(), true); await press(p, "Wider");
await press(p, "Start again"); await press(p, "Press again to lose this one"); await press(p, "Record"); await p.waitForTimeout(3500); await press(p, "Stop"); await p.getByRole("button", { name: "Keep it" }).click(); await p.waitForSelector("#vOut .paper"); await shot(p, "voices");
const id = "the-fairy-raid-230cm-140cm"; assert.deepEqual(await get("/api/voice"), {}); assert.equal((await fetch(`${S}/api/voice/${id}`)).status, 404, "private until shown");
await p.fill("#vOut textarea", "I painted this one at night."); await p.locator("#vOut textarea").blur(); await saying(p, /Saved/); await press(p, "Put it beside the painting"); await saying(p, /beside/);
const heard = await get("/api/voice"); assert.equal(heard[id].words, "I painted this one at night."); assert.ok(heard[id].secs >= 2 && heard[id].secs <= 5, String(heard[id].secs));
const part = await fetch(`${S}/api/voice/${id}`, { headers: { range: "bytes=0-1" } }); assert.equal(part.status, 206); assert.equal((await part.arrayBuffer()).byteLength, 2); assert.match(part.headers.get("content-range"), /^bytes 0-1\/\d+$/);
// a kept recording is opened again and its long pause and its "umm" taken out; nothing changes for visitors until it is kept
await post(`/api/desk/voice?work=${id}`, new Uint8Array(await wav(talk).arrayBuffer()), H); await ok("/api/desk/voice", { work: id, on: true }); await p.reload(); await p.waitForSelector("#vOut .paper"); await press(p, "Edit"); await p.waitForSelector(".tape canvas"); assert.equal(await lasts(), 4.3);
await press(p, "Shorten long pauses"); await saying(p, /One pause/); assert.equal(await lasts(), 3.1); await mark(1.42 / 3.09, 1.74 / 3.09); await press(p, "Cut it out"); assert.equal((await get("/api/voice"))[id].secs, 4); await press(p, "Keep it"); await saying(p, /Kept/); assert.deepEqual(await get("/api/voice"), {}); await ok("/api/desk/voice", { work: id, on: true });
{ const x = unwav(await (await fetch(`${S}/api/voice/${id}`)).arrayBuffer()); assert.ok(Math.abs(x.length / RATE - 2.76) < 0.05, String(x.length / RATE)); assert.ok(strong(x, 900) < strong(talk, 900) * 0.35, "the umm is gone"); }
assert.equal((await post(`/api/desk/voice?work=${id}`, new Uint8Array(5000), H)).status, 415);
{ const a = await b.newPage(); await a.goto(`${S}/artworks/${id}/`); await a.waitForSelector("#hearBtn:not([hidden])"); assert.equal(await a.locator("#hearWords").isVisible(), true); await a.click("#hearBtn"); await a.waitForFunction(() => /❚❚/.test(document.getElementById("hearBtn").textContent)); await shot(a, "page-voice"); await a.close(); }

/* paintings: add two with a shared fill, edit one, the sale */
await tab(p, "works"); const jpg = (c) => p.evaluate((c) => { const k = document.createElement("canvas"); k.width = 3000; k.height = 2000; const g = k.getContext("2d"); g.fillStyle = c; g.fillRect(0, 0, 3000, 2000); return k.toDataURL("image/jpeg").split(",")[1]; }, c).then((s) => Buffer.from(s, "base64"));
await p.setInputFiles("#wFiles", [{ name: "night-garden_120cm x 90cm 2026.jpg", mimeType: "image/jpeg", buffer: await jpg("#345") }, { name: "Blue_door.jpg", mimeType: "image/jpeg", buffer: await jpg("#a53") }]);
await p.waitForSelector(".newone"); const first = p.locator(".newone").first(); assert.equal(await first.getByLabel("Title").inputValue(), "Night garden"); assert.equal(await first.getByLabel("Size, width x height").inputValue(), "120 x 90 cm");
await p.locator("#wNew .grid").first().getByLabel("Price in US$").fill("$1,200"); await p.locator("#wNew .grid").first().getByLabel("Status").selectOption("available"); await press(p, "Fill these in for all"); await p.getByLabel("Exhibition it belongs to").selectOption("odd-i-see"); await shot(p, "adding", { fullPage: true });
await press(p, "Add all 2"); await saying(p, /2 paintings are added/); let d = await get("/api/desk"); assert.deepEqual(d.edits.added.map((w) => [w.id, w.price, w.available]), [["night-garden", 1200, true], ["blue-door", 1200, true]]); assert.deepEqual(d.edits.shows["odd-i-see"].artworks.slice(-2), ["night-garden", "blue-door"]); assert.equal(d.edits.shows["odd-i-see"].artworks.length, 31);
const img = await fetch(S + d.edits.added[0].images.large); assert.equal(img.headers.get("content-type"), "image/jpeg"); assert.equal((await fetch(S + "/pictures/..%2fx.jpg")).status, 404);
await p.fill("#wFind", "dreaming who"); await p.locator("#wOut .work").first().click(); await p.locator("#wOut .inside").getByLabel("Year").fill("nope"); await p.locator("#wOut .inside").getByRole("button", { name: "Save" }).click(); await saying(p, /four digits/);
await p.locator("#wOut .inside").getByLabel("Year").fill("2022"); await p.locator("#wOut .inside").getByLabel("Status").selectOption("reserved"); await shot(p, "works"); await p.locator("#wOut .inside").getByRole("button", { name: "Save" }).click(); await p.waitForFunction(() => /2022/.test(document.querySelector("#wOut .work").textContent));
await p.fill("#wOff", "20"); await p.locator("#wOff").blur(); await saying(p, /Saved/); assert.ok(await p.locator("#wTidy details").count() >= 3);

/* a real-world exhibition */
await tab(p, "shows"); await p.fill("#xOut form input", "Summer <b>rooms</b>"); await press(p, "Add an exhibition"); await p.waitForSelector("#xOut .grid"); await p.getByLabel("Where").fill("Fremantle"); await press(p, "Save", p.locator("#shows")); await saying(p, /Saved/);
await press(p, "Add paintings", p.locator("#shows")); for (const t of ["night garden", "blue door"]) { await p.fill("#chooseFind", t); await p.locator(".pickme").first().click(); await p.waitForTimeout(250); } await press(p, "Done", p.locator("#choose"));
await p.locator("#xOut .rows").first().getByRole("button", { name: "Move down" }).first().click(); await p.waitForTimeout(300);
await p.locator('#xOut input[type="file"]').setInputFiles([{ name: "room.jpg", mimeType: "image/jpeg", buffer: await jpg("#888") }]); await saying(p, /1 photo is added/); await p.getByLabel("Caption").fill("The far wall"); await p.getByLabel("Caption").blur(); await p.waitForTimeout(300); await press(p, "Make it the cover", p.locator("#xOut .rows").last()); await p.waitForTimeout(300); await shot(p, "show", { fullPage: true });
d = await get("/api/desk"); const made = d.edits.newShows[0], laid = { ...made, ...d.edits.shows[made.id] }; assert.equal(made.id, "summer-b-rooms-b"); assert.deepEqual(laid.artworks, ["blue-door", "night-garden"]); assert.equal(laid.documentation[0].caption, "The far wall"); assert.equal(laid.thumbnailImage, laid.documentation[0].path);

/* an enquiry: a draft from Claude, and carrying the painting along */
await tab(p, "enquiries"); await press(p, "Draft it with Claude"); await saying(p, /draft is ready/); assert.match(await p.locator(".paper textarea").first().inputValue(), /^Hi Test,/);
const asked = JSON.stringify(claude.asked.at(-1)); assert.ok(!/Collector|collector@/.test(asked), "the enquirer's name stays here"); assert.match(asked, /Is this one still available/); assert.match(asked, /The Fairy Raid|the fairy raid/i);
await press(p, "Sold", p.locator("#enquiries .paper").first()); await press(p, "All"); await press(p, "Mark the painting sold on the site too"); await saying(p, /Publish/); await shot(p, "enquiry", { fullPage: true });
await tab(p, "today"); claude.says = "A quiet week.\n\nOne enquiry is waiting."; await press(p, "Write one now"); await p.waitForFunction(() => /A quiet week/.test(document.getElementById("tNote").textContent)); assert.ok(!/Collector/.test(JSON.stringify(claude.asked.at(-1))));

/* publishing, and the build that follows */
await shot(p, "today"); await press(p, "Publish"); await p.waitForFunction(() => /ready, and go out/.test(document.getElementById("bar").textContent)); d = await get("/api/desk"); assert.equal(d.sentRev, d.edits.rev); assert.ok(d.published);
await ok("/api/desk/site", { op: "work", id: "who-is-dreaming-who", set: { title: "Not published yet" } });
await onPreBuild({ utils: { build: { failBuild: (m, o) => { throw o.error; } } } }); const out = JSON.parse(await readFile("src/data/desk.json", "utf8")); if (!process.env.KEEP) await rm("src/data/desk.json"); assert.equal(out.edits.works["who-is-dreaming-who"].title.toLowerCase(), "who is dreaming who"); assert.equal(out.hang.id, h.id); assert.equal(out.published, d.published);

/* on a phone */
const m = await enter(390, 844);
for (const t of ["today", "works", "hangs", "shows", "voices", "enquiries"]) { await tab(m, t); await m.waitForTimeout(150); assert.ok(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), t + " too wide"); await shot(m, `phone-${t}`); }
await tab(m, "voices"); await press(m, "Choose a painting"); await m.fill("#chooseFind", "raid"); await m.locator(".pickme").first().click(); await m.waitForTimeout(400); await shot(m, "phone-recording"); await m.locator(".pane").tap(); await m.waitForTimeout(200); await shot(m, "phone-near"); await press(m, "Record"); await m.waitForTimeout(2500); await press(m, "Stop"); await m.waitForSelector(".tape canvas"); await m.waitForTimeout(200); await shot(m, "phone-editing"); assert.ok(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "recorder too wide"); await press(m, "Start again"); await press(m, "Press again to lose this one"); assert.equal(await m.getByRole("button", { name: "Record", exact: true }).evaluate((b) => b.getBoundingClientRect().bottom <= innerHeight), true);
await tab(m, "hangs"); await press(m, "Make a new one from this"); await m.waitForSelector(".plan"); await m.locator('.plan [aria-label^="West hall, ochre room"]').click(); assert.ok(await m.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "room too wide"); await shot(m, "phone-room", { fullPage: true });
assert.deepEqual(errs, []); await b.close(); await stop(); console.log("studio ok"); process.exit(0);
