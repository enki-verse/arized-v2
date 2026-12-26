/*
 * Fits the picture to the device. It times the frames while the visitor walks about; when they come too slowly it draws fewer
 * pixels, and brings the lighter trees, thinner grass and shorter reach of small plants closer. When there is time to spare it
 * tries the finer picture again. What suited a device is remembered for the next visit.
 */
type Level = { px: number; trees: number; grass: number; plants: number };
const LEVELS: Level[] = [
  { px: 1, trees: 1, grass: 1, plants: 1 },
  { px: 0.86, trees: 0.8, grass: 0.8, plants: 0.85 },
  { px: 0.74, trees: 0.62, grass: 0.6, plants: 0.7 },
  { px: 0.63, trees: 0.46, grass: 0.42, plants: 0.55 },
  { px: 0.54, trees: 0.32, grass: 0.28, plants: 0.42 },
];
/** How much of the detail is drawn just now: shares of the distances for trees and small plants, and of the blades of grass. */
export const detail: Omit<Level, "px"> = { trees: 1, grass: 1, plants: 1 };

const SLOW = 22.5, QUICK = 18.6; // milliseconds a frame: below 45 a second is too slow, about 60 is as good as it gets
const KEY = "ouranos-pace";
const median = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1];

export function makePace(o: { /** Level to start from when nothing is remembered. */ from: number; /** Stay there. */ fixed: boolean; show: (px: number) => void; /** The device has shown that it can draw everything at its finest. */ easy: () => void }) {
  let level = o.from, frames: number[] = [], spent = 0, calm = 0, idle = 1500, easy = false, long = 0;
  /** Levels that turned out too slow, and until when not to try them again. */
  const barred = LEVELS.map(() => ({ until: 0, wait: 30000 }));
  /** After a step: the time a frame took before it, to see whether the step helped at all. */
  let before: { ms: number; level: number } | null = null, cap = 0;
  if (!o.fixed) try { const k = localStorage.getItem(KEY); if (k !== null && LEVELS[+k]) level = Math.max(+k, o.from ? 1 : 0); } catch { /* private browsing */ }
  const apply = () => { const { px, ...rest } = LEVELS[level]; Object.assign(detail, rest); return px; };
  const set = (to: number) => {
    level = Math.min(LEVELS.length - 1, Math.max(0, to)); o.show(apply()); idle = 500; frames = []; spent = 0; calm = 0;
    if (!o.fixed) try { localStorage.setItem(KEY, String(level)); } catch { /* private browsing */ }
  };
  const judge = (now: number) => {
    const ms = median(frames), slow = cap ? cap * 1.3 : SLOW; frames = []; spent = 0;
    if (before) {
      const was = before; before = null;
      if (was.level < level && ms > was.ms * 0.94 && Math.abs(ms - 33.3) < 2.5 && Math.abs(was.ms - 33.3) < 2.5) { cap = ms; set(was.level); return; } // held at 30 a second by the device itself, as when saving power: a plainer picture gains nothing
      if (was.level > level && ms > slow) { const b = barred[level]; b.until = now + b.wait; b.wait *= 3; set(was.level); return; } // the finer picture was too much
    }
    if (cap && ms < 24) cap = 0; // no longer held back
    if (ms > slow) { if (level < LEVELS.length - 1) { before = { ms, level }; set(level + (ms > slow * 1.7 && !cap ? 2 : 1)); } return; }
    if (ms > (cap ? cap * 1.1 : QUICK)) { calm = 0; return; }
    calm++;
    if (calm >= 6 && level > 0 && now > barred[level - 1].until) { before = { ms, level }; set(level - 1); }
    else if (calm >= 9 && level === 0 && !cap && !easy) { easy = true; o.easy(); }
  };
  apply();
  return {
    /** Once a frame, with the time since the one before. `fair` is false while something else holds up the page. */
    frame(ms: number, now: number, fair: boolean) {
      if (o.fixed) return;
      long = ms > 400 ? long + 1 : 0;
      if (!fair || long === 1 || long === 2) { frames = []; spent = 0; idle = Math.max(idle, 400); return; } // a single long wait says nothing, a row of them does
      if (idle > 0) { idle -= ms; return; }
      frames.push(ms); spent += ms;
      if (spent > 1200 && (frames.length >= 8 || (long > 4 && frames.length >= 2))) judge(now);
    },
    get level() { return level; },
    get px() { return LEVELS[level].px; },
  };
}
