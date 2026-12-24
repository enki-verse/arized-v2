/** The desk's small tools: building elements, talking to the server, and the things its parts share. */
import type { Enquiry, Letter } from "../../../netlify/shared/desk";
import type { Kept } from "../../../netlify/shared/hang";
import type { Mail, Post } from "../../../netlify/shared/letters";
import type { Note } from "../../../netlify/shared/claude";
import type { PlanIds } from "../../../netlify/shared/hang";
import type { Backup, Shelf } from "../../../netlify/shared/originals";
import { lay, type Catalogue, type Edits } from "../../../netlify/shared/site";
import type { Voice } from "../../../netlify/shared/voice";
import { imageUrl } from "../../lib/picture";
import type { Counted } from "./numbers";

export type Keyed<T> = T & { key: string };
export type Papers = Counted & {
  enquiries: Keyed<Enquiry>[]; letters: Keyed<Letter>[]; notes: Keyed<Note>[]; posts: Keyed<Post>[]; mail: Mail; edits: Edits; published: number; sentRev: number;
  hangs: Kept[]; voices: Record<string, Voice>; originals: Shelf; backup: Backup; can: { claude: boolean; build: boolean; mail: boolean; originals: boolean };
};
export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** What the page was built with: the catalogue before any changes, the first hang, and when Ari last published before the build. */
export const built = JSON.parse($("base").textContent!) as { catalogue: Catalogue; firstPlan: PlanIds; hangable: string[]; published: number; sizes: Record<string, [number, number]> };
export const desk = { papers: null as unknown as Papers, now: built.catalogue, signIn: (_why?: string) => {}, redraw: () => {} };
/** Lay Ari's changes over the catalogue again, hidden works included, and show the result everywhere. */
export function relay() { desk.now = lay(built.catalogue, desk.papers.edits, true); }
export const work = (id: string) => desk.now.works.find((w) => w.id === id);
export const isHidden = (id: string) => desk.papers.edits.hidden.includes(id);
export const pic = (path: string | undefined, w: number) => (path ? imageUrl(path, w) : "");
export const money = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);

/** Build an element; text is always set as text, since some of it is written by strangers. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: (Node | string | false | null | undefined)[]) {
  const e: HTMLElementTagNameMap[K] = document.createElement(tag); Object.assign(e, props); e.append(...kids.filter((k): k is Node | string => k !== false && k != null)); return e;
}
export const button = (name: string, press: (b: HTMLButtonElement) => unknown, className = "small") => { const b = el("button", { type: "button", className, textContent: name }); b.addEventListener("click", () => press(b)); return b; };
let quiet = 0;
export const say = (s: string) => { const p = $("said"); p.textContent = s; p.hidden = false; clearTimeout(quiet); quiet = window.setTimeout(() => { p.hidden = true; }, Math.max(3500, s.length * 70)); };
export const post = (url: string, b: unknown) => fetch(url, { method: "POST", ...(b instanceof Blob ? { body: b } : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }) }).catch(() => null);
/** Send something to the server. Null when it was not taken, once Ari has been told why. */
export async function send(url: string, b: unknown): Promise<any> {
  const r = await post(url, b);
  if (r?.status === 401) { desk.signIn("Please sign in again."); return null; }
  if (r?.ok) return r.json();
  const why = await r?.json().catch(() => null);
  say(why?.say ?? (r?.status === 429 ? "That was a lot at once. Please wait a minute and try again." : "That was not saved. Please try again.")); return null;
}
/** Send one change to the site and show it. */
export async function alter(b: unknown): Promise<string[] | null> {
  const r = await send("/api/desk/site", b); if (!r) return null;
  desk.papers.edits = r.edits; relay(); desk.redraw(); return r.ids;
}
/** A button that deletes, and so takes two presses. */
export function twice(name: string, sure: string, then: () => Promise<unknown>, props: Record<string, unknown> = {}) {
  const b = el("button", { type: "button", className: "plain", textContent: name, ...props }); let armed = 0;
  b.addEventListener("click", async () => {
    if (!armed) { b.textContent = sure; armed = window.setTimeout(() => { armed = 0; b.textContent = name; }, 4000); return; }
    clearTimeout(armed); armed = 0; b.disabled = true; await then(); b.disabled = false; b.textContent = name;
  });
  return b;
}
export const field = <T extends HTMLElement>(name: string, input: T, hint = "") => ({ input, label: el("label", {}, name, input, hint && el("small", { textContent: hint })) });
export const choice = (list: [string, string][], value: string) => { const s = el("select", {}, ...list.map(([v, t]) => el("option", { value: v, textContent: t }))); s.value = value; return s; };
/** A list with things that can be put in another order: by dragging with a mouse, or with the arrows. */
export function sortable(box: HTMLElement, rows: HTMLElement[], moved: (from: number, to: number) => void) {
  box.replaceChildren(...rows); let from = -1;
  rows.forEach((r, i) => {
    r.draggable = true;
    r.addEventListener("dragstart", (e) => { if ((e.target as HTMLElement).closest("input, textarea")) { e.preventDefault(); return; } from = i; e.dataTransfer!.effectAllowed = "move"; e.dataTransfer!.setData("text/plain", ""); r.classList.add("lifted"); });
    r.addEventListener("dragend", () => { from = -1; r.classList.remove("lifted"); rows.forEach((x) => x.classList.remove("under")); });
    r.addEventListener("dragover", (e) => { if (from < 0) return; e.preventDefault(); rows.forEach((x) => x.classList.toggle("under", x === r && i !== from)); });
    r.addEventListener("drop", (e) => { if (from < 0) return; e.preventDefault(); if (from !== i) moved(from, i); });
    const up = button("↑", () => moved(i, i - 1), "arrow"), down = button("↓", () => moved(i, i + 1), "arrow");
    up.ariaLabel = "Move up"; down.ariaLabel = "Move down"; up.disabled = i === 0; down.disabled = i === rows.length - 1;
    r.append(el("span", { className: "arrows" }, up, down));
  });
}
export const move = <T>(list: T[], from: number, to: number) => { const l = [...list]; l.splice(to, 0, ...l.splice(from, 1)); return l; };

