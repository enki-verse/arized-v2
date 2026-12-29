/*
 * On a phone the gallery is two pages, one inside the other. A phone can hold only one island, so a crossing loads the world afresh, and a
 * page that goes takes its sound with it. So a small outer page (shell.ts) keeps the sound, and the world is a page within it that can go
 * and come again while the wind blows on. Nothing of the world may be kept out there, or its memory would never come back.
 */
import type { Ears, Fall, makeSound } from "./sound";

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
/** The sound out there, for the world in here. */
export function borrowed(s: Shell["sound"], o: { on: () => boolean; hush: () => boolean; fountains: Fall[] }) {
  const set = () => s.set(o.on(), o.hush());
  set(); s.add(o.fountains);
  return {
    play: s.play, paper: s.paper, click: s.click, bells: s.bells, add: s.add,
    get heard() { return s.heard; },
    /** It is not ours to close. */
    close() {},
    start() { set(); s.start(); },
    update(dt: number, e: Ears, moved: number) { set(); s.update(dt, e, moved); },
    measure: async () => [0, 0],
  };
}
