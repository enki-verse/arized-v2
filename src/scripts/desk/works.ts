/** Paintings: the catalogue, adding one or a whole folder, the sale, and what needs tidying. */
import { slug, stateOf, type Artwork } from "../../../netlify/shared/site";
import { parseSize } from "../../lib/picture";
import { $, alter, button, choice, desk, el, field, isHidden, money, pic, say, twice, upload } from "./ui";

export const STATES: [string, string][] = [["available", "For sale"], ["reserved", "Reserved"], ["sold", "Sold"], ["unavailable", "Not for sale"]];
const stateName = (w: Artwork) => STATES.find(([k]) => k === stateOf(w))![1];
let open = "", shown = 40;

/** The boxes for a painting's details, and how to read them back. */
function boxes(w: Partial<Artwork> & { state?: string }) {
  const f = {
    title: field("Title", el("input", { value: w.title ?? "", maxLength: 200 })), year: field("Year", el("input", { value: String(w.year ?? ""), inputMode: "numeric", maxLength: 4 })),
    medium: field("Medium", el("input", { value: w.medium ?? "", maxLength: 120, placeholder: "Oil on canvas" })), dimensions: field("Size, width x height", el("input", { value: w.dimensions ?? "", maxLength: 60, placeholder: "61 x 76 cm" })),
    price: field("Price in US$", el("input", { value: w.price == null ? "" : String(w.price), inputMode: "numeric" })), state: field("Status", choice(STATES, w.state ?? "unavailable")),
  };
  const read = () => ({ title: f.title.input.value, year: f.year.input.value.trim(), medium: f.medium.input.value, dimensions: f.dimensions.input.value, price: f.price.input.value.replace(/[$,\s]/g, "") || null, state: f.state.input.value });
  return { f, read, grid: el("div", { className: "grid" }, ...Object.values(f).map((x) => x.label)) };
}
function details(w: Artwork) {
  const b = boxes({ ...w, state: stateOf(w) }), about = field("A few words about it", el("textarea", { rows: 3, value: w.description ?? "" })), tick = (name: string, on: boolean) => { const c = el("input", { type: "checkbox", checked: on }); return { c, label: el("label", { className: "tick" }, c, name) }; };
  const featured = tick("Feature it on the home page", !!w.featured), full = tick("Leave it out of the sale", !!w.excludeFromSale);
  const file = el("input", { type: "file", accept: "image/*", hidden: true });
  file.addEventListener("change", async () => { const f = file.files![0]; if (!f) return; say("Sending the picture…"); const p = await upload(f, w.title); if (p && await alter({ op: "work", id: w.id, set: { picture: p } })) say("The new picture is saved."); });
  const own = desk.papers.edits.works[w.id];
  return el("div", { className: "inside" }, b.grid, about.label, featured.label, full.label, el("p", { className: "does" },
    button("Save", async () => { if (await alter({ op: "work", id: w.id, set: { ...b.read(), description: about.input.value, featured: featured.c.checked, excludeFromSale: full.c.checked } })) say("Saved. Publish when you're ready."); }, "btn"),
    button("Replace the picture", () => file.click()), file, el("a", { className: "small", href: `/artworks/${w.id}`, target: "_blank", textContent: "See its page" }),
    button(isHidden(w.id) ? "Show it on the site" : "Hide it from the site", async () => { const h = isHidden(w.id); if (await alter({ op: "work", id: w.id, set: { hidden: !h } })) say(h ? "It will be back on the site once you publish." : "It leaves the site once you publish. You can bring it back at any time."); }),
    own && twice("Undo my changes", "Press again to go back to the original", async () => { if (await alter({ op: "undo", id: w.id })) say("Back to how it was."); })));
}
export function works() {
  const { works: all, sale } = desk.now, q = $<HTMLInputElement>("wFind").value.trim().toLowerCase(), which = $<HTMLSelectElement>("wWhich").value;
  const on = $<HTMLInputElement>("wSale"), off = $<HTMLInputElement>("wOff"); on.checked = sale.enabled; if (document.activeElement !== off) off.value = String(sale.percentOff);
  const n = all.filter((w) => stateOf(w) === "available" && w.price && !w.excludeFromSale && !isHidden(w.id)).length; $("wSaleSaid").textContent = sale.enabled ? `${sale.percentOff}% off ${n} paintings.` : "No sale at the moment.";
  const ok: Record<string, (w: Artwork) => unknown> = { all: () => true, featured: (w) => w.featured, hidden: (w) => isHidden(w.id), changed: (w) => desk.papers.edits.works[w.id] || desk.papers.edits.added.some((x) => x.id === w.id), size: (w) => !parseSize(w.dimensions), price: (w) => stateOf(w) === "available" && !w.price, none: (w) => !desk.now.shows.some((s) => s.artworks.includes(w.id)) };
  for (const [k] of STATES) ok[k] = (w) => stateOf(w) === k;
  const list = all.filter((w) => ok[which](w) && (!q || `${w.title} ${w.year} ${w.medium}`.toLowerCase().includes(q))).sort((a, b) => Number(b.year) - Number(a.year) || String(b.dateAdded ?? "").localeCompare(String(a.dateAdded ?? "")));
  $("wCount").textContent = `${list.length} ${list.length === 1 ? "painting" : "paintings"}`;
  $("wOut").replaceChildren(...list.slice(0, shown).map((w) => {
    const head = button("", () => { open = open === w.id ? "" : w.id; works(); }, "work"); head.ariaExpanded = String(open === w.id);
    head.append(el("img", { src: pic(w.images.thumbnail, 240), alt: "", loading: "lazy" }), el("span", {}, el("strong", { textContent: w.title }), el("small", { textContent: [w.year, w.dimensions || "no size", stateName(w) + (stateOf(w) === "available" && w.price ? `, ${money(w.price)}` : ""), isHidden(w.id) ? "hidden" : ""].filter(Boolean).join(" · ") })));
    return el("li", {}, head, open === w.id && details(w));
  }), ...(list.length > shown ? [el("li", {}, button(`Show more (${list.length - shown} left)`, () => { shown += 80; works(); }))] : []));
  tidy();
}

