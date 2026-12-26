// Vatel's library with real input: jump there on the map, walk in, read the book, close it, and come back after a reload. MOBILE=1 for a phone.
import { chromium } from "playwright-core";
const mob = !!process.env.MOBILE, W = mob ? 390 : 800, H = mob ? 844 : 520, tag = mob ? "m" : "d";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
const p = await (await b.newContext({ viewport: { width: W, height: H }, isMobile: mob, hasTouch: mob })).newPage();
const bad = []; p.on("pageerror", (e) => bad.push(e.message));
const check = (what, ok, more = "") => { console.log(ok ? "ok  " : "BAD ", what, more); if (!ok) bad.push(what); };
const snap = (n) => p.screenshot({ path: `/tmp/o/l-${tag}-${n}.jpg`, type: "jpeg", quality: 80, timeout: 120000 });
const run = (s, draw = false) => p.evaluate(([s, d]) => { const n = Math.round(s / 0.05); for (let i = 0; i < n; i++) window.__ouranos.tick(0.05, d && i === n - 1); return window.__ouranos.look(); }, [s, draw]);
const enter = async () => { await p.waitForFunction(() => window.__ouranos, null, { timeout: 60000 }); await p.waitForFunction(() => !document.getElementById("enter").disabled, null, { timeout: 60000 }); await p.evaluate(() => document.getElementById("enter").click()); await p.waitForTimeout(300); };
const shown = (id) => p.evaluate((id) => document.getElementById(id).classList.contains("show"), id);
await p.goto("http://localhost:4321/gallery?shot", { waitUntil: "load" });
await enter(); await p.evaluate(() => window.__ouranos.ready); await run(0.2);
if (mob) await p.tap("#mapBtn"); else await p.keyboard.press("m");
await p.waitForTimeout(500); await snap("map");
const door = p.locator(".place", { hasText: "library" }); if (mob) await door.tap(); else await door.click();
await p.waitForTimeout(900); let l = await run(0.2, true); check("at the library's door", Math.hypot(l.pos[0] - 80, l.pos[1] + 173.5) < 1, l.pos); await snap("door");
check("no book yet", !(await shown("bookCall")));
if (!mob) { await p.keyboard.down("w"); l = await run(6); await p.keyboard.up("w"); } else { for (let i = 0; i < 6; i++) { await p.touchscreen.tap(W / 2, H * 0.6); await p.waitForTimeout(80); l = await run(3); } }
check("walked in and up to the lectern", l.pos[1] < -188.5 && l.pos[1] > -193.5, l.pos);
await run(0.1, true); check("the book is offered", await shown("bookCall")); await snap("offer");
if (mob) await p.tap("#bookCall"); else await p.keyboard.press("e");
await p.waitForFunction(() => document.querySelector("#bookText article"), null, { timeout: 10000 });
await p.waitForTimeout(400); const words = () => p.evaluate(() => { const a = document.querySelector("#bookText article"); return [a.innerText.length, a.querySelector("h1")?.innerText, a.querySelectorAll("svg, script, style").length]; });
let w = await words(); check("it opens at the introduction", w[0] > 1000 && w[2] === 0, w.join(" | ")); check("without Ari's own story", await p.evaluate(() => !/dragons|My name is/.test(document.getElementById("bookText").innerText))); await snap("book");
await p.evaluate(() => { document.getElementById("bookText").scrollTop = 600; });
const before = (await run(0.1)).pos; if (!mob) { await p.keyboard.down("w"); await run(1); await p.keyboard.up("w"); } check("nobody walks while reading", (await run(0.1)).pos.join() === before.join());
await p.click("#bookNext"); await p.waitForFunction((t) => document.querySelector("#bookText h1")?.innerText !== t, w[1]); w = await words(); check("next chapter", w[0] > 1000, w.join(" | "));
for (let i = 0; i < 12; i++) { await p.selectOption("#bookList", String(i)); await p.waitForFunction(() => !document.getElementById("bookText").hasAttribute("aria-busy")); w = await words(); await p.waitForFunction((i) => document.querySelector('#bookText h1')?.innerText === document.getElementById('bookList').options[i].text, i); if (w[0] < 1000 || w[2]) check(`chapter ${i}`, false, w.join(" | ")); } console.log("     every chapter opened, last", w.join(" | "));
if (mob) await p.tap("#bookClose"); else await p.keyboard.press("Escape");
await run(0.2); check("closed again", !(await shown("book")));
// the letter, on the little table by the sofa
await p.waitForTimeout(900); await p.evaluate(() => window.__ouranos.stand(84.5, -194.6, -1.9)); await run(0.1, true); check("the letter is offered", (await p.locator("#bookCallSaid").innerText()).includes("letter") && (await shown("bookCall"))); await snap("letter-near");
if (mob) await p.tap("#bookCall"); else await p.keyboard.press("e"); await p.waitForFunction(() => document.querySelector("#letterText [data-story]"), null, { timeout: 10000 }); await p.waitForTimeout(700); await snap("letter");
const said = await p.locator("#letterText").innerText(); check("it holds the story", /dragons/.test(said) && /2019/.test(said) && !/Kastrup/.test(said)); if (mob) await p.tap("#letterClose"); else await p.keyboard.press("Escape"); await run(0.2); check("folded up again", !(await shown("letter")));
await p.evaluate(() => dispatchEvent(new Event("pagehide"))); await p.reload({ waitUntil: "load" }); await enter(); l = await run(0.2, true);
check("still in the library after a reload", Math.hypot(l.pos[0] - 84.5, l.pos[1] + 194.6) < 1, l.pos); await snap("again");
console.log("errors", bad); await b.close(); process.exit(bad.length ? 1 : 0);
