/** Reads what Mailchimp gives when a list is exported: a zip with one file for each kind of contact. Nothing leaves the browser until Ari says so. */
import { isEmail, phone } from "../../../netlify/shared/letters";
import type { Coming } from "../../../netlify/shared/list";

export type Found = { people: Coming[]; never: number; bad: number; unknown: string[]; sheets: { name: string; count: number; kind: string }[] };

export function csv(s: string): Record<string, string>[] {
  const rows: string[][] = [[]]; let cell = "", quoted = false; s = s.replace(/^\uFEFF/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) { if (c !== '"') cell += c; else if (s[i + 1] === '"') { cell += c; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === "," || c === "\n") { rows.at(-1)!.push(cell.trim()); cell = ""; if (c === "\n") rows.push([]); }
    else if (c !== "\r") cell += c;
  }
  rows.at(-1)!.push(cell.trim());
  const head = rows.shift()!.map((h) => h.toLowerCase());
  return rows.filter((r) => r.some(Boolean)).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}
/** The files in a zip. */
export async function unzip(b: ArrayBuffer): Promise<{ name: string; text: string }[]> {
  const v = new DataView(b), out: { name: string; text: string }[] = []; let end = v.byteLength - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error("not a zip");
  for (let n = v.getUint16(end + 10, true), at = v.getUint32(end + 16, true); n > 0; n--) {
    const how = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), long = v.getUint16(at + 28, true), from = v.getUint32(at + 42, true), name = new TextDecoder().decode(new Uint8Array(b, at + 46, long));
    const start = from + 30 + v.getUint16(from + 26, true) + v.getUint16(from + 28, true), data = new Blob([b.slice(start, start + size)]);
    if (/\.csv$/i.test(name)) out.push({ name, text: await new Response(how ? data.stream().pipeThrough(new DecompressionStream("deflate-raw")) : data.stream()).text() });
    at += 46 + long + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
  }
  return out;
}
/** What a contact's row says about reaching them by phone or post. Headings are whatever Ari called them in Mailchimp. */
function reach(r: Record<string, string>) {
  const heads = Object.keys(r), find = (re: RegExp, not = /email|e-mail|\bip\b|_ip$/) => heads.filter((h) => re.test(h) && !not.test(h)).map((h) => r[h]).filter(Boolean);
  const numbers = [...find(/mobile|cell/), ...find(/phone|sms/, /consent|status|optin|opt-in|email/)].map(phone).filter(Boolean);
  const parts = [...find(/address/), ...find(/^(suburb|town|city)$/), ...find(/^(state|province)$/), ...find(/^(post ?code|postal code|zip|zip ?code)$/)], post = [...new Set(parts)].join(", ").replace(/\s*\n\s*|\s{2,}/g, ", ").replace(/(, )+/g, ", ");
  return { ...(numbers[0] && { phone: numbers[0] }), ...(find(/address/).length > 0 && { post }) };
}
const when = (s = "") => { const t = Date.parse(/^\d{4}-\d\d-\d\d \d\d:\d\d(:\d\d)?$/.test(s) ? s.replace(" ", "T") + "Z" : s); return Number.isFinite(t) ? t : undefined; };
export async function read(files: File[]): Promise<Found> {
  const sheets: { name: string; text: string }[] = [], got = new Map<string, Coming>(), out: Found = { people: [], never: 0, bad: 0, unknown: [], sheets: [] };
  for (const f of files) sheets.push(...(/\.zip$/i.test(f.name) ? await unzip(await f.arrayBuffer()) : [{ name: f.name, text: await f.text() }]));
  const rank = { in: 0, bounced: 1, left: 2 };
  for (const { name, text } of sheets) {
    const rows = csv(text), head = rows[0] ?? {}; if (!rows.length) continue;
    // The kind is in the file's name. The columns can't be relied on for it: a file of subscribed people may have an empty column for when they left.
    const file = name.split("/").pop()!, kind = /unsubscribed|non-?subscribed|cleaned|subscribed/i.exec(file)?.[0].toLowerCase();
    if (/(^|\/)sms/i.test(name)) continue; // who agreed to text messages, which says nothing about email
    if (!kind || !("email address" in head || "email" in head)) { out.unknown.push(name); continue; }
    out.sheets.push({ name: file, count: rows.length, kind: kind.startsWith("non") ? "never signed up" : kind === "cleaned" ? "address not working" : kind });
    if (kind.startsWith("non")) { out.never += rows.length; continue; }
    const state = kind === "subscribed" ? "in" : kind === "cleaned" ? "bounced" : "left";
    for (const r of rows) {
      const email = r["email address"] || r.email; if (!isEmail(email)) { out.bad++; continue; }
      const p: Coming = { email, name: [r["first name"], r["last name"]].filter(Boolean).join(" "), at: when(r.confirm_time) ?? when(r.optin_time) ?? Date.now(), state, left: when(r.unsub_time) ?? when(r.clean_time), ...(state === "in" && reach(r)) }, had = got.get(email.toLowerCase());
      if (!had || rank[state] > rank[had.state]) got.set(email.toLowerCase(), p);
    }
  }
  out.people = [...got.values()]; return out;
}
