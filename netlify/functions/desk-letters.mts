/*
 * Letters from the desk. POST {op}:
 *   save {key?, subject, words, picture}, remove {key}   a letter being written
 *   welcome {on, subject, words}                         the welcome email
 *   test {to, key} or {to, welcome}                      one copy, to Ari
 *   bring {people}                                       people from another list, a hundred at a time
 *   person {key, phone, texts, post}                     how else to reach someone
 *   greet {key}                                          the welcome again, for someone it did not reach
 *   pull                                                 take in who has unsubscribed
 *   send {key, count}                                    to everyone; answers {left} while the list is being made ready
 */
import { getStore } from "@netlify/blobs";
import { isIn, KEY, ours } from "../shared/desk.ts";
import { isEmail, phone, type Post } from "../shared/letters.ts";
import { bring, canMail, clean, greet, isOn, missing, POST, pull, Refused, savePost, sendAll, settings, text, tryOut, why, type Coming } from "../shared/list.ts";

const json = (v: unknown, status = 200) => Response.json(v, { status, headers: { "Cache-Control": "no-store" } });
const no = (say: string, status = 400) => json({ error: "no", say }, status);
const time = (v: unknown) => (Number.isFinite(v) && (v as number) > 0 && (v as number) < Date.now() ? (v as number) : undefined);

export default async (req: Request) => {
  if (!isIn(req, process.env.OURANOS_NUMBERS_PASSWORD)) return json({ error: "in" }, 401);
  if (req.method !== "POST" || !ours(req)) return json({ error: "no" }, 405);
  const store = getStore({ name: "desk", consistency: "strong" }), b: any = await req.json().catch(() => null);
  const post = async (): Promise<Post | null> => (typeof b.key === "string" && POST.test(b.key) ? store.get(b.key, { type: "json" }) : null);
  try {
    if (b?.op === "save") {
      try { return json(await savePost(store, b)); } catch (e) { if (typeof e === "string") return no(e, 409); throw e; }
    }
    if (b?.op === "remove") { const old = await post(); if (old?.sent) return no("A letter that has been sent stays here.", 409); if (old) await store.delete(b.key); return json({}); }
    if (b?.op === "welcome") {
      const w = { on: b.on === true, ...clean(b) }, wrong = missing(w); if (wrong) return no(wrong);
      const next = { ...(await settings(store)), welcome: w }; await store.setJSON("mail", next); return json(next);
    }
    if (b?.op === "bring") {
      if (!Array.isArray(b.people) || b.people.length > 100) return no("That list could not be read.");
      const list = b.people.filter((p: any) => isEmail(p?.email) && ["in", "left", "bounced"].includes(p.state)).map((p: any): Coming => ({ email: p.email, name: text(p.name, 120), at: time(p.at) ?? Date.now(), state: p.state, left: time(p.left), phone: phone(p.phone), post: text(p.post, 400) }));
      return json(await bring(store, list));
    }
    if (b?.op === "person") {
      const old = typeof b.key === "string" && KEY.test(b.key) && b.key.startsWith("letter/") ? await store.get(b.key, { type: "json" }) : null; if (!old) return no("That person is no longer there.", 404);
      const number = phone(b.phone), { phone: _, texts: __, post: ___, ...rest } = old; if (text(b.phone, 40) && !number) return no("That phone number could not be read. Check it for missing digits.");
      const address = text(b.post, 400), next = { ...rest, ...(number && { phone: number, ...(b.texts === true && { texts: true }) }), ...(address && { post: address }) }; await store.setJSON(b.key, next);
      return json({ phone: next.phone, texts: next.texts, post: next.post });
    }
    if (!canMail()) return no("Sending is not switched on yet.", 503);
    if (b?.op === "test") {
      if (!isEmail(b.to)) return no("Please give one email address for the test."); const o = b.welcome ? { ...clean(b.welcome), picture: null } : await post(); if (!o) return no("That letter is no longer there.", 404);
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