/* ---------- adding ---------- */
type New = { file: File; url: string; form: ReturnType<typeof boxes>; words: HTMLTextAreaElement };
let fresh: New[] = [];
/** "the-fairy-raid_230cm x 140cm 2024.jpg" gives a title, a size and a year. */
export function guess(file: string) {
  let s = file.replace(/\.[a-z0-9]+$/i, "").replace(/[_]+/g, " "), dimensions = "", year = "";
  s = s.replace(/(\d+(?:\.\d+)?)\s*(?:cm)?[\s-]*[x×][\s-]*(\d+(?:\.\d+)?)\s*(?:cm)?/i, (_, a, b) => { dimensions = `${a} x ${b} cm`; return " "; });
  s = s.replace(/(?<!\d)(19[5-9]\d|20\d\d)(?!\d)/, (y) => { year = y; return " "; });
  s = s.replace(/-/g, " ").replace(/\s*\(\d+\)\s*$/, "").replace(/\s+/g, " ").trim();
  return { title: s ? s[0].toUpperCase() + s.slice(1) : "", dimensions, year };
}
function adding() {
  const box = $("wNew"); if (!fresh.length) { box.replaceChildren(); return; }
  const same = boxes({ year: new Date().getFullYear(), medium: "Oil on canvas" }), show = choice([["", "No exhibition"], ...desk.now.shows.map((s) => [s.id, `${s.name} (${s.year})`] as [string, string])], "");
  const go = async (b: HTMLButtonElement) => {
    b.disabled = true; let done = 0; const total = fresh.length, showWorks = show.value ? { [show.value]: desk.now.shows.find((s) => s.id === show.value)!.artworks } : {};
    for (const n of [...fresh]) {
      if (!n.form.read().title.trim()) { say("Every painting needs a title."); n.form.f.title.input.focus(); break; }
      b.textContent = `Adding ${done + 1} of ${total}…`;
      const p = await upload(n.file, n.form.read().title); if (!p) break;
      const ids = await alter({ op: "add", works: [{ ...n.form.read(), description: n.words.value, picture: p, show: show.value || undefined }], showWorks }); if (!ids) break;
      if (show.value) showWorks[show.value] = [...showWorks[show.value], ...ids];
      URL.revokeObjectURL(n.url); fresh = fresh.filter((x) => x !== n); done++;
    }
    if (done) say(`${done} ${done === 1 ? "painting is" : "paintings are"} added. Publish when you're ready.`);
    b.disabled = false; b.textContent = `Add ${fresh.length === 1 ? "it" : `all ${fresh.length}`}`; if (done) adding();
  };
  const fill = button("Fill these in for all", () => { const v = same.read(); for (const n of fresh) { if (v.year) n.form.f.year.input.value = v.year; if (v.medium) n.form.f.medium.input.value = v.medium; if (v.dimensions) n.form.f.dimensions.input.value = v.dimensions; if (v.price) n.form.f.price.input.value = String(v.price); n.form.f.state.input.value = v.state; } say("Filled in. Titles were left as they are."); });
  same.f.title.label.remove();
  box.replaceChildren(el("div", { className: "paper" }, el("h2", { textContent: fresh.length === 1 ? "One new painting" : `${fresh.length} new paintings` }),
    ...(fresh.length > 1 ? [el("p", { className: "sub", textContent: "The same for all of them:" }), same.grid, el("p", { className: "does" }, fill)] : []), field("Exhibition it belongs to", show).label,
    ...fresh.map((n) => el("div", { className: "newone" }, el("img", { src: n.url, alt: "" }), el("div", {}, n.form.grid, field("A few words about it", n.words).label, button("Leave this one out", () => { fresh = fresh.filter((x) => x !== n); adding(); }, "plain")))),
    el("p", { className: "does" }, button(`Add ${fresh.length === 1 ? "it" : `all ${fresh.length}`}`, go, "btn"), button("Cancel", () => { fresh = []; adding(); }, "plain"))));
}
function take(files: Iterable<File>) {
  const pictures = [...files].filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic)$/i.test(f.name)).slice(0, 60); if (!pictures.length) { say("No pictures were found there."); return; }
  fresh = [...fresh, ...pictures.map((file) => { const g = guess(file.name); return { file, url: URL.createObjectURL(file), words: el("textarea", { rows: 2 }), form: boxes({ title: g.title, dimensions: g.dimensions, year: g.year || new Date().getFullYear(), medium: "Oil on canvas" }) }; })];
  adding(); $("wNew").scrollIntoView({ block: "start" });
}

