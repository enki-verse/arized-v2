/** Full-size pictures: the shelf each painting has, and bringing in a folder of them at once. */
import type { Original } from "../../../netlify/shared/originals";
import type { Artwork } from "../../../netlify/shared/site";
import { parseSize } from "../../lib/picture";
import { find, look, measure } from "./match";
import { $, built, button, choose, desk, el, pic, say, send, twice, work } from "./ui";

/** Under this many pixels on the longest side a picture is only good for a small print. */
export const SMALL = 2000;
const PIECE = 16 * 1024 * 1024, KINDS = /\.(jpe?g|png|tiff?|webp|hei[cf]|ps[db]|dng|cr[23]|nef|arw|raf|orf|rw2)$/i;
export const onShelf = (id: string) => desk.papers.originals[id] ?? [];
/** The picture the site has: known for the older ones, and for new ones never more than 2400 pixels. */
const siteSize = (w: Artwork) => { const s = built.sizes[w.id], old = built.catalogue.works.find((x) => x.id === w.id); return s && old?.images.large === w.images.large ? { w: s[0], h: s[1] } : null; };
/** The largest picture there is of a painting, on the shelf or on the site. */
export const bestOf = (w: Artwork) => [siteSize(w), ...onShelf(w.id).filter((o) => o.w)].reduce<{ w: number; h: number } | null>((a, b) => (b && (!a || b.w * b.h > a.w * a.h) ? { w: b.w, h: b.h } : a), null);
const count = (n: number) => n.toLocaleString("en-US"), mb = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n >= 1e6 ? `${Math.round(n / 1e6)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
/** At 300 dots an inch, which is what printers ask for. */
const prints = (s: { w: number; h: number }) => { const cm = (n: number) => Math.max(1, Math.round((n / 300) * 2.54)); return `${cm(s.w)} x ${cm(s.h)} cm`; };

/** Send one file, piece by piece, each piece tried a few times. True once it is on the painting's shelf; otherwise Ari has been told. */
export async function keepOriginal(id: string, file: File, tell: (how: string) => void): Promise<boolean> {
  const r = await send("/api/desk/original", { start: { work: id, name: file.name, bytes: file.size } }); if (!r) return false;
  const ask = async (extra: string, how: RequestInit) => { for (let i = 0; ; i++) { const a = await fetch(r.at + extra, how).catch(() => null); if (a?.ok) return a.json(); if (i === 3 || a?.status === 403) throw new Error(String(a?.status)); await new Promise((f) => setTimeout(f, 1000 * 2 ** i)); } };
  try {
    tell("0%"); const { id: sending } = await ask("&start=1", { method: "POST" }), pieces: unknown[] = [];
    for (let at = 0; at < file.size; at += PIECE) { pieces.push(await ask(`&id=${encodeURIComponent(sending)}&part=${pieces.length + 1}`, { method: "PUT", body: file.slice(at, at + PIECE) })); tell(`${Math.min(99, Math.round(((at + PIECE) / file.size) * 100))}%`); }
    await ask(`&id=${encodeURIComponent(sending)}`, { method: "POST", body: JSON.stringify(pieces) });
  } catch { say(`“${file.name}” could not be sent. Please check your connection and try again.`); return false; }
  const size = await measure(file) ?? await createImageBitmap(file).then((b) => { const s = { w: b.width, h: b.height }; b.close(); return s; }, () => null);
  const kept = await send("/api/desk/original", { keep: { key: r.key, name: file.name, ...size } }); if (!kept) return false;
  desk.papers.originals[id] = kept.list; return true;
}

/** What a painting's own page on the desk says about its pictures. */
export function shelfFor(w: Artwork, redraw: () => void) {
  const site = siteSize(w), list = onShelf(w.id), can = desk.papers.can.originals, file = el("input", { type: "file", multiple: true, hidden: true });
  file.addEventListener("change", async () => { let n = 0; for (const f of [...file.files!]) { if (!await keepOriginal(w.id, f, (s) => say(`Sending “${f.name}”… ${s}`))) break; n++; } if (n) { if (n === file.files!.length) say(n === 1 ? "The full-size picture is kept." : `${n} full-size pictures are kept.`); redraw(); } });
  const row = (o: Original) => el("li", {}, el("div", { className: "line" }, el("span", { className: "grow" }, el("strong", { textContent: o.name }), el("small", { className: "sub", textContent: [o.w && `${count(o.w)} x ${count(o.h)} pixels`, mb(o.bytes), o.w && `prints up to ${prints(o)}`].filter(Boolean).join(" · ") })),
    button("Download", async () => { const r = await send("/api/desk/original", { get: o.key }); if (r) location.assign(r.at); }),
    twice("Delete", "Press again to delete for good", async () => { const r = await send("/api/desk/original", { remove: o.key }); if (!r) return; if (r.list.length) desk.papers.originals[w.id] = r.list; else delete desk.papers.originals[w.id]; say("Deleted."); redraw(); })));
  if (!can && !site) return "";
  return el("div", { className: "shelf" }, el("h3", { textContent: can ? "Full-size pictures, only for you" : "Picture size" }),
    list.length > 0 && el("ul", { className: "rows" }, ...list.map(row)),
    can && !list.length && el("p", { className: "sub", textContent: "None kept yet." }),
    site && el("p", { className: "sub", textContent: `The website's picture is ${count(site.w)} x ${count(site.h)} pixels, enough for a sharp print of about ${prints(site)}.` }),
    can && el("p", { className: "does" }, button("Add a full-size picture", () => file.click()), file));
}

