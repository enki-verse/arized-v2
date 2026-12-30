// A phone's visit, by touch: in, over the map to Vatel's library, into the book, and what happens when the phone closes the page on its own.
//   node phone.mjs [address, default http://localhost:4322/gallery]      (a built site: npx astro preview --port 4322)
import { chromium } from "playwright-core";
const url = process.argv[2] ?? "http://localhost:4322/gallery";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
const c = await b.newContext({ viewport: { width: 150, height: 300 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
if (process.env.CDN) await (await import(process.env.CDN)).cdn(c);
let p, bad = []; const errs = [], check = (n, ok, more = "") => { console.log(ok ? "ok  " : "BAD ", n, more); if (!ok) bad.push(n); };
const page = async () => { p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/404|Failed to load/.test(m.text())) errs.push(m.text().slice(0, 200)); }); };
/** The world is a page within the page (src/scripts/ouranos/outer.ts), and a new one after each crossing. */
const world = async () => { for (;;) { const f = p.frames().find((f) => f !== p.mainFrame() && /gallery/.test(f.url())); if (f) return f; await p.waitForTimeout(200); } };
const enter = async () => { await (await world()).waitForFunction(() => !document.getElementById("enter").disabled, null, { timeout: 240000 }); const said = await (await world()).locator("#enter").innerText(); await (await world()).locator("#enter").dispatchEvent("click"); return said; };
const shows = (id) => world().then((w) => w.evaluate((i) => document.getElementById(i).classList.contains("show"), id)), kept = (k) => world().then((w) => w.evaluate((k) => localStorage.getItem(k), k));
const spot = () => world().then((w) => w.evaluate(() => JSON.parse(sessionStorage.getItem("ouranos-pos2") ?? "null")));
await page(); const early = new Set(), late = new Set(); let over = false; p.on("request", (r) => { const f = new URL(r.url()).pathname; if (/^\/(models|tex|light)\//.test(f)) (over ? late : early).add(f); });
await p.goto(url);
// a phone may give sound only to the page that was touched, so the first tap must land on the outer page, which holds the sound
await p.locator("#tap").tap({ timeout: 240000 }); await p.waitForTimeout(3000);
check("a real tap on the entry button lands on the page with the sound, and lets the visitor in", await p.locator("#tap").isHidden() && await (await world()).evaluate(() => document.body.classList.contains("inside")));
await (await world()).waitForFunction(() => [...document.querySelectorAll("#mapArt .place")].some((e) => /Vatel/.test(e.textContent)), null, { timeout: 240000 }); check("the second land is up", true);
await p.waitForTimeout(6000); // by now the phone has let go of its second copies
await (await world()).locator("#mapBtn").dispatchEvent("click"); await p.waitForTimeout(8000); over = true; await (await world()).locator("#mapArt .place", { hasText: "Vatel" }).dispatchEvent("click");
await p.waitForTimeout(1000); await (await world()).waitForFunction(() => document.body.classList.contains("inside"), null, { timeout: 240000 }); check("the sound never stopped, so the visitor is let straight on", true);
const missed = [...late].filter((f) => !early.has(f)); check("the files of the second land were fetched ahead of time", !missed.length, missed.join(" ")); // keep the list in src/scripts/ouranos/ahead.ts in step await p.waitForTimeout(3000); // the library is on the other island, so the page loads afresh there
const at = await spot(); check("at the library, and the place is kept", at && Math.hypot(at.x - 80, at.z + 173.5) < 3, JSON.stringify(at));
await (await world()).evaluate(() => sessionStorage.setItem("ouranos-pos2", JSON.stringify({ x: 80, z: -191.5, yaw: 0, pitch: 0 }))); // then in at the door, by way of a page that ends without a goodbye
const cdp = await c.newCDPSession(p), left = await (await world()).evaluate(() => sessionStorage.getItem("ouranos-open")); check("a visitor is known to be walking", left === "walking");
const state = await (await world()).evaluate(() => ({ ...sessionStorage })); cdp.send("Page.crash").catch(() => {}); await new Promise((r) => setTimeout(r, 1500)); await p.close().catch(() => {});
await page(); state["ouranos-pos2"] = JSON.stringify({ x: 80, z: -191.5, yaw: 0, pitch: 0 }); await p.addInitScript((s) => { if (!sessionStorage.length) for (const [k, v] of Object.entries(s)) sessionStorage.setItem(k, v); }, state); // a tab keeps these when its page is loaded again
await p.goto(url); const said = await enter(); check("the next page asks for less", !!(await kept("ouranos-tight"))); check("and takes the visitor back", /Return/i.test(said), said);
await (await world()).waitForFunction(() => document.getElementById("bookCall").classList.contains("show"), null, { timeout: 240000 }); check("the book is offered", true);
await (await world()).waitForFunction(() => +localStorage.getItem("ouranos-pace") >= 2, null, { timeout: 120000 }).catch(() => {}); check("the picture has fitted itself to this slow machine", +(await kept("ouranos-pace")) >= 2, "level " + (await kept("ouranos-pace"))); // it only times the frames while nothing is open
await (await world()).locator("#bookCall").dispatchEvent("click"); await (await world()).waitForFunction(() => document.querySelector("#book.show")?.innerText.length > 2000, null, { timeout: 20000 }); check("the book opens", await shows("book"));
check("nothing in the book leads away", !(await (await world()).locator("#book .book-foot").innerText()).match(/Catalogues/i)); await (await world()).locator("#bookNext").dispatchEvent("click"); await p.waitForTimeout(3000); await (await world()).waitForFunction(() => !document.querySelector(".page-stage"), null, { timeout: 20000 }).catch(() => {}); check("the page turns", !(await (await world()).locator(".page-stage").count()));
console.log("errors", errs, "BAD", bad); await b.close(); process.exit(bad.length || errs.length ? 1 : 0);
