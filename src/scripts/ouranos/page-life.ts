/*
 * Phones close a page that has grown too big for them, and load it afresh without a word. This notices that it happened, so that
 * visitors find themselves where they were and the next page asks less of the phone.
 */
export type Spot = { x: number; z: number; yaw: number; pitch: number };
const SPOT = "ouranos-pos2", OPEN = "ouranos-open", TIGHT = "ouranos-tight", TRIES = "ouranos-tries", DAYS = 14 * 864e5;
const read = (s: () => Storage, k: string) => { try { return s().getItem(k); } catch { return null; } };
const write = (s: () => Storage, k: string, v: string | null) => { try { if (v === null) s().removeItem(k); else s().setItem(k, v); } catch { /* private browsing */ } };
const tab = () => sessionStorage, kept = () => localStorage;

/** How the page before this one ended in this tab. Ask once, before `watch`. */
export function lastPage(): "cut short" | "closed" { const was = read(tab, OPEN); write(tab, OPEN, null); return was === "walking" ? "cut short" : "closed"; }
/** Does this phone need the smaller gallery? Remembered for two weeks after a page was cut short. */
export function isTight(cut: boolean) { if (cut) write(kept, TIGHT, String(Date.now())); return Date.now() - Number(read(kept, TIGHT) ?? 0) < DAYS; }
export function savedSpot(): Spot | null { try { return JSON.parse(read(tab, SPOT) ?? "null"); } catch { return null; } }
export const saveSpot = (s: Spot) => write(tab, SPOT, JSON.stringify(s));
/** The graphics chip was lost: is it worth loading afresh? Twice in a row, and then no more, or a phone that cannot manage would go round for ever. */
export function mayRetry() { const n = Number(read(tab, TRIES) ?? 0); write(tab, TRIES, n < 2 ? String(n + 1) : null); return n < 2; }
/** A visitor has been walking for a minute without trouble: the next trouble starts counting from nothing. */
export const settled = () => write(tab, TRIES, null);
/** Say that a visitor is walking about, until the page is left in the ordinary way or goes out of sight. */
export function watch() {
  const say = () => write(tab, OPEN, document.hidden ? null : "walking");
  say(); document.addEventListener("visibilitychange", say); addEventListener("pagehide", () => write(tab, OPEN, null)); addEventListener("pageshow", say);
}
