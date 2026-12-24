/*
 * What Ari changes on the desk about the site itself: paintings, real-world exhibitions and the sale.
 * The catalogue in src/data stays as it is; the changes are kept beside it, laid over it by `lay`, and can always be taken off again.
 * The desk shows them at once. The public site takes them in when they are published (see `publish/` in functions/desk-site.mts and plugins/desk).
 */
export type Artwork = {
  id: string; title: string; year: number | string; medium: string; dimensions: string; price: number | null;
  available: boolean; forSale: boolean; reserved?: boolean; excludeFromSale?: boolean; featured?: boolean;
  description: string; exhibitions: string[]; images: { thumbnail: string; medium: string; large: string }; dateAdded?: string;
};
export type Photo = { type: string; filename: string; caption?: string; path: string };
export type Exhibition = {
  id: string; name: string; description: string; year: number; location: string | null; curator?: string;
  startDate?: string | null; endDate?: string | null; thumbnailImage?: string; artworks: string[]; documentation?: Photo[]; priority?: number;
};
export type Sale = { enabled: boolean; percentOff: number };
export type Catalogue = { works: Artwork[]; shows: Exhibition[]; sale: Sale };
export type Edits = { rev: number; works: Record<string, Partial<Artwork>>; added: Artwork[]; hidden: string[]; shows: Record<string, Partial<Exhibition>>; newShows: Exhibition[]; hiddenShows: string[]; sale: Sale | null };
export const noEdits = (): Edits => ({ rev: 0, works: {}, added: [], hidden: [], shows: {}, newShows: [], hiddenShows: [], sale: null });

/** The catalogue with the changes laid over it. `all` also keeps what is hidden, for the desk. */
export function lay(base: Catalogue, e: Edits, all = false): Catalogue {
  const works = [...base.works, ...e.added].filter((w) => all || !e.hidden.includes(w.id)).map((w) => ({ ...w, ...e.works[w.id] })), known = new Set(works.map((w) => w.id));
  const shows = [...base.shows, ...e.newShows].filter((s) => all || !e.hiddenShows.includes(s.id)).map((s) => { const x = { ...s, ...e.shows[s.id] }; return { ...x, artworks: x.artworks.filter((id) => known.has(id)) }; });
  return { works, shows, sale: e.sale ?? base.sale };
}

export type WorkState = "available" | "reserved" | "sold" | "unavailable";
export const stateOf = (w: Artwork): WorkState => (w.reserved ? "reserved" : w.forSale === false ? "sold" : w.available && w.forSale ? "available" : "unavailable");
const asState = (s: WorkState) => ({ available: s === "available", forSale: s !== "sold", reserved: s === "reserved" });

