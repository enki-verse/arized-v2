/** Exhibitions out in the world: their details, their paintings, and photos of them, in the order Ari wants. */
import type { Exhibition, Photo } from "../../../netlify/shared/site";
import { $, alter, button, choose, desk, el, field, move, pic, say, sortable, upload, work } from "./ui";

let open: string | null = null;
const hidden = (id: string) => desk.papers.edits.hiddenShows.includes(id);
const save = async (id: string, set: object, done = "Saved. Publish when you're ready.") => { const ok = await alter({ op: "show", id, set }); if (ok) say(done); return ok; };

export function shows() {
  const out = $("xOut"), s = open ? desk.now.shows.find((x) => x.id === open) : null;
  if (s) { one(s, out); return; }
  open = null;
  const name = el("input", { maxLength: 200, placeholder: "Name of the exhibition", ariaLabel: "Name of the new exhibition" });
  const add = el("form", { className: "does" }, name, el("button", { type: "submit", className: "btn", textContent: "Add an exhibition" }));
  add.addEventListener("submit", async (e) => { e.preventDefault(); const ids = await alter({ op: "addShow", set: { name: name.value } }); if (ids) { open = ids[0]; shows(); scrollTo(0, 0); } });
  out.replaceChildren(add, el("ul", { className: "rows" }, ...[...desk.now.shows].sort((a, b) => b.year - a.year).map((x) => {
    const b = button("", () => { open = x.id; shows(); scrollTo(0, 0); }, "work");
    b.append(x.thumbnailImage ? el("img", { src: pic(x.thumbnailImage, 240), alt: "", loading: "lazy" }) : el("span", { className: "blank" }), el("span", {}, el("strong", { textContent: x.name }), el("small", { textContent: [x.year, x.location, `${x.artworks.length} works`, hidden(x.id) && "hidden"].filter(Boolean).join(" · ") })));
    return el("li", {}, b);
  })));
}
function one(s: Exhibition, out: HTMLElement) {
  const f = {
    name: field("Name", el("input", { value: s.name, maxLength: 200 })), year: field("Year", el("input", { value: String(s.year), inputMode: "numeric", maxLength: 4 })), location: field("Where", el("input", { value: s.location ?? "", maxLength: 200 })), curator: field("Curator", el("input", { value: s.curator ?? "", maxLength: 200 })),
    startDate: field("Opened", el("input", { type: "date", value: s.startDate ?? "" })), endDate: field("Closed", el("input", { type: "date", value: s.endDate ?? "" })),
  }, words = field("About it", el("textarea", { rows: 6, value: s.description ?? "" }));
  const photos = s.documentation ?? [], works = el("ul", { className: "rows" }), pictures = el("ul", { className: "rows" });
  const cover = (path: string) => (s.thumbnailImage === path ? el("em", { textContent: "Cover" }) : button("Make it the cover", () => save(s.id, { thumbnailImage: path })));
  sortable(works, s.artworks.map((id) => { const w = work(id)!; return el("li", { className: "line" }, el("img", { src: pic(w.images.thumbnail, 240), alt: "", loading: "lazy", draggable: false }), el("span", { className: "grow" }, el("strong", { textContent: w.title }), el("span", { className: "does" }, cover(w.images.medium), button("Take out", () => save(s.id, { artworks: s.artworks.filter((x) => x !== id) }), "plain")))); }), (a, b) => save(s.id, { artworks: move(s.artworks, a, b) }));
  sortable(pictures, photos.map((d, i) => {
    const c = el("input", { value: d.caption ?? "", maxLength: 400, placeholder: "Caption", ariaLabel: "Caption" }); c.addEventListener("change", () => save(s.id, { documentation: photos.map((x, k) => (k === i ? { ...x, caption: c.value } : x)) }));
    return el("li", { className: "line" }, d.type === "document" ? el("span", { className: "blank" }) : el("img", { src: pic(d.path, 240), alt: "", loading: "lazy", draggable: false }), el("span", { className: "grow" }, c, el("span", { className: "does" }, d.type !== "document" && cover(d.path), button("Take out", () => save(s.id, { documentation: photos.filter((_, k) => k !== i) }), "plain"))));
  }), (a, b) => save(s.id, { documentation: move(photos, a, b) }));
  const files = el("input", { type: "file", accept: "image/*", multiple: true, hidden: true });
  files.addEventListener("change", async () => {
    const more: Photo[] = [], list = [...files.files!];
    for (const [i, x] of list.entries()) { say(`Sending photo ${i + 1} of ${list.length}…`); const path = await upload(x, `${s.name} photo`); if (!path) break; more.push({ type: "image", filename: x.name, caption: "", path }); }
    if (more.length) await save(s.id, { documentation: [...photos, ...more] }, `${more.length} ${more.length === 1 ? "photo is" : "photos are"} added.`);
  });
  out.replaceChildren(el("p", {}, button("← All exhibitions", () => { open = null; shows(); scrollTo(0, 0); }, "plain")), el("div", { className: "grid" }, ...Object.values(f).map((x) => x.label)), words.label,
    el("p", { className: "does" }, button("Save", () => save(s.id, { ...Object.fromEntries(Object.entries(f).map(([k, x]) => [k, x.input.value])), description: words.input.value }), "btn"),
      button(hidden(s.id) ? "Show it on the site" : "Hide it from the site", () => save(s.id, { hidden: !hidden(s.id) }, hidden(s.id) ? "It will be back once you publish." : "It leaves the site once you publish. You can bring it back at any time."))),
    el("h2", { textContent: `Works (${s.artworks.length})` }), el("p", { className: "does" }, button("Add paintings", () => choose({ title: `Add to ${s.name}`, many: true, list: () => { const has = desk.now.shows.find((x) => x.id === s.id)!.artworks; return desk.now.works.filter((w) => !has.includes(w.id)).map((w) => ({ id: w.id, note: desk.now.shows.find((x) => x.artworks.includes(w.id))?.name })); }, done: (id) => { save(s.id, { artworks: [...desk.now.shows.find((x) => x.id === s.id)!.artworks, id] }, "Added."); } }))), works,
    el("h2", { textContent: `Photos (${photos.length})` }), el("p", { className: "does" }, button("Add photos", () => files.click()), files), pictures);
}
