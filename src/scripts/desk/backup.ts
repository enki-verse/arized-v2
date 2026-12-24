/** The backup: every painting's pictures and a list of their details, as zip files to put in Google Drive or on a disk. After the first, only what is new. */
import { stateOf, type Artwork } from "../../../netlify/shared/site";
import { source } from "../../lib/picture";
import { $, button, desk, el, isHidden, say, send } from "./ui";
import { zip, type Entry } from "./zip";

/** One zip holds about this much, so that a browser can make it and a slow connection can carry it. */
const PART = 1e9, DUE = 30 * 864e5;
type Item = { key: string; work: Artwork; name: string; bytes: number; at: number };
/** What a backup should hold: each painting's full-size files, or the website's picture where there are none. */
function items(): Item[] {
  return desk.now.works.flatMap((w): Item[] => { const own = desk.papers.originals[w.id] ?? []; return own.length ? own.map((o) => ({ key: o.key, work: w, name: o.name, bytes: o.bytes, at: o.at })) : w.images.large ? [{ key: w.images.large, work: w, name: `website picture.${/\.(\w+)$/.exec(w.images.large)?.[1] ?? "jpg"}`, bytes: 0, at: Date.parse(w.dateAdded ?? "") || Date.now() }] : []; });
}
const fresh = () => { const had = new Set(desk.papers.backup.keys); return items().filter((i) => !had.has(i.key)); };
const day = (at: number) => new Date(at).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
/** For the Today page. */
export function backupStands() {
  const { at } = desk.papers.backup, n = fresh().length;
  return { big: !at ? "None yet" : n ? `${n} new` : "Up to date", small: !at ? "Make your first one" : n && Date.now() - at > DUE ? `Time for one. The last was ${day(at)}` : `Last one ${day(at)}` };
}

const clean = (s: string) => s.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().replace(/^\.+|\.+$/g, "").slice(0, 120) || "Untitled";
const STATE = { available: "For sale", reserved: "Reserved", sold: "Sold", unavailable: "Not for sale" };
function sheet() {
  const cell = (v: unknown) => { const s = String(v ?? ""); return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };
  const rows = desk.now.works.map((w) => [w.title, w.year, w.medium, w.dimensions, STATE[stateOf(w)], w.price, desk.now.shows.filter((s) => s.artworks.includes(w.id)).map((s) => `${s.name} (${s.year})`).join("; "), w.description, isHidden(w.id) ? "no" : "yes", (desk.papers.originals[w.id] ?? []).map((o) => `${o.name}${o.w ? ` (${o.w} x ${o.h} pixels)` : ""}`).join("; "), w.id]);
  return new Blob(["\ufeff", [["Title", "Year", "Medium", "Size, width x height", "Status", "Price in US$", "Exhibitions", "Words", "On the website", "Full-size pictures", "Id"], ...rows].map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" });
}
async function bring(i: Item): Promise<Blob | null> {
  for (let n = 0; n < 3; n++) {
    const at = i.bytes ? (await send("/api/desk/original", { get: i.key }))?.at : source(i.key), r = at && await fetch(at).catch(() => null), b: Blob | null = r?.ok ? await r.blob().catch(() => null) : null;
    if (b && b.size && (!i.bytes || b.size === i.bytes)) return b;
    await new Promise((f) => setTimeout(f, 1500 * (n + 1)));
  }
  return null;
}
const save = (b: Blob, name: string) => { const a = el("a", { href: URL.createObjectURL(b), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e5); };

let busy = false, made: { keys: string[]; files: string[]; missing: string[] } | null = null;
async function make(list: Item[], b: HTMLButtonElement) {
  busy = true; b.parentElement!.querySelectorAll("button").forEach((x) => { x.disabled = true; });
  const now = new Date(), stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`, folders = new Map<string, string>(), used = new Set<string>(), out = { keys: [] as string[], files: [] as string[], missing: [] as string[] };
  const folder = (w: Artwork) => { let f = folders.get(w.id); if (!f) { f = clean(`${w.title} (${w.year})`); if ([...folders.values()].some((x) => x.toLowerCase() === f!.toLowerCase())) f += ` ${w.id}`; folders.set(w.id, f); } return f; };
  let part: Entry[] = [{ name: "paintings.csv", body: sheet(), at: +now }], size = 0;
  const close = async () => { const name = `Ari paintings ${stamp} part ${out.files.length + 1}.zip`; save(await zip(part), name); out.files.push(name); part = []; size = 0; };
  try {
    for (const [n, i] of list.entries()) {
      b.textContent = `Fetching ${n + 1} of ${list.length}…`; const body = await bring(i); if (!body) { out.missing.push(i.work.title); continue; }
      if (size && size + body.size > PART) await close();
      let name = `${folder(i.work)}/${clean(i.name)}`; for (let k = 2; used.has(name.toLowerCase()); k++) name = `${folder(i.work)}/${k} ${clean(i.name)}`; used.add(name.toLowerCase());
      part.push({ name, body, at: i.at }); size += body.size; out.keys.push(i.key);
    }
    b.textContent = "Packing…"; if (part.length) await close(); made = out;
  } catch { say("The backup could not be finished. Please try again, on a computer if this is a phone."); }
  busy = false; backup();
}
export function backup() {
  if (busy) return;
  const { at, keys } = desk.papers.backup, all = items(), some = fresh(), box = $("bOut");
  if (made) {
    const m = made; box.replaceChildren(el("p", { textContent: `${m.files.length === 1 ? "One file is" : `${m.files.length} files are`} in your Downloads folder: ${m.files.join(", ")}. Move ${m.files.length === 1 ? "it" : "them"} to Google Drive or a disk, then press the button.` }), ...(m.missing.length ? [el("p", { className: "warn", textContent: `Could not be fetched, and will be in the next one: ${m.missing.join(", ")}.` })] : []),
      el("p", { className: "does" }, button("It's saved somewhere safe", async () => { const r = await send("/api/desk/original", { backed: m.keys }); if (!r) return; desk.papers.backup = r.backup; made = null; desk.redraw(); say("Noted. The next backup only holds what is new."); }, "btn"), button("It didn't work, start again", () => { made = null; backup(); }, "plain")));
    return;
  }
  const n = (k: number) => `${k} ${k === 1 ? "picture" : "pictures"}`;
  box.replaceChildren(el("p", { className: "sub", textContent: `${at ? `Your last backup was ${day(at)}. ${some.length ? `${n(some.length)} new since then.` : "Nothing new since then."}` : "You haven't made a backup yet."} It holds the largest picture kept here of each painting, and a list of all their details that opens in Excel, Numbers or Google Sheets.` }),
    el("p", { className: "does" }, some.length > 0 && keys.length > 0 && button(`Back up what's new (${n(some.length)})`, (b) => void make(some, b), "btn"), button(`Back up everything (${n(all.length)})`, (b) => void make(all, b), keys.length ? "small" : "btn")));
}
addEventListener("beforeunload", (e) => { if (busy) e.preventDefault(); });
