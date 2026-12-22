/*
 * Live openings in Ouranos. One small room for each opening: it passes on where people stand and what the host is looking at.
 * Nobody is named and nothing said or done is kept: only the opening's title and time are stored, and those go two days after it.
 *
 *   POST /openings {title, start}   the host makes an opening (header x-key: the host's password)   -> {code}
 *   GET  /openings/CODE             its title and time
 *   GET  /openings/CODE/live        the live line (WebSocket)
 *
 * Guests send   {t:"p",x,z,yaw}  where I am
 * The host also {t:"look",id}    the painting I am looking at, or null    {t:"point",u,v}  a spot on it, or none
 *               {t:"end"}        the opening is over
 * Settings: the secret HOST_KEY is the host's password; ORIGINS lists the sites that may connect.
 */
import { DurableObject } from "cloudflare:workers";

const MOST = 60, BEAT = 200, ROOM = /^[a-z0-9]{10}$/, WORK = /^[a-z0-9-]{1,240}$/;
const num = (v, lim) => (Number.isFinite(v) ? Math.max(-lim, Math.min(lim, Math.round(v * 100) / 100)) : 0);
async function right(given, key) {
  if (!key || typeof given !== "string" || given.length > 200) return false;
  const h = async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [a, b] = await Promise.all([h(given), h(key)]);
  let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}
const allowed = (req, env) => (env.ORIGINS ?? "").split(",").map((s) => s.trim()).includes(req.headers.get("Origin") ?? "");
const json = (req, body, status = 200) => Response.json(body, { status, headers: { "Access-Control-Allow-Origin": req.headers.get("Origin") ?? "null", "Access-Control-Allow-Headers": "content-type, x-key", "Access-Control-Allow-Methods": "GET, POST", Vary: "Origin", "Cache-Control": "no-store" } });

export default {
  async fetch(req, env) {
    if (!allowed(req, env)) return new Response("Not from here", { status: 403 });
    if (req.method === "OPTIONS") return json(req, {});
    const parts = new URL(req.url).pathname.split("/").filter(Boolean), who = req.headers.get("CF-Connecting-IP") ?? "local";
    if (parts[0] !== "openings") return json(req, { error: "nothing here" }, 404);
    if (env.KNOCKS && !(await env.KNOCKS.limit({ key: who })).success) return json(req, { error: "slow down" }, 429);
    if (parts.length === 1 && req.method === "POST") {
      if (!(await right(req.headers.get("x-key"), env.HOST_KEY))) return json(req, { error: "password" }, 401);
      const b = await req.json().catch(() => ({})), start = Number(b.start), title = String(b.title ?? "").trim().slice(0, 80);
      if (!title || !Number.isFinite(start) || Math.abs(start - Date.now()) > 400 * 864e5) return json(req, { error: "title and time" }, 400);
      const code = [...crypto.getRandomValues(new Uint8Array(10))].map((n) => "abcdefghijkmnpqrstuvwxyz23456789"[n % 32]).join("");
      await env.OPENING.getByName(code).setup({ title, start });
      return json(req, { code });
    }
    if (!ROOM.test(parts[1] ?? "") || req.method !== "GET") return json(req, { error: "nothing here" }, 404);
    const room = env.OPENING.getByName(parts[1]);
    if (parts[2] === "live") return req.headers.get("Upgrade") === "websocket" ? room.fetch(req) : json(req, { error: "nothing here" }, 426);
    const about = await room.about();
    return about ? json(req, about) : json(req, { error: "no such opening" }, 404);
  },
};

