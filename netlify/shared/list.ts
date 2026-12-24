/*
 * The people who get Ari's letters, and Resend, which delivers them. Works once RESEND_API_KEY is in Netlify (a key with full access).
 * The desk's own list is the one that counts. Before each letter Resend's copy is made to match it, after taking in anyone who has unsubscribed there.
 */
import { randomBytes } from "node:crypto";
import type { Store } from "@netlify/blobs";
import { personKey, type Letter } from "./desk.ts";
import { first, firstMail, FROM, LEAVE, mayReturn, NAME, render, REPLY, type Mail, type Picture, type Post } from "./letters.ts";

export const canMail = () => Boolean(process.env.RESEND_API_KEY);
export const siteUrl = () => (process.env.URL || "https://arized-v2.netlify.app").replace(/^http:(?!\/\/localhost)/, "https:").replace(/\/$/, ""); // Netlify may give its own address as http, and unsubscribe links must be https
export const settings = async (store: Store): Promise<Mail> => { const d = firstMail(), s = await store.get("mail", { type: "json" }); return { ...d, ...s, welcome: { ...d.welcome, ...s?.welcome } }; };

export class Refused extends Error { status: number; kind: string; constructor(status: number, kind: string, message: string) { super(message); this.status = status; this.kind = kind; } }
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let next = 0;
async function call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<any> {
  for (let i = 0; ; i++) {
    const now = Date.now(), at = Math.max(now, next); next = at + 125; if (at > now) await wait(at - now); // Resend takes ten requests a second
    const r = await fetch((process.env.RESEND_API_URL || "https://api.resend.com") + path, { method, signal: AbortSignal.timeout(15_000), headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`, "Content-Type": "application/json", ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    const v = await r.json().catch(() => null);
    if (r.ok) return v;
    if (r.status === 429 && !/quota/.test(v?.name) && i < 3) { await wait(1100); continue; }
    throw new Refused(r.status, String(v?.name ?? ""), String(v?.message ?? r.statusText));
  }
}
/** What to tell Ari when Resend says no. */
export function why(e: unknown) {
  if (!(e instanceof Refused)) return "Resend could not be reached. Please try again in a minute.";
  if (/quota/.test(e.kind)) return "Resend's limit of 100 single emails a day has been reached. Please try again tomorrow.";
  if (/verif|domain/i.test(e.message)) return "Resend doesn't recognise arized.art yet. Its domain setup has to be finished first.";
  if (e.status === 401 || /key|permission/.test(e.kind)) return "The Resend key in Netlify was not accepted. It needs to be one with full access.";
  return `Resend did not take that: ${e.message.slice(0, 200)}`;
}

type Person = Letter & { key: string };
export async function people(store: Store): Promise<Person[]> {
  const keys = (await store.list({ prefix: "letter/" })).blobs.map((b) => b.key), out: Person[] = [];
  for (let i = 0; i < keys.length; i += 50) out.push(...(await Promise.all(keys.slice(i, i + 50).map(async (key) => { const v = await store.get(key, { type: "json" }); return v && { key, ...v }; }))).filter(Boolean));
  return out;
}
const keep = ({ key, ...v }: Person, store: Store) => store.setJSON(key, v);
export const isOn = (p: Letter) => (p.state ?? "in") === "in";

/* joining, and the welcome */
/** Someone signed up on the site. Gives the person when they are new to the list, or back on it. */
export async function join(store: Store, key: string, l: Letter): Promise<Person | null> {
  const old: Letter | null = await store.get(key, { type: "json" });
  if (old && isOn(old)) { if ((!old.name && l.name) || l.phone) await store.setJSON(key, { ...old, name: old.name || l.name, ...(l.phone && { phone: l.phone, texts: true }) }); return null; }
  const p: Person = { key, ...(old?.phone && { phone: old.phone }), ...(old?.post && { post: old.post }), ...l, token: old?.token ?? randomBytes(16).toString("base64url"), ...(old && { rejoined: true, welcomed: old.welcomed }) };
  await keep(p, store); return p;
}
const single = (o: Pick<Post, "subject" | "words" | "picture">, to: string, name: string, leave: string) => ({ from: FROM, to: [to], reply_to: REPLY, subject: o.subject, ...render(o, siteUrl(), { name: first(name) || "there", leave }) });
/** Send the welcome to one person. What went wrong, if anything did, stays on their line at the desk. */
export async function greet(store: Store, p: Person, w: { subject: string; words: string }) {
  if (p.welcomed && Date.now() - p.welcomed < 864e5) return;
  const token = p.token ?? randomBytes(16).toString("base64url"), leave = `${siteUrl()}/letters/leave?p=${p.key.slice(7)}&t=${token}`;
  if (!p.token) await keep({ ...p, token }, store); // the link has to work the moment the email lands
  let trouble = "";
  try {
    await call("POST", "/emails", { ...single({ ...w, picture: null }, p.email, p.name, leave), headers: { "List-Unsubscribe": `<${leave}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } }, { "Idempotency-Key": `welcome-${p.key.slice(7)}-${new Date().toISOString().slice(0, 10)}` });
  } catch (e) { if (!(e instanceof Refused && e.status === 409)) { console.error("Welcome:", e instanceof Error ? e.message : e); trouble = why(e); } }
  const now: Letter | null = await store.get(p.key, { type: "json" }); if (!now) return trouble; // removed meanwhile
  const { trouble: _, ...rest } = now; await store.setJSON(p.key, trouble ? { ...rest, trouble } : { ...rest, welcomed: Date.now() });
  return trouble;
}
export const tryOut = (o: Pick<Post, "subject" | "words" | "picture">, to: string) => call("POST", "/emails", single({ ...o, subject: `[Test] ${o.subject}` }, to, "Ari", `${siteUrl()}/letters/leave?test`));

