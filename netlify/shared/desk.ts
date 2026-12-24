/*
 * The studio desk's lock and its papers. One password (OURANOS_NUMBERS_PASSWORD, set in Netlify) opens everything.
 * Signing in leaves a sealed cookie that page scripts cannot read; changing the password signs every device out.
 */
import { phone, type Standing } from "./letters.ts";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const COOKIE = "__Host-desk", DAYS = 30;
const sha = (s: string) => createHash("sha256").update(s).digest();
export const same = (a: string, b: string) => timingSafeEqual(sha(a), sha(b));
const seal = (until: string, pass: string) => createHmac("sha256", sha("desk seal " + pass)).update(until).digest("base64url");

export const cookie = (value: string, seconds: number) => `${COOKIE}=${value}; Path=/; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Strict`;
export function letIn(pass: string, now = Date.now()) {
  const until = String(now + DAYS * 864e5);
  return cookie(`${until}.${seal(until, pass)}`, DAYS * 86400);
}
export function isIn(req: Request, pass: string | undefined, now = Date.now()) {
  const value = (req.headers.get("cookie") ?? "").split(/;\s*/).find((c) => c.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1) ?? "";
  const [until, mark] = value.split(".");
  return Boolean(pass && until && mark && Number(until) > now && same(mark, seal(until, pass)));
}
/** Changes are only taken from our own pages. */
export const ours = (req: Request) => req.headers.get("origin") === new URL(req.url).origin;

export type State = "new" | "answered" | "reserved" | "sold" | "closed";
export const STATES: State[] = ["new", "answered", "reserved", "sold", "closed"];
export type Enquiry = { kind: "enquiry" | "contact"; at: number; name: string; email: string; message: string; about: string; work: string; state: State; note: string; draft: string };
/** Someone on the letters list. `texts` means they agreed to be texted; `post` is a postal address. No state means they get letters. The token is what lets them, and nobody else, leave through a link. */
export type Letter = { at: number; name: string; email: string; from: string; state?: Standing; left?: number; token?: string; welcomed?: number; trouble?: string; rejoined?: boolean; phone?: string; texts?: boolean; post?: string };
const cut = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);

export const personKey = (email: string) => `letter/${sha(email.toLowerCase()).toString("hex").slice(0, 24)}`;
/** Sort a verified form submission into the desk's papers: an enquiry, a letters sign-up, or both. */
export function file(d: Record<string, unknown>, at = Date.now()) {
  const out: { key: string; value: Enquiry | Letter }[] = [], email = cut(d.email, 200), name = cut(d.name, 120), message = cut(d.message, 8000);
  if (message) out.push({
    key: `enquiry/${at}-${randomBytes(4).toString("hex")}`,
    value: {
      kind: d.artwork ? "enquiry" : "contact", at, name, email, message, about: cut(d.artwork || d.topic, 200),
      work: /\/artworks\/([a-z0-9-]{1,240})\/?$/.exec(cut(d.link, 400))?.[1] ?? "", state: "new", note: "", draft: "",
    },
  });
  const number = phone(d.phone);
  if (email && (!message || d.newsletter)) out.push({ key: personKey(email), value: { at, name, email, from: message ? "contact page" : cut(d.source, 40) || "site", ...(number && { phone: number, texts: true }) } });
  return out;
}
/** What may be changed on an enquiry. */
export function change(old: Enquiry, b: any): Enquiry {
  const next = { ...old };
  if (STATES.includes(b.state)) next.state = b.state;
  if (typeof b.note === "string") next.note = b.note.slice(0, 4000);
  if (typeof b.draft === "string") next.draft = b.draft.slice(0, 12000);
  return next;
}
export const KEY = /^(enquiry\/\d{10,16}-[0-9a-f]{8}|letter\/[0-9a-f]{24}|note\/\d{10,16})$/;
