/*
 * Letting Claude in. Claude connects the way it does to any other service (OAuth): Ari types the desk's password on a page of this site
 * and ticks what Claude may do, and Claude is given keys of its own that open nothing else.
 * Only Claude's own address is ever sent a key. What is kept here is a seal of each key, made with the desk's password, so changing the password ends every connection.
 */
import { createHash, createHmac, randomBytes } from "node:crypto";
import { getStore, type Store } from "@netlify/blobs";
import { same } from "./desk.ts";

export const CLIENT = "claude", CALLBACK = "https://claude.ai/api/mcp/auth_callback";
/** What Ari can allow. Reading the numbers, paintings and letters comes with the connection itself. */
export const CAN = {
  enquiries: ["Read enquiries and prepare replies", "Drafts wait on your desk. Claude can't send them."],
  names: ["See the names and email addresses on enquiries", "Off, Claude sees [name] in their place."],
  paintings: ["Change paintings, exhibitions and the sale", "Changes wait on your desk until they're published."],
  letters: ["Write newsletter drafts, and send tests to you", "Only you can send one to your list. Claude sees how many people are on it, never who."],
  publish: ["Publish changes to the public site", "Off, you press Publish yourself."],
} as const;
export type May = keyof typeof CAN;
export const USUAL: May[] = ["enquiries", "paintings", "letters"];
export const allowed = (v: unknown): May[] => (Object.keys(CAN) as May[]).filter((k) => Array.isArray(v) && v.includes(k));

export type Grant = { made: number; seen: number; can: May[]; resource: string; access: string; until: number; refresh: string; before?: string; turned: number };
const HOUR = 36e5, IDLE = 90 * 864e5, pass = () => process.env.OURANOS_NUMBERS_PASSWORD;
export const shelf = () => getStore({ name: "claude", consistency: "strong" });
const seal = (s: string) => createHmac("sha256", createHash("sha256").update("claude " + pass()).digest()).update(s).digest("base64url");
const secret = () => randomBytes(32).toString("base64url"), ID = /^[0-9a-f]{16}$/;
/** This site's own address, as Claude knows it. */
export const home = (req: Request) => new URL(req.url).origin.replace(/^http:(?!\/\/localhost)/, "https:");
export const door = (req: Request) => `${home(req)}/mcp`;

/** A code that Claude swaps for its keys: good for five minutes, and once. */
export async function code(o: { can: May[]; resource: string; challenge: string }) {
  const id = randomBytes(8).toString("hex"), s = secret(); await shelf().setJSON(`code/${id}`, { ...o, mark: seal(s), until: Date.now() + 3e5 }); return `${id}.${s}`;
}
const keys = (id: string) => { const a = secret(), r = secret(); return { give: { access_token: `${id}.${a}`, token_type: "Bearer", expires_in: 3600, refresh_token: `${id}.${r}` }, keep: { access: seal(a), refresh: seal(r), until: Date.now() + HOUR } }; };
const split = (v: unknown) => { const [id, s, more] = String(v ?? "").split("."); return ID.test(id) && s && more === undefined ? { id, s } : null; };
export async function redeem(v: unknown, verifier: unknown) {
  const p = split(v), store = shelf(), had = p && pass() ? await store.getWithMetadata(`code/${p.id}`, { type: "json" }) : null; if (!p || !had) return null;
  const c = had.data, right = !c.used && c.until > Date.now() && same(c.mark, seal(p.s)) && typeof verifier === "string" && same(c.challenge, createHash("sha256").update(verifier).digest("base64url"));
  const { modified } = await store.setJSON(`code/${p.id}`, { ...c, used: true }, { onlyIfMatch: had.etag! }); // one try, right or wrong
  await store.delete(`code/${p.id}`); if (!right || !modified) return null;
  const id = randomBytes(8).toString("hex"), k = keys(id), now = Date.now();
  await store.setJSON(`grant/${id}`, { made: now, seen: now, turned: now, can: c.can, resource: c.resource, ...k.keep } satisfies Grant);
  return k.give;
}
export async function renew(v: unknown) {
  const p = split(v), store = shelf(); if (!p || !pass()) return null;
  for (let i = 0; i < 3; i++) {
    const had = await store.getWithMetadata(`grant/${p.id}`, { type: "json" }), g: Grant | undefined = had?.data; if (!g || Date.now() - g.seen > IDLE) return null;
    const mark = seal(p.s), now = same(mark, g.refresh), late = Boolean(g.before && same(mark, g.before));
    if (!now && !late) return null;
    if (late && Date.now() - g.turned > 12e4) { await store.delete(`grant/${p.id}`); return null; } // an old key turning up again means that someone has a copy
    const k = keys(p.id), { modified } = await store.setJSON(`grant/${p.id}`, { ...g, ...k.keep, before: mark, turned: Date.now(), seen: Date.now() }, { onlyIfMatch: had!.etag! });
    if (modified) return k.give;
  }
  return null;
}
/** Who is knocking: the connection this request belongs to, or nothing. */
export async function known(req: Request, store: Store = shelf()): Promise<(Grant & { id: string }) | null> {
  const p = split(/^Bearer (\S+)$/i.exec(req.headers.get("authorization") ?? "")?.[1]); if (!p || !pass()) return null;
  const g: Grant | null = await store.get(`grant/${p.id}`, { type: "json" });
  return g && g.until > Date.now() && g.resource === door(req) && same(g.access, seal(p.s)) ? { ...g, id: p.id } : null;
}
export async function grants(store = shelf()) {
  return (await Promise.all((await store.list({ prefix: "grant/" })).blobs.map(async (b) => { const g: Grant | null = await store.get(b.key, { type: "json" }); return g && { id: b.key.slice(6), made: g.made, seen: g.seen, can: g.can }; }))).filter((g) => !!g).sort((a, b) => b.made - a.made);
}
/** What Claude has done, newest first. Only changes are written down, not what it read. */
export async function wrote(store: Store, what: string) {
  await store.setJSON(`did/${Date.now()}-${randomBytes(3).toString("hex")}`, { at: Date.now(), what: what.slice(0, 300) });
  const old = (await store.list({ prefix: "did/" })).blobs.map((b) => b.key).sort().slice(0, -200); await Promise.all(old.map((k) => store.delete(k)));
}
export const diary = async (store = shelf()): Promise<{ at: number; what: string }[]> => (await Promise.all((await store.list({ prefix: "did/" })).blobs.map((b) => b.key).sort().reverse().slice(0, 30).map((k) => store.get(k, { type: "json" })))).filter(Boolean);