/* leaving */
export async function leave(store: Store, p: Person) {
  if (isOn(p)) { const { rejoined: _, ...rest } = p; await keep({ ...rest, state: "left", left: Date.now() }, store); }
  if (canMail()) await call("PATCH", `/contacts/${encodeURIComponent(p.email)}`, { unsubscribed: true }).catch(() => {}); // not there yet, or put right before the next letter
}

/* the copy at Resend */
type Contact = { id: string; email: string; unsubscribed: boolean };
async function contacts(segment = ""): Promise<Map<string, Contact>> {
  const out = new Map<string, Contact>();
  for (let after = ""; ; ) {
    const r = await call("GET", `/contacts?limit=100${segment && `&segment_id=${segment}`}${after && `&after=${after}`}`);
    for (const c of r.data as Contact[]) out.set(c.email.toLowerCase(), c);
    if (!r.has_more || !r.data.length) return out;
    after = r.data.at(-1).id;
  }
}
/** Take in everyone who has unsubscribed through a letter. */
export async function pull(store: Store, list?: Person[]) {
  const [there, here] = [await contacts(), list ?? (await people(store))]; let gone = 0;
  for (const p of here) if (isOn(p) && !p.rejoined && there.get(p.email.toLowerCase())?.unsubscribed) { p.state = "left"; p.left = Date.now(); await keep(p, store); gone++; }
  return { there, here, gone };
}
const SEGMENT = "Ari's letters";
async function segment(store: Store): Promise<string> {
  const all = (await call("GET", "/segments")).data as { id: string; name: string }[], known = await store.get("segment", { type: "text" }), found = all.find((s) => s.id === known) ?? all.find((s) => s.name === SEGMENT);
  const id = found?.id ?? (await call("POST", "/segments", { name: SEGMENT })).id; if (id !== known) await store.set("segment", id); return id;
}
/** Make Resend's copy match the desk. Stops after a few seconds and says how much is left, so that a long list never runs out of time. */
export async function prepare(store: Store, budget = 6000) {
  const start = Date.now(), seg = await segment(store), { there, here } = await pull(store), inside = await contacts(seg), jobs: (() => Promise<unknown>)[] = [], on = new Set<string>();
  for (const p of here) {
    const e = p.email.toLowerCase(), c = there.get(e);
    if (!isOn(p)) { if (c && !c.unsubscribed) jobs.push(() => call("PATCH", `/contacts/${c.id}`, { unsubscribed: true })); continue; }
    on.add(e);
    if (!c) jobs.push(async () => {
      try { await call("POST", "/contacts", { email: p.email, ...(first(p.name) && { first_name: first(p.name) }), unsubscribed: false, segments: [{ id: seg }] }); }
      catch (x) { if (!(x instanceof Refused && (x.status === 400 || x.status === 422) && /email/i.test(x.message))) throw x; await keep({ ...p, state: "bounced" }, store); }
    });
    else {
      if (c.unsubscribed) jobs.push(() => call("PATCH", `/contacts/${c.id}`, { unsubscribed: false })); // only when they have signed up again since
      if (!inside.has(e)) jobs.push(() => call("POST", `/contacts/${c.id}/segments/${seg}`));
    }
    if (p.rejoined) jobs.push(() => { const { rejoined: _, ...rest } = p; return keep(rest, store); });
  }
  for (const [e, c] of inside) if (!on.has(e)) jobs.push(() => call("DELETE", `/contacts/${c.id}/segments/${seg}`));
  let done = 0; while (done < jobs.length && Date.now() - start < budget) await jobs[done++]();
  return { segment: seg, left: jobs.length - done, changed: done, count: on.size };
}