/* ---------- a folder at once ---------- */
type Pair = { file: File; face: string; id: string; sure: boolean; on: boolean; lesser?: boolean };
let pairs: Pair[] = [], already = 0, going = false; const looks = new Map<string, Float32Array>();
const twelve = (img: CanvasImageSource) => { const c = el("canvas", { width: 12, height: 12 }), g = c.getContext("2d", { willReadFrequently: true })!; g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, 12, 12); return look(g.getImageData(0, 0, 12, 12).data); };
/** Several things at a time, so that hundreds of small pictures don't wait for each other. */
async function each<T>(list: T[], many: number, run: (x: T) => Promise<void>) { const left = [...list]; await Promise.all(Array.from({ length: many }, async () => { for (let x = left.shift(); x !== undefined; x = left.shift()) await run(x); })); }
/** Shrink in steps, so that every pixel counts and two sizes of one picture come out the same. */
async function small(b: Blob) { const one = await createImageBitmap(b, { imageOrientation: "from-image", resizeWidth: 240, resizeQuality: "high" }), c = el("canvas", { width: 48, height: 48 }), g = c.getContext("2d")!; g.imageSmoothingQuality = "high"; g.drawImage(one, 0, 0, 48, 48); return { one, seen: twelve(c) }; }

async function gather(files: File[]) {
  if (going) return; going = true; const out = $("mOut"), note = el("p", { textContent: "Looking at your paintings…" }); out.replaceChildren(el("div", { className: "paper" }, note)); out.scrollIntoView({ block: "start" });
  for (const p of pairs) URL.revokeObjectURL(p.face); pairs = []; already = 0;
  const have = new Set(Object.values(desk.papers.originals).flat().map((o) => `${o.name}/${o.bytes}`)), pictures = files.filter((f) => KINDS.test(f.name) && !f.name.startsWith(".")), fresh = pictures.filter((f) => !have.has(`${f.name}/${f.size}`)); already = pictures.length - fresh.length;
  if (!fresh.length) { going = false; out.replaceChildren(); say(already ? "All of those are kept already." : "No pictures were found there."); return; }
  await each(desk.now.works.filter((w) => !looks.has(w.id)), 8, async (w) => { try { const r = await fetch(pic(w.images.thumbnail, 240)); if (r.ok) looks.set(w.id, (await small(await r.blob())).seen); } catch { /* found by name instead */ } });
  for (const [i, file] of fresh.entries()) {
    note.textContent = `Finding the painting for ${i + 1} of ${fresh.length}…`; let face = "", seen: Float32Array | null = null;
    try { const s = await small(file), c = el("canvas", { width: s.one.width, height: s.one.height }); seen = s.seen; c.getContext("2d")!.drawImage(s.one, 0, 0); s.one.close(); face = await new Promise<string>((r) => c.toBlob((b) => r(b ? URL.createObjectURL(b) : ""), "image/jpeg", 0.8)); } catch { /* TIFF and raw files can't be shown by every browser */ }
    const f = find(file.name, seen, desk.now.works, looks); pairs.push({ file, face, id: f?.id ?? "", sure: !!f?.sure, on: !!f?.sure });
  }
  // several files of one painting: only the largest is ticked
  for (const p of pairs) if (p.on && pairs.some((o) => o !== p && o.on && o.id === p.id && (o.file.size > p.file.size || (o.file.size === p.file.size && pairs.indexOf(o) < pairs.indexOf(p))))) p.lesser = true;
  for (const p of pairs) if (p.lesser) p.on = false;
  pairs.sort((a, b) => rank(a) - rank(b)); going = false; draw();
}
const rank = (p: Pair) => (p.id ? (p.sure ? 2 : 0) : 1);
function draw() {
  const out = $("mOut"); if (!pairs.length) { out.replaceChildren(); return; }
  const on = pairs.filter((p) => p.on), unsure = pairs.filter((p) => p.id && !p.sure).length, none = pairs.filter((p) => !p.id).length, bytes = on.reduce((t, p) => t + p.file.size, 0);
  const keep = button(on.length ? `Keep ${on.length} ${on.length === 1 ? "picture" : "pictures"} (${mb(bytes)})` : "Keep them", async (b) => {
    going = true; out.querySelectorAll<HTMLButtonElement | HTMLInputElement>("button, input").forEach((x) => { x.disabled = true; }); let done = 0, failed = 0;
    for (const p of on) { if (await keepOriginal(p.id, p.file, (s) => { b.textContent = `Sending ${done + failed + 1} of ${on.length}, ${s}`; })) { done++; URL.revokeObjectURL(p.face); pairs = pairs.filter((x) => x !== p); } else if (++failed > 2) break; }
    going = false; say(failed ? `${done} kept. ${on.length - done} did not go through and are still listed.` : `${done} full-size ${done === 1 ? "picture is" : "pictures are"} kept.`); desk.redraw(); draw();
  }, "btn"); keep.disabled = !on.length;
  const row = (p: Pair) => {
    const w = work(p.id), tick = el("input", { type: "checkbox", checked: p.on, disabled: !w, ariaLabel: `Keep ${p.file.name}` }); tick.addEventListener("change", () => { p.on = tick.checked; draw(); });
    const pick = button(w ? "Change" : "Choose the painting", () => choose({ title: `Which painting is “${p.file.name}”?`, list: () => desk.now.works.map(({ id }) => ({ id })), done: (id) => { p.id = id; p.sure = p.on = true; draw(); } }));
    return el("li", {}, tick, p.face ? el("img", { src: p.face, alt: "" }) : el("span", { className: "blank" }), w ? el("img", { src: pic(w.images.thumbnail, 240), alt: "", loading: "lazy" }) : el("span", { className: "blank" }),
      el("span", { className: "grow" }, el("strong", { textContent: w?.title ?? "No painting found" }), el("small", { textContent: [w && [w.year, w.dimensions].filter(Boolean).join(", "), p.file.name, mb(p.file.size)].filter(Boolean).join(" · ") }), w && !p.sure && el("small", { className: "warn", textContent: "Please check this one" }), p.lesser && !p.on && el("small", { textContent: "There is a larger file of this painting in the list" })), pick);
  };
  out.replaceChildren(el("div", { className: "paper" }, el("h2", { textContent: "Full-size pictures to bring in" }), el("p", { className: "sub", textContent: [`Your file is on the left, the painting it goes with on the right.`, unsure && `${unsure} to check.`, none && `${none} with no painting found.`, already && `${already} kept already and left out.`].filter(Boolean).join(" ") }), el("ul", { className: "pairs" }, ...pairs.map(row)),
    el("p", { className: "does" }, keep, button("Cancel", () => { for (const p of pairs) URL.revokeObjectURL(p.face); pairs = []; draw(); }, "plain"))));
}
addEventListener("beforeunload", (e) => { if (going) e.preventDefault(); });
$("wMatch").addEventListener("click", () => $(matchMedia("(pointer: coarse)").matches ? "mFiles" : "mFolder").click());
for (const id of ["mFiles", "mFolder"]) $<HTMLInputElement>(id).addEventListener("change", (e) => { const i = e.target as HTMLInputElement; if (i.files!.length) void gather([...i.files!]); i.value = ""; });
