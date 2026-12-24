// The built site with the real functions behind it, on this machine: a local blob store, a test password and stand-ins for Claude and Resend.
// Used by desk.mjs, studio.mjs, letters.mjs and claude.mjs. Set DESK_PORT to run two at once.
import { createServer } from "node:http";
import { readFile, readdir, mkdtemp } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, extname, resolve } from "node:path";
import { BlobsServer } from "@netlify/blobs/server";
export const { chromium } = createRequire(resolve(process.env.PW ?? ".") + "/x.js")("playwright-core");

const blobs = new BlobsServer({ directory: await mkdtemp(join(tmpdir(), "desk-")), token: "t" }), { port } = await blobs.start();
process.env.ORIGINALS_AT ??= ""; // never the real pictures; originals.mjs brings its own stand-in
process.env.NETLIFY_BLOBS_CONTEXT = Buffer.from(JSON.stringify({ edgeURL: `http://localhost:${port}`, uncachedEdgeURL: `http://localhost:${port}`, token: "t", siteID: "s", deployID: "d" })).toString("base64");
export const PASS = (process.env.OURANOS_NUMBERS_PASSWORD = "only-for-this-test"), S = `http://localhost:${process.env.DESK_PORT ?? 4398}`, O = { origin: S, "content-type": "application/json" };
/** Everything the desk sent to Claude, and what Claude answers. */
export const claude = { asked: [], says: "Hi [name],\n\nYes, it is still available.\n\nAri" };
const pretend = createServer((q, a) => { const c = []; q.on("data", (d) => c.push(d)); q.on("end", () => { claude.asked.push(JSON.parse(Buffer.concat(c))); a.writeHead(200, { "content-type": "application/json" }); a.end(JSON.stringify({ id: "m", type: "message", role: "assistant", model: "x", content: [{ type: "text", text: claude.says }], stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 } })); }); });
await new Promise((r) => pretend.listen(0, r)); process.env.ANTHROPIC_API_KEY = "test"; process.env.ANTHROPIC_BASE_URL = `http://localhost:${pretend.address().port}`;

/** A stand-in for Resend: contacts, segments, single emails and letters to everyone. `fail` makes the next matching call go wrong. */
export const resend = { contacts: [], segments: [], emails: [], broadcasts: [], calls: 0, fail: null };
const mailer = createServer((q, a) => { const c = []; q.on("data", (d) => c.push(d)); q.on("end", () => {
  const u = new URL(q.url, "http://x"), b = c.length ? JSON.parse(Buffer.concat(c)) : null, at = `${q.method} ${u.pathname}`, say = (v, s = 200) => { a.writeHead(s, { "content-type": "application/json" }); a.end(JSON.stringify(v)); }, R = resend; R.calls++;
  if (R.fail && at.startsWith(R.fail.at)) { const f = R.fail; R.fail = null; if (f.after) f.after(b); return f.drop ? q.socket.destroy() : say({ name: f.name, message: f.message }, f.status); }
  if (q.headers.authorization !== "Bearer re_test") return say({ name: "validation_error", message: "API key is invalid" }, 401);
  const who = (x) => R.contacts.find((p) => p.id === decodeURIComponent(x) || p.email === decodeURIComponent(x)), m = u.pathname.split("/");
  if (at === "GET /contacts") { const s = u.searchParams, all = R.contacts.filter((p) => !s.get("segment_id") || p.segments.includes(s.get("segment_id"))), i = s.get("after") ? all.findIndex((p) => p.id === s.get("after")) + 1 : 0, n = Number(s.get("limit")); return say({ object: "list", has_more: all.length > i + n, data: all.slice(i, i + n) }); }
  if (at === "POST /contacts") { if (/broken/.test(b.email)) return say({ name: "validation_error", message: "Invalid `email` field" }, 422); R.contacts.push({ id: `c${R.contacts.length}`, email: b.email.toLowerCase(), first_name: b.first_name, unsubscribed: b.unsubscribed, segments: b.segments.map((s) => s.id) }); return say({ id: "c" }); }
  if (m[1] === "contacts") { const p = who(m[2]); if (!p) return say({ name: "not_found", message: "Contact not found" }, 404); if (q.method === "PATCH") Object.assign(p, b); else if (q.method === "POST") p.segments.push(m[4]); else p.segments = p.segments.filter((s) => s !== m[4]); return say({ id: p.id }); }
  if (at === "GET /segments") return say({ data: R.segments }); if (at === "POST /segments") { const s = { id: `s${R.segments.length}`, name: b.name }; R.segments.push(s); return say(s); }
  if (at === "POST /emails") { const k = q.headers["idempotency-key"]; if (!k || !R.emails.some((e) => e.k === k)) R.emails.push({ ...b, k }); return say({ id: "e" }); }
  if (at === "GET /broadcasts") return say({ data: R.broadcasts }); if (at === "POST /broadcasts") { R.broadcasts.push({ id: `b${R.broadcasts.length}`, status: "sent", ...b, went: R.contacts.filter((p) => !p.unsubscribed && p.segments.includes(b.segment_id)).map((p) => p.email) }); return say({ id: "b" }); }
  say({ name: "not_found", message: at }, 404);
}); });
await new Promise((r) => mailer.listen(0, r)); process.env.RESEND_API_URL = `http://localhost:${mailer.address().port}`; process.env.URL = S;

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
}).listen(new URL(S).port);
export const post = (p, b, h = O) => fetch(S + p, { method: "POST", headers: h, body: b instanceof Uint8Array ? b : JSON.stringify(b) });
export const signedIn = async () => ({ ...O, cookie: (await post("/api/desk/in", { password: PASS })).headers.get("set-cookie").split(";")[0] });
export const stop = async () => { server.close(); pretend.close(); mailer.close(); await blobs.stop(); };
