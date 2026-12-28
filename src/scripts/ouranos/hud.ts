/* What lies over the world: the map with its settings, and the short hints of the first minute. */
export type Place = { name: string; x: number; z: number; look: [number, number]; at?: [number, number]; /** Only an outline until somebody has been within so many metres of it. */ find?: number; /** A small one: a dot rather than a name. */ dot?: boolean };
export type Settings = { calm: boolean; speed: number; quality: "auto" | "light" | "best"; sound: boolean; evening: boolean };
/** What the map picture covers: its middle and its width in metres (see `map` in the test view). */
export const MAP = { x: -42, z: -92, span: 350 };

const KEY = "ouranos-settings";
export function loadSettings(): Settings {
  const base: Settings = { calm: matchMedia("(prefers-reduced-motion: reduce)").matches, speed: 1, quality: "auto", sound: true, evening: false };
  try { return { ...base, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return base; }
}
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export function makeHud(o: { settings: Settings; places: Place[]; where: () => { x: number; z: number; yaw: number }; goTo: (p: Place) => void; onOpen: () => void; onClose: () => void; changed: (s: Settings) => void }) {
  const panel = $("map"), tip = $("tip"), art = $("mapArt"), you = $("mapYou"), veil = $("veil"), s = o.settings;
  const pct = (x: number, z: number) => [50 + ((x - MAP.x) / MAP.span) * 100, 50 + ((z - MAP.z) / MAP.span) * 100];
  /** Places that this visitor has found, and whether they asked to be shown the rest. */
  const FOUND = "ouranos-map", seen = new Set<string>(); try { (localStorage.getItem(FOUND) ?? "").split("|").filter(Boolean).forEach((k) => seen.add(k)); } catch { /* private browsing */ }
  const hidden: { p: Place; b: HTMLButtonElement }[] = [], more = $<HTMLButtonElement>("mapAll");
  const dress = () => {
    const all = seen.has("*");
    for (const { p, b } of hidden) { const been = seen.has(p.name), known = been || all; b.classList.toggle("unseen", !known); b.classList.toggle("told", known && !been); b.disabled = !known; b.textContent = known && !p.dot ? p.name : ""; b.setAttribute("aria-label", known ? p.name : "A place you have not found yet"); b.title = known ? p.name : ""; }
    const n = hidden.filter((h) => seen.has(h.p.name)).length; $("mapFound").textContent = n === hidden.length && n ? "You have found every hidden place." : `Hidden places found: ${n} of ${hidden.length}`; more.hidden = all || n === hidden.length;
  };
  const remember = (k: string) => { seen.add(k); try { localStorage.setItem(FOUND, [...seen].join("|")); } catch { /* private browsing */ } dress(); };
  more.addEventListener("click", () => remember("*"));
  let told = 0;
  /** The visitor is here now: has a place been found? */
  const visit = (x: number, z: number) => { for (const { p } of hidden) if (!seen.has(p.name)) { const [a, b] = p.at ?? [p.x, p.z]; if (Math.min(Math.hypot(a - x, b - z), Math.hypot(p.x - x, p.z - z)) < p.find!) { remember(p.name); told = performance.now() + 4200; tip.textContent = `On your map: ${p.name}`; } } };
  const listed: Place[] = [];
  const add = (more: Place[]) => { for (const p of more) {
    listed.push(p);
    const b = document.createElement("button"), [l, t] = pct(...(p.at ?? [p.x, p.z] as [number, number]));
    b.type = "button"; b.className = "place"; b.style.left = l + "%"; b.style.top = t + "%"; b.textContent = p.name;
    b.addEventListener("click", () => { shut(); fade(() => o.goTo(p)); });
    if (p.dot) b.classList.add("dot"); if (p.find) hidden.push({ p, b });
    art.append(b);
  } dress(); };
  /** Close the eyes for a moment while something jumps. */
  const fade = (then: () => void) => { veil.classList.add("on"); setTimeout(() => { then(); setTimeout(() => veil.classList.remove("on"), 120); }, 320); };
  const open = () => {
    const { x, z, yaw } = o.where(), [l, t] = pct(x, z);
    you.style.left = l + "%"; you.style.top = t + "%"; you.style.transform = `translate(-50%, -50%) rotate(${-yaw}rad)`;
    panel.classList.add("show"); o.onOpen(); $("mapClose").focus({ preventScroll: true });
  };
  const shut = () => { if (!panel.classList.contains("show")) return; panel.classList.remove("show"); (document.activeElement as HTMLElement | null)?.blur(); o.onClose(); };
  $("mapClose").addEventListener("click", shut);
  panel.addEventListener("click", (e) => { if (e.target === panel) shut(); });

  const calm = $<HTMLInputElement>("setCalm"), speed = $<HTMLInputElement>("setSpeed"), quality = $<HTMLSelectElement>("setQuality"), sound = $<HTMLInputElement>("setSound"), evening = $<HTMLInputElement>("setEvening");
  calm.checked = s.calm; speed.value = String(s.speed); quality.value = s.quality; sound.checked = s.sound; evening.checked = s.evening;
  evening.addEventListener("change", () => { s.evening = evening.checked; save(); });
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private browsing */ } o.changed(s); };
  calm.addEventListener("change", () => { s.calm = calm.checked; save(); });
  sound.addEventListener("change", () => { s.sound = sound.checked; save(); });
  speed.addEventListener("input", () => { s.speed = +speed.value; save(); });
  quality.addEventListener("change", () => { s.quality = quality.value as Settings["quality"]; save(); location.reload(); });

  /* first-minute hints: each goes once it has been followed, and none come back on a later visit */
  let steps: { text: string; done: () => boolean }[] = [], shown = 0;
  const hints = (list: typeof steps) => { try { if (localStorage.getItem("ouranos-hints")) return; } catch { return; } steps = list; };
  const tick = (busy: boolean) => {
    if (told) { const on = performance.now() < told; tip.classList.toggle("show", on && !busy); if (!on) told = 0; return; }
    if (!steps.length) return;
    const now = performance.now();
    if (steps[0].done()) { steps.shift(); shown = now + 700; tip.classList.remove("show"); if (!steps.length) { try { localStorage.setItem("ouranos-hints", "1"); } catch { /* fine */ } } return; }
    tip.classList.toggle("show", !busy && now > shown);
    if (!busy && now > shown && tip.textContent !== steps[0].text) tip.textContent = steps[0].text;
  };
  add(o.places);
  return { open, shut, add, visit, fade, hints, tick, all: () => listed, get shown() { return panel.classList.contains("show"); } };
}
