/*
 * On a phone the gallery is two pages, one inside the other. A phone can hold only one island, so a crossing loads the world afresh, and a
 * page that goes takes its sound with it. So a small outer page (shell.ts) keeps the sound, and the world is a page within it that can go
 * and come again while the wind blows on. Nothing of the world may be kept out there, or its memory would never come back.
 */
import { makeSound, type Ears, type Fall } from "./sound";

type Voice = ReturnType<typeof makeSound>;
export type Shell = {
  sound: Omit<Voice, "close" | "measure" | "heard"> & { readonly heard: boolean; /** What the visitor has chosen, and whether Ari is talking. */ set: (on: boolean, hush: boolean) => void };
  /** The world inside has something to show. */
  here: () => void;
  /** Take the world away and bring it back on the other land; `search` is its address from the question mark. */
  cross: (to: string, search: string) => void;
};
const shell = ((): Shell | null => { try { return (window.frameElement as (Element & { shell?: Shell }) | null)?.shell ?? null; } catch { return null; } })();
export { shell };
/** The page whose address, history and zoom the visitor sees. */
export const page = (shell ? window.parent : window) as Window & typeof globalThis;
/** Whether this page should be the outer one: only on a phone that holds one island at a time. */
export function outside() {
  if (shell || window.top !== window || !matchMedia("(pointer: coarse)").matches) return false;
  const q = new URLSearchParams(location.search); if (q.has("shot") || q.has("single")) return false; // ?single: the world alone, as it was
  try { return JSON.parse(localStorage.getItem("ouranos-settings") || "{}").quality !== "best"; } catch { return true; }
}
/** The sound out there, for the world in here. If the phone will not let the outer page be heard, the world makes its own, as it does alone. */
export function borrowed(s: Shell["sound"], o: { on: () => boolean; hush: () => boolean; fountains: Fall[] }): Voice {
  const falls = [...o.fountains]; let own: Voice | null = null, asked = 0;
  const set = () => s.set(o.on() && !own, o.hush());
  set(); s.add(o.fountains);
  return {
    play: (what) => (own ?? s).play(what), paper: () => (own ?? s).paper(), click: () => (own ?? s).click(), bells: () => (own ?? s).bells(),
    add(more) { falls.push(...more); if (own) own.add(more); s.add(more); },
    get heard() { return (own ?? s).heard; },
    said: () => (own ? `its own, ${own.said()}` : `outer, ${s.said()}`),
    close() { own?.close(); }, // the one out there is not ours to close
    start() {
      if (!o.on()) return;
      if (!own && !s.heard && asked && performance.now() - asked > 1500) { own = makeSound({ ...o, fountains: falls }); set(); s.update(0, ears, 0); }
      if (own) { own.start(); return; }
      if (s.heard) asked = 0; else asked ||= performance.now();
      set(); s.start();
    },
    update(dt, e, moved) { ears = e; if (own) { own.update(dt, e, moved); return; } set(); s.update(dt, e, moved); },
    measure: async () => [0, 0],
  };
}
let ears: Ears = { x: 0, z: 0, yaw: 0, indoors: 0, height: 0, ground: "stone" };
