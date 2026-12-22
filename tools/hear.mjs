// How loud is it here and there? Average and peak level, standing and walking.
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
const p = await b.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.goto("http://localhost:4321/gallery?shot&raw"); await p.waitForFunction(() => window.__ouranos);
await p.evaluate(() => window.__ouranos.sound.start());
for (const [n, x, z] of [["fountain", 0, 33], ["path", 0, 56], ["lookout", -108, 40], ["rotunda", 0, 6], ["hall", 27, 27], ["chapel", 0, -57]]) console.log(n, JSON.stringify(await p.evaluate(([x, z]) => window.__ouranos.sound.at(x, z), [x, z])), "walking", JSON.stringify(await p.evaluate(([x, z]) => window.__ouranos.sound.at(x, z, 0.2), [x, z])));
console.log("errors", errs); await b.close();
