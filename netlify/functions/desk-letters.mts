/*
 * Letters from the desk. POST {op}:
 *   save {key?, subject, words, picture}, remove {key}   a letter being written
 *   welcome {on, subject, words}                         the welcome email
 *   test {to, key} or {to, welcome}                      one copy, to Ari
 *   bring {people}                                       people from another list, a hundred at a time
 *   greet {key}                                          the welcome again, for someone it did not reach
 *   pull                                                 take in who has unsubscribed
 *   send {key, count}                                    to everyone; answers {left} while the list is being made ready
 */
import { randomBytes } from "node:crypto";
import { getStore } from "@netlify/blobs";
import { isIn, KEY, ours } from "../shared/desk.ts";
import { isEmail, type Picture, type Post } from "../shared/letters.ts";
import { bring, canMail, greet, isOn, pull, Refused, sendAll, settings, tryOut, why, type Coming } from "../shared/list.ts";

const json = (v: unknown, status = 200) => Response.json(v, { status, headers: { "Cache-Control": "no-store" } });
const no = (say: string, status = 400) => json({ error: "no", say }, status);
const POST = /^post\/\d{10,16}-[0-9a-f]{8}$/, text = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
const words = (b: any) => ({ subject: text(b.subject, 200).replace(/\s+/g, " "), words: text(b.words, 30_000) });
const time = (v: unknown) => (Number.isFinite(v) && (v as number) > 0 && (v as number) < Date.now() ? (v as number) : undefined);
function picture(p: any): Picture | null {
  return p && typeof p.path === "string" && /^(\/pictures\/|https:\/\/raw\.githubusercontent\.com\/enki-verse\/arized-website\/)[^\s"<>]+$/.test(p.path) && /^[a-z0-9-]{1,240}$/.test(p.work) ? { path: p.path, title: text(p.title, 200), work: p.work } : null;
}
const missing = (o: { subject: string; words: string }) => (!o.subject ? "It needs a subject first." : !o.words ? "It needs some words first." : /\[name\]/.test(o.subject) ? "[name] works in the letter, but not in the subject." : "");

export default async (req: Request) => {
  if (!isIn(req, process.env.OURANOS_NUMBERS_PASSWORD)) return json({ error: "in" }, 401);
  if (req.method !== "POST" || !ours(req)) return json({ error: "no" }, 405);
  const store = getStore({ name: "desk", consistency: "strong" }), b: any = await req.json().catch(() => null);
  const post = async (): Promise<Post | null> => (typeof b.key === "string" && POST.test(b.key) ? store.get(b.key, { type: "json" }) : null);
  try {
    if (b?.op === "save") {
      const old = b.key ? await post() : null; if (b.key && !old) return no("That letter is no longer there.", 404); if (old?.sent) return no("That letter has already been sent.", 409);
      const key = b.key ?? `post/${Date.now()}-${randomBytes(4).toString("hex")}`, next: Post = { at: Date.now(), ...words(b), picture: picture(b.picture) };
      await store.setJSON(key, next); return json({ key, ...next });
    }
    if (b?.op === "remove") { const old = await post(); if (old?.sent) return no("A letter that has been sent stays here.", 409); if (old) await store.delete(b.key); return json({}); }
    if (b?.op === "welcome") {
      const w = { on: b.on === true, ...words(b) }, wrong = missing(w); if (wrong) return no(wrong);
      const next = { ...(await settings(store)), welcome: w }; await store.setJSON("mail", next); return json(next);
    }
    if (b?.op === "bring") {
      if (!Array.isArray(b.people) || b.people.length > 100) return no("That list could not be read.");
      const list = b.people.filter((p: any) => isEmail(p?.email) && ["in", "left", "bounced"].includes(p.state)).map((p: any): Coming => ({ email: p.email, name: text(p.name, 120), at: time(p.at) ?? Date.now(), state: p.state, left: time(p.left) }));
      return json(await bring(store, list));
    }
    if (!canMail()) return no("Sending is not switched on yet.", 503);
    if (b?.op === "test") {
      if (!isEmail(b.to)) return no("Please give one email address for the test."); const o = b.welcome ? { ...words(b.welcome), picture: null } : await post(); if (!o) return no("That letter is no longer there.", 404);
      const wrong = missing(o); if (wrong) return no(wrong);
      await tryOut(o, b.to); await store.setJSON("mail", { ...(await settings(store)), test: b.to }); return json({});
    }
    if (b?.op === "greet") {
      if (typeof b.key !== "string" || !KEY.test(b.key) || !b.key.startsWith("letter/")) return no("That person is no longer there.");
      const p = await store.get(b.key, { type: "json" }); if (!p || !isOn(p)) return no("That person is not on the list.", 404);
      const trouble = await greet(store, { key: b.key, ...p }, (await settings(store)).welcome); return trouble ? no(trouble, 502) : json({});
    }
    if (b?.op === "pull") return json({ gone: (await pull(store)).gone });
    if (b?.op === "send") {
      const o = await post(); if (!o) return no("That letter is no longer there.", 404); const wrong = missing(o); if (wrong) return no(wrong);
      const r = await sendAll(store, b.key, Number(b.count)); return r.say ? no(r.say, 409) : json(r);
    }
    return json({ error: "op" }, 400);
  } catch (e) {
    console.error("Letters:", e instanceof Refused ? `${e.status} ${e.kind} ${e.message}` : e);
    return no(why(e), 502);
  }
};
export const config = { path: "/api/desk/letters", rateLimit: { windowSize: 60, windowLimit: 120, aggregateBy: ["ip", "domain"] } };