const ID = /^[a-z0-9-]{1,240}$/, PATH = /^(\/pictures\/[a-z0-9-]{1,120}\.jpg|images\/[^?#\\]{1,400})$/;
const words = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
export const slug = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
/** "230x140", "230 × 140cm" and the like, written the way the rest of the catalogue is. Anything else is kept as typed. */
export const size = (s: string) => { const m = /^\s*(\d+(?:\.\d+)?)\s*(?:cm)?\s*[x×]\s*(\d+(?:\.\d+)?)\s*(?:cm)?\s*$/i.exec(s); return m ? `${m[1]} x ${m[2]} cm` : words(s, 60); };
const free = (name: string, taken: (id: string) => boolean) => { const b = slug(name) || "untitled"; let id = b; for (let i = 2; taken(id); i++) id = `${b}-${i}`; return id; };
const pictured = (p: string) => ({ thumbnail: p, medium: p, large: p });

/** Only the fields that belong on a painting, each cut to a sensible size. Throws when something can't be used. */
function workFields(b: any) {
  const o: Partial<Artwork> = {};
  if (b.title !== undefined) { o.title = words(b.title, 200); if (!o.title) throw "A painting needs a title."; }
  if (b.year !== undefined) { const y = Number(b.year); if (!Number.isInteger(y) || y < 1900 || y > 2200) throw "The year should be four digits."; o.year = y; }
  if (b.medium !== undefined) o.medium = words(b.medium, 120);
  if (b.dimensions !== undefined) o.dimensions = size(String(b.dimensions));
  if (b.price !== undefined) { const p = b.price === null || b.price === "" ? null : Number(b.price); if (p !== null && !(p >= 0 && p < 1e8)) throw "The price should be a number."; o.price = p; }
  if (b.description !== undefined) o.description = words(b.description, 6000);
  if (b.featured !== undefined) o.featured = b.featured === true;
  if (b.excludeFromSale !== undefined) o.excludeFromSale = b.excludeFromSale === true;
  if (["available", "reserved", "sold", "unavailable"].includes(b.state)) Object.assign(o, asState(b.state));
  if (b.picture !== undefined) { if (!PATH.test(b.picture)) throw "That picture can't be used."; o.images = pictured(b.picture); }
  return o;
}
function showFields(b: any, known: (id: string) => boolean) {
  const o: Partial<Exhibition> = {}, day = (v: unknown) => (/^\d{4}-\d\d-\d\d$/.test(String(v)) ? String(v) : null);
  if (b.name !== undefined) { o.name = words(b.name, 200); if (!o.name) throw "An exhibition needs a name."; }
  if (b.year !== undefined) { const y = Number(b.year); if (!Number.isInteger(y) || y < 1900 || y > 2200) throw "The year should be four digits."; o.year = y; }
  if (b.location !== undefined) o.location = words(b.location, 200) || null;
  if (b.curator !== undefined) o.curator = words(b.curator, 200);
  if (b.description !== undefined) o.description = words(b.description, 12000);
  if (b.startDate !== undefined) o.startDate = day(b.startDate);
  if (b.endDate !== undefined) o.endDate = day(b.endDate);
  if (b.thumbnailImage !== undefined) { if (!PATH.test(b.thumbnailImage)) throw "That picture can't be used."; o.thumbnailImage = b.thumbnailImage; }
  if (Array.isArray(b.artworks)) o.artworks = [...new Set<string>(b.artworks.filter((id: unknown) => typeof id === "string" && ID.test(id) && known(id)))].slice(0, 500);
  if (Array.isArray(b.documentation)) o.documentation = b.documentation.slice(0, 200).map((d: any) => { if (!PATH.test(d?.path)) throw "One of the photos can't be used."; return { type: d.type === "document" ? "document" : "image", filename: words(d.filename, 240), caption: words(d.caption, 400), path: d.path }; });
  return o;
}

/** One change from the desk. Returns the new set of changes, or throws a sentence that can be shown to Ari. `has` says whether a work or show is in the original catalogue. */
export function change(old: Edits, b: any, has: { work: (id: string) => boolean; show: (id: string) => boolean }, now = Date.now()): { edits: Edits; ids: string[] } {
  const e: Edits = structuredClone(old), ids: string[] = [];
  const work = (id: string) => has.work(id) || e.added.some((w) => w.id === id), show = (id: string) => has.show(id) || e.newShows.some((s) => s.id === id);
  const flip = (list: string[], id: string, on: boolean) => { const i = list.indexOf(id); if (on && i < 0) list.push(id); if (!on && i >= 0) list.splice(i, 1); };
  const into = (showId: string, id: string, base: string[]) => { const at = (e.shows[showId] ??= {}); at.artworks = [...new Set([...(at.artworks ?? base), id])]; };
  if (b?.op === "work" || b?.op === "works") {
    const list: string[] = b.op === "work" ? [b.id] : b.ids;
    if (!Array.isArray(list) || !list.length || list.length > 400 || !list.every((id) => typeof id === "string" && ID.test(id) && work(id))) throw "That painting is not in the catalogue.";
    const set = workFields(b.set ?? {});
    for (const id of list) { if (Object.keys(set).length) e.works[id] = { ...e.works[id], ...set }; if (typeof b.set?.hidden === "boolean") flip(e.hidden, id, b.set.hidden); }
  } else if (b?.op === "undo" && typeof b.id === "string") { delete e.works[b.id]; flip(e.hidden, b.id, false); }
  else if (b?.op === "add") {
    if (!Array.isArray(b.works) || !b.works.length || b.works.length > 60) throw "Nothing to add.";
    for (const w of b.works) {
      const f = workFields({ state: "unavailable", medium: "", dimensions: "", price: null, description: "", year: new Date(now).getFullYear(), ...w });
      if (!f.title) throw "A painting needs a title."; if (!f.images) throw "A painting needs a picture.";
      const id = free(f.title, work);
      e.added.push({ exhibitions: [], dateAdded: new Date(now).toISOString(), ...f, id } as Artwork); ids.push(id); if (w.hidden === true) flip(e.hidden, id, true);
      if (typeof w.show === "string" && show(w.show)) into(w.show, id, Array.isArray(b.showWorks?.[w.show]) ? b.showWorks[w.show].filter((x: unknown) => typeof x === "string" && work(x)) : e.newShows.find((s) => s.id === w.show)?.artworks ?? []);
    }
  } else if (b?.op === "sale") {
    const p = Math.round(Number(b.percentOff)); if (!(p >= 1 && p <= 95)) throw "The discount should be between 1 and 95 percent.";
    e.sale = { enabled: b.enabled === true, percentOff: p };
  } else if (b?.op === "show") {
    if (typeof b.id !== "string" || !show(b.id)) throw "That exhibition is not on the site.";
    const set = showFields(b.set ?? {}, work); if (Object.keys(set).length) e.shows[b.id] = { ...e.shows[b.id], ...set };
    if (typeof b.set?.hidden === "boolean") flip(e.hiddenShows, b.id, b.set.hidden);
  } else if (b?.op === "addShow") {
    const f = showFields({ year: new Date(now).getFullYear(), location: "", description: "", artworks: [], documentation: [], ...b.set }, work); if (!f.name) throw "An exhibition needs a name.";
    const id = free(f.name, show); e.newShows.push({ ...f, id } as Exhibition); ids.push(id);
  } else throw "That change was not understood.";
  e.rev = old.rev + 1;
  if (JSON.stringify(e).length > 3e6) throw "There are too many changes to keep in one place. Please ask Claude to fold them into the catalogue.";
  return { edits: e, ids };
}
