/** The paintings a visitor has collected. Kept only in their own browser. */
export type Picked = { id: string; title: string; thumb: string };
const KEY = "arized-selection", PRICES = "arized-selection-prices", CHANGED = "selection-changed";

// Private windows can refuse storage: the selection then lasts as long as the page.
let here: Picked[] = [], prices = true;
const keep = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch {} };
const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };

export function picked(): Picked[] {
  const kept = read(KEY);
  if (kept) try { here = (JSON.parse(kept) as Picked[]).filter((p) => /^[a-z0-9-]+$/.test(p.id)); } catch {}
  return here;
}
function save(list: Picked[]) {
  here = list;
  keep(KEY, JSON.stringify(list));
  dispatchEvent(new Event(CHANGED));
}
export const add = (p: Picked) => { if (!picked().some((x) => x.id === p.id)) save([...picked(), p]); };
export const remove = (id: string) => save(picked().filter((p) => p.id !== id));
export const clear = () => save([]);
export const showPrices = () => (read(PRICES) ?? String(prices)) !== "false";
export function setPrices(on: boolean) { prices = on; keep(PRICES, String(on)); }

/** Runs now, and whenever the selection changes here or in another tab. */
export function onPicked(run: (list: Picked[]) => void) {
  const now = () => run(picked());
  addEventListener(CHANGED, now);
  addEventListener("storage", (e) => { if (e.key === KEY) now(); });
  addEventListener("pageshow", now);
  now();
}

/** Every button with data-pick adds or removes its painting. */
export const pickOf = (b: HTMLElement): Picked => ({ id: b.dataset.pick!, title: b.dataset.title!, thumb: b.dataset.thumb! });
export function wirePicks() {
  const buttons = document.querySelectorAll<HTMLButtonElement>("button[data-pick]");
  buttons.forEach((b) => b.addEventListener("click", () => (b.getAttribute("aria-pressed") === "true" ? remove(b.dataset.pick!) : add(pickOf(b)))));
  onPicked((list) => {
    const ids = new Set(list.map((p) => p.id));
    buttons.forEach((b) => {
      const on = ids.has(b.dataset.pick!);
      b.setAttribute("aria-pressed", String(on));
      if (b.dataset.words !== undefined) b.textContent = on ? "In your selection" : "Add to selection";
    });
  });
}
