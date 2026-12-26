/* What lies over the world: the map with its settings, and the short hints of the first minute. */
export type Place = { name: string; x: number; z: number; look: [number, number]; at?: [number, number] };
export type Settings = { calm: boolean; speed: number; quality: "auto" | "light" | "best"; sound: boolean };
/** What the map picture covers: its middle and its width in metres (see `map` in the test view). */
export const MAP = { x: -42, z: -92, span: 350 };

const KEY = "ouranos-settings";
export function loadSettings(): Settings {
  const base: Settings = { calm: matchMedia("(prefers-reduced-motion: reduce)").matches, speed: 1, quality: "auto", sound: true };
  try { return { ...base, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return base; }
}
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export function makeHud(o: { settings: Settings; places: Place[]; where: () => { x: number; z: number; yaw: number }; goTo: (p: Place) => void; onOpen: () => void; onClose: () => void; changed: (s: Settings) => void }) {
  const panel = $("map"), art = $("mapArt"), you = $("mapYou"), veil = $("veil"), s = o.settings;
  const pct = (x: number, z: number) => [50 + ((x - MAP.x) / MAP.span) * 100, 50 + ((z - MAP.z) / MAP.span) * 100];
  const add = (more: Place[]) => { for (const p of more) {
    const b = document.createElement("button"), [l, t] = pct(...(p.at ?? [p.x, p.z] as [number, number]));
    b.type = "button"; b.className = "place"; b.style.left = l + "%"; b.style.top = t + "%"; b.textContent = p.name;
    b.addEventListener("click", () => { shut(); fade(() => o.goTo(p)); });
    art.append(b);
  } };
  add(o.places);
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

  const calm = $<HTMLInputElement>("setCalm"), speed = $<HTMLInputElement>("setSpeed"), quality = $<HTMLSelectElement>("setQuality"), sound = $<HTMLInputElement>("setSound");
  calm.checked = s.calm; speed.value = String(s.speed); quality.value = s.quality; sound.checked = s.sound;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private browsing */ } o.changed(s); };
  calm.addEventListener("change", () => { s.calm = calm.checked; save(); });
  sound.addEventListener("change", () => { s.sound = sound.checked; save(); });
  speed.addEventListener("input", () => { s.speed = +speed.value; save(); });
  quality.addEventListener("change", () => { s.quality = quality.value as Settings["quality"]; save(); location.reload(); });

  /* first-minute hints: each goes once it has been followed, and none come back on a later visit */
  const tip = $("tip");
  let steps: { text: string; done: () => boolean }[] = [], shown = 0;
  const hints = (list: typeof steps) => { try { if (localStorage.getItem("ouranos-hints")) return; } catch { return; } steps = list; };
  const tick = (busy: boolean) => {
    if (!steps.length) return;
    const now = performance.now();
    if (steps[0].done()) { steps.shift(); shown = now + 700; tip.classList.remove("show"); if (!steps.length) { try { localStorage.setItem("ouranos-hints", "1"); } catch { /* fine */ } } return; }
    tip.classList.toggle("show", !busy && now > shown);
    if (!busy && now > shown && tip.textContent !== steps[0].text) tip.textContent = steps[0].text;
  };
  return { open, shut, add, fade, hints, tick, get shown() { return panel.classList.contains("show"); } };
}
