// What each page sends to be counted. Needs the built site on port 4399.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--host-resolver-rules=MAP site.test 127.0.0.1, MAP other.test 127.0.0.1"] });
const c = await b.newContext({ viewport: { width: 390, height: 844 } }), sent = [], errs = [];
await c.addInitScript(() => Object.defineProperty(navigator, "webdriver", { get: () => false }));
await c.route("**/api/ouranos-numbers", (r) => { if (r.request().method() === "POST") { sent.push(JSON.parse(r.request().postData())); return r.fulfill({ status: 204 }); }
  return r.continue(); });
const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message));
const S = "http://site.test:4399";
await p.goto(S + "/about/", { referer: "https://www.instagram.com/" }); await p.waitForTimeout(300);
await p.evaluate(() => { location.href = "/artworks/?x=1"; }); await p.waitForTimeout(900);
await p.reload(); await p.waitForTimeout(300); await p.goBack(); await p.waitForTimeout(300);
await p.goto(S + "/?utm_source=newsletter"); await p.waitForTimeout(300);
console.log(JSON.stringify(sent));
assert.deepEqual(sent, [{ page: "/about/", first: true, from: "www.instagram.com" }, { page: "/artworks/", first: false, from: "" }, { page: "/", first: true, from: "newsletter" }]);
await p.evaluate(() => localStorage.setItem("ari-uncounted", "1")); // as the studio desk does
await p.goto(S + "/cv/"); await p.waitForTimeout(300); assert.equal(sent.length, 3); // this device is no longer counted
console.log("errors", errs, "site numbers ok"); await b.close();