export class Opening extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.moved = new Set(); this.beat = null; this.paces = new Map(); }
  /** What the host is looking at. Kept with the host's own line, which outlasts the room falling asleep between messages. */
  look() { return this.ctx.getWebSockets().map((w) => w.deserializeAttachment()).find((a) => a?.host)?.look ?? null; }
  async setup(a) { await this.ctx.storage.put("about", a); await this.ctx.storage.setAlarm(Math.max(a.start, Date.now()) + 2 * 864e5); }
  async about() { return (await this.ctx.storage.get("about")) ?? null; }
  async alarm() { for (const w of this.ctx.getWebSockets()) w.close(1000, "over"); await this.ctx.storage.deleteAll(); }

  async fetch() {
    const about = await this.about();
    const [mine, theirs] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(theirs);
    if (!about || this.ctx.getWebSockets().length > MOST) { theirs.close(4000, about ? "full" : "no such opening"); return new Response(null, { status: 101, webSocket: mine }); }
    const used = new Set(this.ctx.getWebSockets().map((w) => w.deserializeAttachment()?.id)); let id = 1; while (used.has(id)) id++;
    theirs.serializeAttachment({ id, host: false, at: null });
    theirs.send(JSON.stringify({ t: "in", you: id, ...about, now: Date.now(), look: this.look(), people: this.people(id) }));
    return new Response(null, { status: 101, webSocket: mine });
  }
  people(but) { return this.ctx.getWebSockets().map((w) => w.deserializeAttachment()).filter((a) => a?.at && a.id !== but).map((a) => [a.id, a.host ? 1 : 0, ...a.at]); }
  tell(msg, but) { const s = JSON.stringify(msg), not = but?.deserializeAttachment()?.id; for (const w of this.ctx.getWebSockets()) if (!but || w.deserializeAttachment()?.id !== not) try { w.send(s); } catch { /* just leaving */ } }
  pass(ws) { // positions go out together, five times a second at most
    this.moved.add(ws.deserializeAttachment().id); // by number: the same line can come as a new object each time
    this.beat ??= setTimeout(() => {
      this.beat = null;
      const p = this.ctx.getWebSockets().map((w) => w.deserializeAttachment()).filter((a) => a?.at && this.moved.has(a.id)).map((a) => [a.id, a.host ? 1 : 0, ...a.at]); this.moved.clear();
      if (p.length) this.tell({ t: "s", p });
    }, BEAT);
  }
  async webSocketMessage(ws, data) {
    const a = ws.deserializeAttachment(); if (!a || typeof data !== "string" || data.length > 600) return;
    // nobody needs to speak more than fifteen times a second
    const now = Date.now(), pace = this.paces.get(a.id) ?? { n: 0, t: now }; this.paces.set(a.id, pace); if (now - pace.t > 1000) { pace.n = 0; pace.t = now; } if (++pace.n > 15) return;
    let m; try { m = JSON.parse(data); } catch { return; }
    if (!m || typeof m !== "object") return;
    if (m.t === "p") { a.at = [num(m.x, 200), num(m.z, 200), num(m.yaw, 7)]; ws.serializeAttachment(a); this.pass(ws); return; }
    if (m.t === "host") {
      if (this.tries > 20 || !(await right(m.key, this.env.HOST_KEY))) { this.tries = (this.tries ?? 0) + 1; ws.send(JSON.stringify({ t: "host", ok: false })); return; }
      a.host = true; ws.serializeAttachment(a); ws.send(JSON.stringify({ t: "host", ok: true })); if (a.at) this.pass(ws); return;
    }
    if (!a.host) return;
    if (m.t === "look") { a.look = typeof m.id === "string" && WORK.test(m.id) ? m.id : null; ws.serializeAttachment(a); this.tell({ t: "look", id: a.look }, ws); }
    if (m.t === "point") this.tell(Number.isFinite(m.u) && Number.isFinite(m.v) ? { t: "point", u: num(m.u, 1), v: num(m.v, 1) } : { t: "point" }, ws);
    if (m.t === "end") { this.tell({ t: "end" }); await this.alarm(); }
  }
  webSocketClose(ws) { this.left(ws); }
  webSocketError(ws) { this.left(ws); }
  left(ws) { const a = ws.deserializeAttachment(); if (!a) return; this.moved.delete(a.id); this.paces.delete(a.id); if (a.host) { this.tell({ t: "look", id: null }, ws); } this.tell({ t: "gone", id: a.id }, ws); }
}
