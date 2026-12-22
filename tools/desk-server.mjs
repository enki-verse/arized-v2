// The built site with the real functions behind it, on this machine: a local blob store, a test password and a stand-in for Claude.
// Used by desk.mjs and studio.mjs.
import { createServer } from "node:http";
import { readFile, readdir, mkdtemp } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, extname, resolve } from "node:path";
import { BlobsServer } from "@netlify/blobs/server";
export const { chromium } = createRequire(resolve(process.env.PW ?? ".") + "/x.js")("playwright-core");

const blobs = new BlobsServer({ directory: await mkdtemp(join(tmpdir(), "desk-")), token: "t" }), { port } = await blobs.start();
process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(JSON.stringify({ edgeURL: `http://localhost:${port}`, uncachedEdgeURL: `http://localhost:${port}`, token: "t", siteID: "s", deployID: "d" })).toString("base64");
export const PASS = (process.env.OURANOS_NUMBERS_PASSWORD = "only-for-this-test"), S = "http://localhost:4398", O = { origin: S, "content-type": "application/json" };
/** Everything the desk sent to Claude, and what Claude answers. */
export const claude = { asked: [], says: "Hi [name],\n\nYes, it is still available.\n\nAri" };
const pretend = createServer((q, a) => { const c = []; q.on("data", (d) => c.push(d)); q.on("end", () => { claude.asked.push(JSON.parse(Buffer.concat(c))); a.writeHead(200, { "content-type": "application/json" }); a.end(JSON.stringify({ id: "m", type: "message", role: "assistant", model: "x", content: [{ type: "text", text: claude.says }], stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 } })); }); });
await new Promise((r) => pretend.listen(0, r)); process.env.ANTHROPIC_API_KEY = "test"; process.env.ANTHROPIC_BASE_URL = `http://localhost:${pretend.address().port}`;

const fns = []; // [path pattern, function]
for (const f of await readdir("netlify/functions")) { const m = await import(`../netlify/functions/${f}`); for (const p of [m.config?.path ?? []].flat()) fns.push([new RegExp(`^${p.replace(/:\w+/g, "[^/]+")}$`), m.default]); }
export const form = (await import("../netlify/functions/desk-form.mts")).default;
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".json": "application/json", ".webp": "image/webp" };
const server = createServer(async (q, a) => {
  const u = new URL(q.url, S), run = fns.find(([p]) => p.test(u.pathname))?.[1];
  if (u.pathname === "/.netlify/images") { // the picture itself, for ones added here; a plain grey one for the rest
    const own = u.searchParams.get("url"); if (own.startsWith("/pictures/")) { a.writeHead(302, { location: own }); return a.end(); }
    a.writeHead(200, { "Content-Type": "image/svg+xml", "Access-Control-Allow-Origin": "*" }); return a.end('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="80"><rect width="100" height="80" fill="#8fa3b5"/><circle cx="50" cy="40" r="22" fill="#e0b070"/></svg>');
  }
  if (run) {
    const body = await new Promise((r) => { const c = []; q.on("data", (d) => c.push(d)); q.on("end", () => r(Buffer.concat(c))); });
    const r = await run(new Request(u, { method: q.method, headers: q.headers, body: body.length ? body : undefined }), { geo: { country: { code: "AU" } } });
    a.writeHead(r.status, Object.fromEntries(r.headers)); return a.end(Buffer.from(await r.arrayBuffer()));
  }
  const file = join("dist", extname(u.pathname) ? u.pathname : join(u.pathname, "index.html"));
  try { const b = await readFile(file); a.writeHead(200, { "Content-Type": types[extname(file)] ?? "application/octet-stream" }); a.end(b); } catch { a.writeHead(404); a.end(); }
}).listen(4398);
export const post = (p, b, h = O) => fetch(S + p, { method: "POST", headers: h, body: b instanceof Uint8Array ? b : JSON.stringify(b) });
export const signedIn = async () => ({ ...O, cookie: (await post("/api/desk/in", { password: PASS })).headers.get("set-cookie").split(";")[0] });
export const stop = async () => { server.close(); pretend.close(); await blobs.stop(); };
