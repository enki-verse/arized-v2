// What each page sends to be counted, and the numbers page with made-up figures. Needs the built site on port 4399.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--host-resolver-rules=MAP site.test 127.0.0.1, MAP other.test 127.0.0.1"] });
const c = await b.newContext({ viewport: { width: 390, height: 844 } }), sent = [], errs = [];
await c.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
const d = (n) => new Date(Date.now() - n * 864e5 + 8 * 36e5).toISOString().slice(0, 10);
await c.route("**/api/ouranos-numbers", (r) => { if (r.request().method() === "POST") { sent.push(JSON.parse(r.request().postData())); return r.fulfill({ status: 204 }); }
  return r.fulfill({ json: { ouranos: [{ day: d(0), visits: 9, phones: 4, tours: 2, enquiries: 1, shares: 0, looks: { "floating-castle": [5, 90] } }], site: [{ day: d(0), visits: 31, views: 88, pages: { "/": 40, "/gallery": 20, "/artworks": 28 }, from: { "instagram.com": 14, "": 9, "google.com": 8 }, lands: { AU: 20, US: 10, "": 1 } }, { day: d(1), visits: 3, views: 5, pages: { "/": 5 }, from: { "google.com": 3 }, lands: { GB: 3 } }] } }); });
const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message));
const S = "http://site.test:4399";
await p.goto(S + "/about/", { referer: "https://www.instagram.com/" }); await p.waitForTimeout(300);
await p.evaluate(() => { location.href = "/artworks/?x=1"; }); await p.waitForTimeout(900);
await p.reload(); await p.waitForTimeout(300); await p.goBack(); await p.waitForTimeout(300);
await p.goto(S + "/?utm_source=newsletter"); await p.waitForTimeout(300); await p.goto(S + "/numbers/"); await p.waitForTimeout(300);
console.log(JSON.stringify(sent));
assert.deepEqual(sent, [{ page: "/about/", first: true, from: "www.instagram.com" }, { page: "/artworks/", first: false, from: "" }, { page: "/", first: true, from: "newsletter" }]);
await p.fill("#nPass", "x"); await p.click("#nForm button"); await p.waitForSelector("#nOut:not([hidden])");
await p.screenshot({ path: "/tmp/n-phone.png", fullPage: true });
assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
await p.setViewportSize({ width: 1200, height: 800 }); await p.screenshot({ path: "/tmp/n-wide.png", fullPage: true });
await p.goto(S + "/cv/"); await p.waitForTimeout(300); assert.equal(sent.length, 3); // this device is no longer counted
console.log("errors", errs, "site numbers ok"); await b.close();