/* ---------- tidying ---------- */
function tidy() {
  const { works: all, shows } = desk.now, seen = all.filter((w) => !isHidden(w.id)), titles = new Map<string, Artwork[]>();
  for (const w of seen) { const k = slug(w.title.replace(/\d+\s*(cm)?\s*[x×]\s*\d+\s*(cm)?/i, "")); if (k && !/^untitled/.test(k)) titles.set(k, [...(titles.get(k) ?? []), w]); }
  const twins = [...titles.values()].filter((l) => l.length > 1), without = seen.filter((w) => !shows.some((s) => s.artworks.includes(w.id))), several = seen.filter((w) => shows.filter((s) => s.artworks.includes(w.id)).length > 1), unsized = seen.filter((w) => !parseSize(w.dimensions)), unpriced = seen.filter((w) => stateOf(w) === "available" && !w.price);
  const go = (w: Artwork) => button(`${w.title} (${w.year})`, () => { $<HTMLInputElement>("wFind").value = w.title; $<HTMLSelectElement>("wWhich").value = "all"; open = w.id; works(); $("wOut").scrollIntoView({ block: "start" }); }, "plain");
  const part = (name: string, list: HTMLElement[]) => (list.length ? el("details", {}, el("summary", { textContent: `${name}: ${list.length}` }), el("ul", {}, ...list.map((x) => el("li", {}, x)))) : null);
  $("wTidy").replaceChildren(...[part("Same title more than once", twins.map((l) => el("span", {}, ...l.map(go)))), part("In no exhibition", without.map(go)), part("In more than one exhibition", several.map(go)), part("No size, so they can't hang in Ouranos", unsized.map(go)), part("For sale without a price", unpriced.map(go))].filter((x) => x !== null));
}

$("wFind").addEventListener("input", () => { shown = 40; works(); }); $("wWhich").addEventListener("change", () => { shown = 40; open = ""; works(); });
const sale = async () => { if (await alter({ op: "sale", enabled: $<HTMLInputElement>("wSale").checked, percentOff: Number($<HTMLInputElement>("wOff").value) })) say("Saved. Publish when you're ready."); else works(); };
$("wSale").addEventListener("change", sale); $("wOff").addEventListener("change", sale);
for (const id of ["wFiles", "wFolder"]) $<HTMLInputElement>(id).addEventListener("change", (e) => { const i = e.target as HTMLInputElement; take(i.files!); i.value = ""; });
$("wAdd").addEventListener("click", () => $("wFiles").click()); $("wAddAll").addEventListener("click", () => $("wFolder").click());
if (matchMedia("(pointer: coarse)").matches) $("wAddAll").hidden = true; // phones choose several pictures at once instead
const drop = $("works"); drop.addEventListener("dragover", (e) => { if (e.dataTransfer?.types.includes("Files")) e.preventDefault(); }); drop.addEventListener("drop", (e) => { if (e.dataTransfer?.files.length) { e.preventDefault(); take(e.dataTransfer.files); } });