/** Choose a painting: a window over the desk with a search box. */
export function choose(o: { title: string; list: () => { id: string; note?: string }[]; done: (id: string) => void; many?: boolean; foot?: string }) {
  const box = $<HTMLDialogElement>("choose"), q = $<HTMLInputElement>("chooseFind"), sale = $<HTMLInputElement>("chooseSale"), out = $("chooseOut");
  $("chooseTitle").textContent = o.title; $("chooseFoot").textContent = o.foot ?? ""; q.value = "";
  const draw = () => {
    const term = q.value.trim().toLowerCase(), all = o.list(), found = all.filter(({ id }) => { const w = work(id)!; return (!term || `${w.title} ${w.year}`.toLowerCase().includes(term)) && (!sale.checked || (w.available && w.forSale && !w.reserved)); });
    out.replaceChildren(...found.slice(0, 120).map(({ id, note }) => {
      const w = work(id)!, b = button("", () => { o.done(id); if (o.many) draw(); else box.close(); }, "pickme");
      b.append(el("img", { src: pic(w.images.thumbnail, 240), alt: "", loading: "lazy" }), el("strong", { textContent: w.title }), el("span", { textContent: [w.year, w.dimensions].filter(Boolean).join(" · ") }), ...(note ? [el("em", { textContent: note })] : []));
      return b;
    }), ...(found.length > 120 ? [el("p", { textContent: `And ${found.length - 120} more. Search to find them.` })] : found.length ? [] : [el("p", { textContent: "No paintings match." })]));
  };
  q.oninput = draw; sale.onchange = draw; draw(); box.showModal();
}

/** Make a picture ready for the site: upright, at most 2400 pixels, and small enough to send. */
export async function shrink(file: Blob, most = 2400) {
  const img = await createImageBitmap(file, { imageOrientation: "from-image" }), k = Math.min(1, most / Math.max(img.width, img.height)), c = el("canvas", { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, c.width, c.height); img.close();
  for (const q of [0.9, 0.82, 0.72, 0.6]) { const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q)); if (b && b.size < 4.2e6) return b; }
  throw new Error("too large");
}
/** Send a picture. Gives its address on the site, or null once Ari has been told what went wrong. */
export async function upload(file: File, name: string): Promise<string | null> {
  let small: Blob; try { small = await shrink(file); } catch { say(`“${file.name}” could not be opened as a picture. JPEG and PNG files work everywhere.`); return null; }
  return (await send(`/api/desk/picture?name=${encodeURIComponent(name)}`, small))?.path ?? null;
}