/* writing */
export const POST = /^post\/\d{10,16}-[0-9a-f]{8}$/, text = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
export const clean = (b: any) => ({ subject: text(b.subject, 200).replace(/\s+/g, " "), words: text(b.words, 30_000) });
function picture(p: any): Picture | null {
  return p && typeof p.path === "string" && /^(\/pictures\/|https:\/\/raw\.githubusercontent\.com\/enki-verse\/arized-website\/)[^\s"<>]+$/.test(p.path) && /^[a-z0-9-]{1,240}$/.test(p.work) ? { path: p.path, title: text(p.title, 200), work: p.work } : null;
}
export const missing = (o: { subject: string; words: string }) => (!o.subject ? "It needs a subject first." : !o.words ? "It needs some words first." : /\[name\]/.test(o.subject) ? "[name] works in the letter, but not in the subject." : "");
/** Keep a letter that is being written. Throws a sentence for Ari when it can't be. */
export async function savePost(store: Store, b: any): Promise<Post & { key: string }> {
  if (b.key) { const old: Post | null = POST.test(b.key) ? await store.get(b.key, { type: "json" }) : null; if (!old) throw "That letter is no longer there."; if (old.sent) throw "That letter has already been sent."; }
  const key: string = b.key ?? `post/${Date.now()}-${randomBytes(4).toString("hex")}`, next: Post = { at: Date.now(), ...clean(b), picture: picture(b.picture) };
  await store.setJSON(key, next); return { key, ...next };
}

/* sending */
/** Send a letter to everyone on the list, once. `count` is how many people Ari was told it would go to. */
export async function sendAll(store: Store, key: string, count: number): Promise<{ left?: number; count?: number; sent?: Post["sent"]; say?: string }> {
  const post: Post | null = await store.get(key, { type: "json" }); if (!post) return { say: "That letter is no longer there." };
  if (post.sent) return { sent: post.sent };
  const id = key.slice(5), name = `${post.subject.slice(0, 80)} (${id})`, mark = async (n: number) => { const sent = { at: Date.now(), count: n }; await store.setJSON(key, { ...post, sent }); return { sent }; };
  const claim = `sending/${id}`, held = await store.getWithMetadata(claim, { type: "json" });
  if (held) { // a send was begun and its end was never heard: look before doing anything twice
    const b = ((await call("GET", "/broadcasts")).data as { id: string; name: string; status: string }[]).find((x) => x.name?.endsWith(`(${id})`));
    if (b) { if (b.status === "draft") await call("POST", `/broadcasts/${b.id}/send`, {}); return mark(held.data.count); }
    if (Date.now() - held.data.at < 120_000) return { say: "This letter is already being sent. Please look again in two minutes." };
  }
  const p = await prepare(store); if (p.left) return { left: p.left };
  if (p.changed) { const again = await prepare(store); if (again.left || again.changed) return { left: again.left || 1 }; p.count = again.count; }
  if (!p.count) return { say: "There is nobody on the list yet." };
  if (p.count !== count) return { count: p.count };
  const { modified } = await store.setJSON(claim, { at: Date.now(), count: p.count }, held?.etag ? { onlyIfMatch: held.etag } : { onlyIfNew: true });
  if (!modified) return { say: "This letter is already being sent. Please look again in two minutes." };
  try { await call("POST", "/broadcasts", { name, segment_id: p.segment, from: FROM, reply_to: REPLY, subject: post.subject, ...render(post, siteUrl(), { name: NAME, leave: LEAVE }), send: true }); }
  catch (e) {
    if (e instanceof Refused && e.status < 500) { await store.delete(claim); throw e; }
    console.error("Letter:", e instanceof Error ? e.message : e);
    return { say: "Resend did not answer, so it isn't certain the letter went. Wait two minutes, then press Send again: it checks first, and never sends the same letter twice." };
  }
  return mark(p.count);
}

/* bringing a list across */
export type Coming = { email: string; name: string; at: number; state: "in" | "left" | "bounced"; left?: number; phone?: string; post?: string };
/** Add people from another list. Whoever has left, here or there, stays off, unless they signed up here after leaving there, or were only marked as gone by an earlier list (see mayReturn). */
export async function bring(store: Store, list: Coming[]) {
  const out = { added: 0, already: 0, off: 0, filled: 0 }, posts: Post[] = (await Promise.all((await store.list({ prefix: "post/" })).blobs.map((b) => store.get(b.key, { type: "json" })))).filter(Boolean);
  await Promise.all(list.map(async (c) => {
    const key = personKey(c.email), old: Letter | null = await store.get(key, { type: "json" });
    if (c.state === "in") { // a number from another list comes without a yes to texts
      const more = { ...(c.phone && !old?.phone && { phone: c.phone }), ...(c.post && !old?.post && { post: c.post }) }, some = Object.keys(more).length > 0;
      if (old && isOn(old)) { out.already++; if (some) { out.filled++; await store.setJSON(key, { ...old, ...more }); } return; } if (old && !mayReturn(old, posts)) { out.off++; return; }
      if (old) { const { state: _, left: __, ...rest } = old; await store.setJSON(key, { ...rest, name: rest.name || c.name, ...more }); out.added++; return; }
      await store.setJSON(key, { at: c.at, name: c.name, email: c.email, from: "Mailchimp", token: randomBytes(16).toString("base64url"), ...more }); out.added++; return;
    }
    out.off++; if (old && (!isOn(old) || old.at > (c.left ?? Infinity))) return;
    await store.setJSON(key, { ...(old ?? { at: c.at, name: c.name, email: c.email, from: "Mailchimp" }), state: c.state, left: c.left ?? Date.now() });
  }));
  return out;
}
