/** Exhibitions in Ouranos: arrange paintings on its walls, walk through the draft, and choose when it opens. */
import { all, complete, showing, type Kept, type PlanIds } from "../../../netlify/shared/hang";
import { stateOf } from "../../../netlify/shared/site";
import { AHEAD, BEHIND, fits, hangWall, HOUSE_PLACES, CAVE_FROM, GLASS_FROM, LATER_FROM, LIBRARY_WALLS, mid, OPEN_PLACES, openRoom, PLACES, ROOM, ROOMS, SMALL_FROM, WALL_MOST, type Spot } from "../../lib/wall";
import { parseSize } from "../../lib/picture";
import { $, built, button, choose, desk, el, field, move, pic, say, send, twice, work } from "./ui";

type Piece = { id: string; w: number; h: number; status: string };
/** A wall, or a single place, that paintings can be put on. */
type Wall = { name: string; get: () => (string | null)[]; set: (v: (string | null)[]) => void; room: { w: number; h: number }; most: number; colour: string; flip?: boolean; group?: { get: () => boolean; set: (v: boolean) => void } };
const COLOURS = { red: "#9c5c4c", green: "#66796b", blue: "#526b83", ochre: "#b9966a" }, HALLS = [["East hall", ["red", "green", "blue"]], ["West hall", ["ochre", "green", "red"]]] as const;
const hangable = new Set(built.hangable);
const piece = (id: string): Piece | null => { const w = work(id), s = w && hangable.has(id) ? parseSize(w.dimensions) : null; return w && s ? { id, w: s.w / 100, h: s.h / 100, status: stateOf(w) } : null; };
const when = (at: number) => new Date(at).toLocaleString([], { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const put = (h: Kept) => { const l = desk.papers.hangs, i = l.findIndex((x) => x.id === h.id); if (i < 0) l.push(h); else l[i] = h; };
const emptyPlan = (): PlanIds => ({ rotunda: Array(PLACES).fill(null), chapel: null, halls: [0, 1].map(() => ({ ahead: Array(AHEAD).fill(null), behind: Array(BEHIND).fill(null), walls: Array.from({ length: ROOMS }, (_, i) => i).flatMap((room) => ([1, -1] as const).map((side) => ({ room, side, group: false, set: [] }))) })), library: LIBRARY_WALLS.map(() => ({ group: false, set: [] })), house: Array(HOUSE_PLACES).fill(null), open: Array(OPEN_PLACES).fill(null) });

let open: Kept | null = null, place = "rotunda", picked: { wall: string; i: number } | null = null, saving = 0;

/* ---------- the list ---------- */
export function hangs() {
  const list = [...desk.papers.hangs].sort((a, b) => b.changed - a.changed), now = showing(list), out = $("gOut");
  if (open) { if (!list.some((h) => h.id === open!.id)) open = null; else { editor(); return; } }
  const start = async (from: { title: string; words: string; plan: PlanIds }) => { const h = await send("/api/desk/hang", { save: from }); if (h) { put(h); open = h; place = "rotunda"; picked = null; hangs(); scrollTo(0, 0); } };
  const copy = (h: Kept) => start({ title: h.title, words: h.words, plan: h.plan });
  const at = async (h: Kept, t: number | null, done: string) => { const r = await send("/api/desk/hang", { open: h.id, at: t }); if (r) { put(r); hangs(); say(done); } };
  const card = (h: Kept) => {
    const on = now?.id === h.id, later = h.opens !== null && h.opens > Date.now(), n = all(h.plan).filter((id) => piece(id)).length;
    const date = el("input", { type: "datetime-local", ariaLabel: "Opens at" });
    const t = new Date((later ? h.opens! : Date.now() + 7 * 864e5) - new Date().getTimezoneOffset() * 6e4); if (!later) t.setUTCHours(18, 0); date.value = t.toISOString().slice(0, 16);
    const set = el("p", { className: "does", hidden: true }, date, button("Set this date", () => { const v = new Date(date.value).getTime(); if (!(v > Date.now())) say("Please choose a time that is still to come."); else at(h, v, `It opens by itself on ${when(v)}.`); }));
    return el("article", { className: "paper" },
      el("h2", { textContent: h.title || "Untitled" }),
      el("p", { className: "sub", textContent: `${on ? "Showing now" : later ? `Opens ${when(h.opens!)}` : h.opens !== null ? "Shown before" : "Draft"} · ${n} ${n === 1 ? "painting" : "paintings"}` }),
      el("p", { className: "does" },
        on || (h.opens !== null && !later) ? button("Make a new one from this", () => copy(h)) : button("Arrange", () => { open = h; place = "rotunda"; picked = null; hangs(); scrollTo(0, 0); }),
        el("a", { className: "small", href: on ? "/gallery" : `/gallery?draft=${h.id}`, target: "_blank", textContent: "Walk through" }),
        !on && twice("Open now", "Press again to open it to everyone", () => at(h, Date.now(), "It's open. Visitors see it within a minute."), { className: "small" }),
        !on && button(later ? "Change the date" : "Open on a date", () => { set.hidden = !set.hidden; }),
        later && button("Back to a draft", () => at(h, null, "It's a draft again.")),
        !on && twice("Delete", "Press again to delete for good", async () => { if (await send("/api/desk/hang", { remove: h.id })) { desk.papers.hangs = desk.papers.hangs.filter((x) => x.id !== h.id); hangs(); say("Deleted."); } })),
      set);
  };
  out.replaceChildren(
    el("p", { textContent: now ? "Arrange the next exhibition as a draft. Visitors keep seeing the present one until you open it." : "Ouranos is showing its first hang. Arrange your own as a draft, and visitors see nothing until you open it." }),
    el("p", { className: "does" }, button(now ? "Start from what's showing" : "Start from the first hang", () => start(now ? { title: "", words: "", plan: now.plan } : { title: "", words: "", plan: built.firstPlan }), "btn"), button("Start with empty walls", () => start({ title: "", words: "", plan: emptyPlan() }), "btn ghost"), now && button("Start from the first hang", () => start({ title: "", words: "", plan: built.firstPlan }), "plain")),
    ...list.map(card));
}

/* ---------- arranging ---------- */
const keep = () => {
  clearTimeout(saving); $("gState")!.textContent = "Saving…";
  saving = window.setTimeout(async () => { saving = 0; const h = open; if (!h) return; const r = await send("/api/desk/hang", { save: { id: h.id, title: h.title, words: h.words, plan: h.plan } }), s = $("gState"); if (r) { put({ ...h, changed: r.changed }); h.changed = r.changed; } if (s && !saving) s.textContent = r ? "Saved" : "Not saved"; }, 700);
};
addEventListener("beforeunload", (e) => { if (saving) e.preventDefault(); });

/** The walls in one part of Ouranos, in the order a visitor meets them. */
function walls(p: PlanIds, at: string): Wall[] {
  if (at === "rotunda") return p.rotunda.map((_, i) => ({ name: i === 0 ? "1, beside the door" : i === PLACES - 1 ? `${PLACES}, beside the door` : i === 7 ? "8, facing the door" : String(i + 1), get: () => [p.rotunda[i]], set: (v) => { p.rotunda[i] = v[0] ?? null; }, room: ROOM.rotunda, most: 1, colour: "#e9e2d6" }));
  if (at === "chapel") return [{ name: "The one painting", get: () => [p.chapel], set: (v) => { p.chapel = v[0] ?? null; }, room: ROOM.chapel, most: 1, colour: "#eceae4" }];
  if (at === "house") return (p.house ??= Array(HOUSE_PLACES).fill(null)).map((_, i) => ({ name: ["1, first on the right", "2, on the right", "3, facing the door", "4, facing the door", "5, on the left", "6, beside the door"][i], get: () => [p.house![i]], set: (v) => { p.house![i] = v[0] ?? null; }, room: ROOM.house, most: 1, colour: "#54727b" }));
  if (at === "open") return (p.open ??= Array(OPEN_PLACES).fill(null)).map((_, i) => ({ name: ["Shelter by the leaf maze", "Shelter on the dry ridge", "Shelter by the long bridge", "Shelter under the pines", "Shelter by the pond", "Pavilion, 1", "Pavilion, 2", "Pavilion, 3", "Pavilion, 4"][i] ?? (i < CAVE_FROM ? `In the cloister, ${i - SMALL_FROM + 1} of ${CAVE_FROM - SMALL_FROM} (small works)` : i < GLASS_FROM ? `In the caverns, ${i - CAVE_FROM + 1} of ${GLASS_FROM - CAVE_FROM + OPEN_PLACES - LATER_FROM}` : i < LATER_FROM ? `In the glasshouse, ${i - GLASS_FROM + 1} of ${LATER_FROM - GLASS_FROM}` : `In the caverns, ${GLASS_FROM - CAVE_FROM + i - LATER_FROM + 1} of ${GLASS_FROM - CAVE_FROM + OPEN_PLACES - LATER_FROM}`), get: () => [p.open![i]], set: (v) => { p.open![i] = v[0] ?? null; }, room: openRoom(i), most: 1, colour: i < 5 ? "#7199a6" : i < CAVE_FROM ? "#9a7f9c" : i < GLASS_FROM || i >= LATER_FROM ? "#6e5a4c" : "#5f8a5a" }));
  const long = (w: { group: boolean; set: string[] }, name: string, room: Wall["room"], colour: string, flip = false): Wall => ({ name, get: () => w.set, set: (v) => { w.set = v.filter((x): x is string => !!x); }, room, most: WALL_MOST, colour, flip, group: { get: () => w.group, set: (v) => { w.group = v; } } });
  if (at === "library") return p.library.map((w, i) => long(w, ["Ahead on the left, by the model of Ouranos", "Ahead on the right, over the sofa", "Behind you, right of the door as you come in", "Behind you, left of the door as you come in"][i], ROOM.library, "#8d6e5c"));
  const [k, r] = [Number(at[1]), Number(at[2])], h = p.halls[k], colour = COLOURS[HALLS[k][1][r]], single = (name: string, list: (string | null)[], i: number): Wall => ({ name, get: () => [list[i]], set: (v) => { list[i] = v[0] ?? null; }, room: ROOM.pier, most: 1, colour });
  const side = (s: 1 | -1, name: string) => long(h.walls.find((x) => x.room === r && x.side === s)!, name, ROOM.wall, colour, s < 0);
  return [
    single("Ahead, left of the arch", h.ahead, r * 2 + 1), single("Ahead, right of the arch", h.ahead, r * 2),
    side(-1, "Wall on the right"), side(1, "Wall on the left"),
    ...(r ? [single("Behind you, left of the arch", h.behind, (r - 1) * 2), single("Behind you, right of the arch", h.behind, (r - 1) * 2 + 1)] : []),
  ];
}
const PARTS = (): [string, string][] => [["rotunda", "Rotunda"], ...HALLS.flatMap(([hall, rooms], k) => rooms.map((c, r) => [`h${k}${r}`, `${hall}, ${c} room`] as [string, string])), ["chapel", "Chapel"], ["library", "Vatel’s library"], ["house", "House on the hill"], ["open", "Shelters and pavilion"]];
const spotsOf = (w: Wall) => { const set = w.get().map((id) => id && piece(id)).filter((x): x is Piece => !!x); return w.most > 1 ? hangWall(set, w.group!.get(), w.room.w) : { spots: set.map((p) => ({ w: p, x: 0, y: mid(p.h) })), wide: set[0]?.w ?? 0, tall: set[0]?.h ?? 0 }; };
const fine = (w: Wall, s: { wide: number; tall: number }) => (w.most > 1 ? fits(s, w.room) : s.wide <= w.room.w && s.tall <= w.room.h);
/** Where a painting hangs in this arrangement, if it does. */
const whereIs = (p: PlanIds, id: string) => PARTS().find(([at]) => walls(p, at).some((w) => w.get().includes(id)))?.[1];
const lift = (p: PlanIds, id: string) => { for (const [at] of PARTS()) for (const w of walls(p, at)) { const v = w.get(); if (v.includes(id)) w.set(w.most > 1 ? v.filter((x) => x !== id) : [null]); } };

const NS = "http://www.w3.org/2000/svg";
const svg = (tag: string, a: Record<string, string | number>, ...kids: Node[]) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); e.append(...kids); return e; };
/** A wall drawn to scale, with someone 1.7 m tall beside it. */
function elevation(w: Wall, spots: Spot<Piece>[], wide: number, tap: (i: number) => void) {
  const over = Math.max(w.room.w, wide + 0.2), W = over + (w.most > 1 ? 1.2 : 1), H = 4.1, s = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "wall" });
  s.append(svg("rect", { x: 0, y: 0, width: W, height: H, fill: w.colour }), svg("rect", { x: 0, y: H - 0.24, width: W, height: 0.24, fill: "#f4efe6" }));
  const who = { fill: "rgba(255,255,255,.5)" }, px = W - 0.38;
  s.append(svg("circle", { cx: px, cy: H - 1.58, r: 0.12, ...who }), svg("path", { d: `M${px - 0.22} ${H - 0.8} v-.45 q0-.17 .17-.17 h.1 q.17 0 .17 .17 v.45 h-.07 v.8 h-.3 v-.8z`, ...who }));
  spots.forEach(({ w: p, x, y }) => {
    const i = w.get().indexOf(p.id), cx = over / 2 + (w.flip ? -x : x), a = work(p.id)!, on = picked?.i === i && picked.wall === w.name;
    const g = svg("g", { tabindex: 0, role: "button", "aria-label": a.title, "aria-pressed": String(on), class: on ? "on" : "" },
      svg("rect", { x: cx - p.w / 2 + 0.03, y: H - y - p.h / 2 + 0.05, width: p.w, height: p.h, fill: "rgba(0,0,0,.3)" }), svg("rect", { x: cx - p.w / 2, y: H - y - p.h / 2, width: p.w, height: p.h, fill: "#ddd" }),
      svg("image", { href: pic(a.images.thumbnail, 240), x: cx - p.w / 2, y: H - y - p.h / 2, width: p.w, height: p.h, preserveAspectRatio: "xMidYMid slice" }), svg("rect", { class: "edge", x: cx - p.w / 2, y: H - y - p.h / 2, width: p.w, height: p.h }));
    g.addEventListener("click", () => tap(i)); g.addEventListener("keydown", (e) => { if ((e as KeyboardEvent).key === "Enter" || (e as KeyboardEvent).key === " ") { e.preventDefault(); tap(i); } });
    s.append(g);
  });
  return s;
}
/** The plan of the island's rooms, to choose one from. */
function map(p: PlanIds, go: (at: string) => void) {
  const s = svg("svg", { viewBox: "0 0 360 190", class: "plan" }), count = (at: string) => walls(p, at).reduce((t, w) => t + w.get().filter((id) => id && piece(id)).length, 0);
  const crowded = (at: string) => walls(p, at).some((w) => !fine(w, spotsOf(w)));
  const spot = (at: string, name: string, shape: Element, x: number, y: number, dark: boolean) => {
    const n = count(at), bad = crowded(at), t = svg("text", { x, y: y + 5, class: dark ? "dark" : "" }); t.textContent = bad ? `${n}!` : String(n);
    const g = svg("g", { role: "button", tabindex: 0, "aria-label": `${name}, ${n} paintings${bad ? ", too full" : ""}`, "aria-pressed": String(at === place), class: at === place ? "on" : "" }, shape, t);
    g.addEventListener("click", () => go(at)); g.addEventListener("keydown", (e) => { if ((e as KeyboardEvent).key === "Enter" || (e as KeyboardEvent).key === " ") { e.preventDefault(); go(at); } }); s.append(g);
  };
  const say2 = (t: string, x: number, y: number) => { const e = svg("text", { x, y, class: "name" }); e.textContent = t; s.append(e); };
  spot("chapel", "Chapel", svg("rect", { x: 160, y: 4, width: 40, height: 30, rx: 3, fill: "#fff" }), 180, 19, true); spot("library", "Vatel’s library", svg("path", { d: "M282 4h20l14 14v20l-14 14h-20l-14-14v-20z", fill: "#8d6e5c" }), 292, 28, false); spot("house", "House on the hill", svg("circle", { cx: 68, cy: 28, r: 25, fill: "#54727b" }), 68, 28, false); spot("rotunda", "Rotunda", svg("circle", { cx: 180, cy: 78, r: 32, fill: "#fff" }), 180, 78, true);
  spot("open", "Shelters and pavilion", svg("path", { d: "M4 92l22-16 22 16v20h-44z", fill: "#7199a6" }), 26, 97, false);
  HALLS.forEach(([hall, rooms], k) => rooms.forEach((c, r) => { const x = k ? 146 - (r + 1) * 36 : 214 + r * 36; spot(`h${k}${r}`, `${hall}, ${c} room`, svg("rect", { x, y: 120, width: 34, height: 48, rx: 3, fill: COLOURS[c] }), x + 17, 144, false); }));
  say2("Chapel", 228, 23); say2("Rotunda", 244, 82); say2("West hall", 74, 184); say2("East hall", 286, 184); say2("Fountain", 180, 148); say2("Vatel’s library", 292, 66); say2("House on the hill", 68, 67); say2("Out in the open", 84, 98);
  return s;
}
function editor() {
  const h = open!, p = (h.plan = complete(h.plan, piece)), out = $("gOut"), title = field("Title", el("input", { value: h.title, maxLength: 120, placeholder: "The Sky Castle" })), words = field("A few lines for the entrance", el("textarea", { rows: 3, value: h.words, maxLength: 600 }));
  title.input.addEventListener("input", () => { h.title = title.input.value; keep(); }); words.input.addEventListener("input", () => { h.words = words.input.value; keep(); });
  const room = el("div"), plan = el("div");
  const change = () => { keep(); draw(); };
  const add = (w: Wall, i = -1) => choose({
    title: i >= 0 ? "Put another in its place" : "Choose a painting", foot: "Only paintings with a picture and a size can hang, once they are on the public site.",
    list: () => desk.now.works.filter((x) => hangable.has(x.id) && piece(x.id) && !desk.papers.edits.hidden.includes(x.id) && !w.get().includes(x.id)).map((x) => ({ id: x.id, note: whereIs(p, x.id) })),
    done: (id) => { lift(p, id); const v = w.get().filter((x) => w.most === 1 || x); if (w.most === 1) w.set([id]); else if (i >= 0 && i < v.length) { v[i] = id; w.set(v); } else w.set([...v, id]); picked = null; change(); },
  });
  function draw() {
    plan.replaceChildren(map(p, (at) => { place = at; picked = null; draw(); }));
    const list = walls(p, place), name = PARTS().find(([at]) => at === place)![1];
    room.replaceChildren(el("h2", { textContent: name }), el("div", { className: ["rotunda", "chapel", "house", "open"].includes(place) ? "singles" : "wallset" }, ...list.map((w) => {
      const s = spotsOf(w), v = w.get(), full = !fine(w, s), sel = picked?.wall === w.name ? picked.i : -1, id = sel >= 0 ? v[sel] : null, a = id ? work(id) : null;
      const step = (by: number) => { const to = sel + (w.flip ? -by : by); w.set(move(v, sel, to)); picked = { wall: w.name, i: to }; change(); }, end = w.flip ? v.length - 1 : 0, last = w.flip ? 0 : v.length - 1;
      const left = button("Move left", () => step(-1)), right = button("Move right", () => step(1)); left.disabled = sel === end; right.disabled = sel === last;
      const box = el("div", { className: `one${w.most > 1 ? " broad" : ""}` }, el("h3", { textContent: w.name }));
      box.append(elevation(w, s.spots, s.wide, (i) => { picked = picked?.wall === w.name && picked.i === i ? null : { wall: w.name, i }; draw(); }));
      if (full) box.append(el("p", { className: "warn", textContent: s.wide > w.room.w ? `Too wide by ${Math.ceil((s.wide - w.room.w) * 100)} cm. ${w.most > 1 ? "Take one down, or hang them close together." : "Choose a smaller one."}` : "Too tall for this wall. Choose a smaller one." }));
      if (a) box.append(el("p", { className: "sub", textContent: `${a.title}, ${a.dimensions}` }));
      box.append(el("p", { className: "does" }, ...(a ? [...(w.most > 1 ? (w.group!.get() ? [] : [left, right]) : []), button("Replace", () => add(w, sel)), button("Take down", () => { lift(p, id!); picked = null; change(); })] : v.some((x) => x && piece(x)) && w.most === 1 ? [] : [button("Add a painting", () => add(w))])));
      if (w.group && !a) { const c = el("input", { type: "checkbox", checked: w.group.get() }); c.addEventListener("change", () => { w.group!.set(c.checked); picked = null; change(); }); box.append(el("label", { className: "tick" }, c, "Hang close together, small works in columns")); }
      return box;
    })));
    const hung = all(p).filter((id) => piece(id)).length; $("gCount").textContent = `${hung} ${hung === 1 ? "painting" : "paintings"} hung`;
  }
  const back = button("← All exhibitions", async () => { if (saving) { clearTimeout(saving); saving = 0; const r = await send("/api/desk/hang", { save: { id: h.id, title: h.title, words: h.words, plan: p } }); if (!r) return; put(r); } open = null; hangs(); scrollTo(0, 0); }, "plain");
  out.replaceChildren(el("p", { className: "does" }, back, el("span", { id: "gState", role: "status", textContent: "Saved" })), title.label, words.label,
    el("p", { className: "does" }, el("a", { className: "btn", href: `/gallery?draft=${h.id}`, target: "_blank", textContent: "Walk through it" }), el("span", { id: "gCount" })),
    el("p", { className: "sub", textContent: "Choose a room on the plan, then tap a painting to move it, replace it or take it down. Everything is drawn to scale." }), plan, room);
  draw();
}
