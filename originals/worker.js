/*
 * The door to Ari's full-size pictures, kept in a private bucket. Nothing opens without a pass signed by the desk (netlify/shared/originals.ts),
 * and a pass is for one file, one action and a limited time.
 *
 *   POST   /KEY?pass=&start=1            begin sending a file        -> {id}
 *   PUT    /KEY?pass=&id=&part=1         one piece of it             -> {part, etag}
 *   POST   /KEY?pass=&id=   [pieces]     put the pieces together     -> {bytes}
 *   GET    /KEY?pass=                    download it (HEAD: only its size)
 *   DELETE /KEY?pass=                    delete it
 * Settings: SITE is where the desk's public key is read; ORIGINS lists the sites that may send files.
 */
const KEYS = 10 * 60e3, does = { POST: "put", PUT: "put", GET: "get", HEAD: "get", DELETE: "del" };
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
let known = null, read = 0;
async function desk(env) {
  if (known && Date.now() - read < KEYS) return known;
  const r = await fetch(`${env.SITE}/api/originals/key`); if (!r.ok) { if (known) return known; throw new Error(`The desk's key could not be read: ${r.status}`); }
  known = await crypto.subtle.importKey("raw", bytes((await r.json()).key), { name: "Ed25519" }, false, ["verify"]); read = Date.now(); return known;
}
/** What a pass allows, or null when it is not a good one. */
async function open(pass, env) {
  const [body, mark, more] = pass.split("."); if (!body || !mark || more !== undefined || pass.length > 3000) return null;
  const key = await desk(env);
  try { return (await crypto.subtle.verify("Ed25519", key, bytes(mark), new TextEncoder().encode(body))) ? JSON.parse(new TextDecoder().decode(bytes(body))) : null; } catch { return null; }
}
export default {
  async fetch(req, env) {
    const url = new URL(req.url), q = url.searchParams, origin = req.headers.get("Origin"), ours = env.ORIGINS.split(",").includes(origin);
    const heads = { ...(ours && { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "GET, HEAD, POST, PUT, DELETE", "Access-Control-Allow-Headers": "content-type", "Access-Control-Max-Age": "7200" }), Vary: "Origin", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
    const say = (v, status = 200) => Response.json(v, { status, headers: heads });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: heads });
    const key = decodeURIComponent(url.pathname.slice(1)), pass = await open(q.get("pass") ?? "", env);
    if (!pass || pass.key !== key || pass.op !== does[req.method] || !(pass.until > Date.now())) return say({ error: "pass" }, 403);
    if (req.method === "POST" && q.has("start")) return say({ id: (await env.SHELF.createMultipartUpload(key, { httpMetadata: { contentType: pass.type } })).uploadId });
    if (req.method === "PUT") { const part = Number(q.get("part")); if (!req.body || !(part >= 1 && part <= 10000)) return say({ error: "part" }, 400); const p = await env.SHELF.resumeMultipartUpload(key, q.get("id") ?? "").uploadPart(part, req.body); return say({ part: p.partNumber, etag: p.etag }); }
    if (req.method === "POST") { const done = await env.SHELF.resumeMultipartUpload(key, q.get("id") ?? "").complete((await req.json()).map((p) => ({ partNumber: p.part, etag: p.etag }))); return say({ bytes: done.size }); }
    if (req.method === "DELETE") { await env.SHELF.delete(key); return say({}); }
    const f = req.method === "HEAD" ? await env.SHELF.head(key) : await env.SHELF.get(key); if (!f) return say({ error: "gone" }, 404);
    // always a download, never a page, whatever is in the file
    return new Response(req.method === "HEAD" ? null : f.body, { headers: { ...heads, "X-Bytes": String(f.size), ...(req.method === "GET" && { "Content-Length": String(f.size) }), "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(pass.name ?? "picture").replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16))}` } });
  },
};
