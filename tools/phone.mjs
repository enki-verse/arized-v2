// A phone's visit, by touch: in, over the map to Vatel's library, into the book, and what happens when the phone closes the page on its own.
//   node phone.mjs [address, default http://localhost:4322/gallery]      (a built site: npx astro preview --port 4322)
import { chromium } from "playwright-core";
const url = process.argv[2] ?? "http://localhost:4322/gallery";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
const c = await b.newContext({ viewport: { width: 150, height: 300 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
if (process.env.CDN) await (await import(process.env.CDN)).cdn(c);
let p, bad = []; const errs = [], check = (n, ok, more = "") => { console.log(ok ? "ok  " : "BAD ", n, more); if (!ok) bad.push(n); };
const page = async () => { p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/404|Failed to load/.test(m.text())) errs.push(m.text().slice(0, 200)); }); };
const enter = async () => { await p.waitForFunction(() => !document.getElementById("enter").disabled, null, { timeout: 240000 }); const said = await p.locator("#enter").innerText(); await p.locator("#enter").dispatchEvent("click"); return said; };
const shows = (id) => p.evaluate((i) => document.getElementById(i).classList.contains("show"), id), kept = (k) => p.evaluate((k) => localStorage.getItem(k), k);
const spot = () => p.evaluate(() => JSON.parse(sessionStorage.getItem("ouranos-pos2") ?? "null"));
await page(); await p.goto(url); await enter();
await p.waitForFunction(() => [...document.querySelectorAll("#mapArt .place")].some((e) => /Vatel/.test(e.textContent)), null, { timeout: 240000 }); check("the second land is up", true);
await p.waitForTimeout(6000); // by now the phone has let go of its second copies
await p.locator("#mapBtn").dispatchEvent("click"); await p.locator("#mapArt .place", { hasText: "Vatel" }).dispatchEvent("click");
await p.waitForTimeout(1000); await p.waitForFunction(() => !document.getElementById("enter").disabled, null, { timeout: 240000 }); check("untouched since the crossing, it asks for a tap, which a phone needs for sound", /step onto/i.test(await p.locator("#enter").innerText())); await enter(); await p.waitForTimeout(3000); // the library is on the other island, so the page loads afresh there
const at = await spot(); check("at the library, and the place is kept", at && Math.hypot(at.x - 80, at.z + 173.5) < 3, JSON.stringify(at));
await p.evaluate(() => sessionStorage.setItem("ouranos-pos2", JSON.stringify({ x: 80, z: -191.5, yaw: 0, pitch: 0 }))); // then in at the door, by way of a page that ends without a goodbye
const cdp = await c.newCDPSession(p), left = await p.evaluate(() => sessionStorage.getItem("ouranos-open")); check("a visitor is known to be walking", left === "walking");
const state = await p.evaluate(() => ({ ...sessionStorage })); cdp.send("Page.crash").catch(() => {}); await new Promise((r) => setTimeout(r, 1500)); await p.close().catch(() => {});
await page(); state["ouranos-pos2"] = JSON.stringify({ x: 80, z: -191.5, yaw: 0, pitch: 0 }); await p.addInitScript((s) => { if (!sessionStorage.length) for (const [k, v] of Object.entries(s)) sessionStorage.setItem(k, v); }, state); // a tab keeps these when its page is loaded again
await p.goto(url); check("the next page asks for less", !!(await kept("ouranos-tight"))); const said = await enter(); check("and takes the visitor back", /Return/i.test(said), said);
await p.waitForFunction(() => document.getElementById("bookCall").classList.contains("show"), null, { timeout: 240000 }); check("the book is offered", true);
await p.waitForFunction(() => +localStorage.getItem("ouranos-pace") >= 2, null, { timeout: 120000 }).catch(() => {}); check("the picture has fitted itself to this slow machine", +(await kept("ouranos-pace")) >= 2, "level " + (await kept("ouranos-pace"))); // it only times the frames while nothing is open
await p.locator("#bookCall").dispatchEvent("click"); await p.waitForFunction(() => document.querySelector("#book.show")?.innerText.length > 2000, null, { timeout: 20000 }); check("the book opens", await shows("book"));
check("nothing in the book leads away", !(await p.locator("#book .book-foot").innerText()).match(/Catalogues/i)); await p.locator("#bookNext").dispatchEvent("click"); await p.waitForTimeout(3000); await p.waitForFunction(() => !document.querySelector(".page-stage"), null, { timeout: 20000 }).catch(() => {}); check("the page turns", !(await p.locator(".page-stage").count()));
console.log("errors", errs, "BAD", bad); await b.close(); process.exit(bad.length || errs.length ? 1 : 0);
