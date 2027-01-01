/*
 * The order in which someone walking past the paintings meets them, worked out from where they hang, so it stays right
 * when paintings move or a hall changes length. Always clockwise: facing a painting, Next is the one to its right.
 * A hall is one loop: in along the wall on the left as far as the terrace, and back along the other wall to the door.
 * On the second land the walk goes from the long bridge round by the west, through the shelters and the pavilion, to the house on the hill,
 * and past the pond and the cloister to Vatel's library.
 */
import { HOUSE } from "./house-map";

type Spot = { x: number; y: number; z: number };
/** The two halls mirror each other: doors at x and -x, both on the line z, running outwards, w wide. */
type Halls = { x: number; z: number; w: number; library: { x: number; z: number }; house: { x: number; z: number; turn: number }; open: { x: number; z: number }[] };
const TURN = Math.PI * 2, CHAPEL_Z = -40;
/** On the second land. */
export const acrossAt = (at: Spot) => at.z < -100 || (at.x < -128 && at.z < 0);
/** In the great room of the house. */
export const inHouseAt = (at: Spot) => Math.hypot(at.x - HOUSE.x, at.z - HOUSE.z) < 17;
/** The places in the open (OUTSIDE in garden-map.ts) in the order of a walk: the red wanderer by the bridge, then west; the last lies between the house and the library. */
const WEST = [2, 1, 0, 5, 6, 7, 8, 3], openAt = (at: Spot, open: Halls["open"]) => open.findIndex((o) => Math.hypot(o.x - at.x, o.z - at.z) < 0.4);
const round = (x: number, z: number) => (TURN - Math.atan2(x, z)) % TURN; // clockwise, from the door on the south side

export function walkOrder<T extends { at: Spot }>(hung: T[], halls: Halls): T[] {
  const place = ({ x, y, z }: Spot): number[] => {
    const out = openAt({ x, y, z }, halls.open); if (out >= 0) return out >= 34 ? [4, 0.5, 18.5] : out >= 25 ? [6, 2, out] : out >= 17 ? [4, 0.5, out] : out >= 9 ? [6, 1, out] : out === 4 ? [6, 0, 0] : [4, WEST.indexOf(out), 0]; // the caverns lie on the way west, the glasshouse past the cloister; the ninth in the caverns hangs at the foot of the stair, after the two on the way down
    if (inHouseAt({ x, y, z })) return [5, 100 * ((round(x - halls.house.x, z - halls.house.z) + halls.house.turn) % TURN), -y];
    if (acrossAt({ x, y, z })) return [7, Math.round(round(x - halls.library.x, z - halls.library.z) * 100), -y];
    const deep = Math.abs(x) - halls.x, across = (z - halls.z) * Math.sign(x); // negative on the left, walking in
    if (deep < -1 || Math.abs(across) > halls.w / 2 + 0.1) return [z < CHAPEL_Z ? 3 : 2, round(x, z), -y]; // round the rotunda from its door, then the chapel
    // small works hang in columns: each is read from the top down
    return [x > 0 ? 0 : 1, across < 0 ? 0 : 1, Math.round((across < 0 ? deep : -deep) * 100), -y];
  };
  return hung.map((o) => ({ o, k: place(o.at) }))
    .sort((a, b) => { const i = a.k.findIndex((v, n) => v !== b.k[n]); return i < 0 ? 0 : a.k[i] - b.k[i]; })
    .map(({ o }) => o);
}

const ROOM = 7.625; // from one arch of a hall to the next
/**
 * The guided tour: a few of those paintings, in the same order, spread evenly so the walk never skips far or turns back.
 * One from each side of every hall room, every third in the rotunda, the chapel, half of the great room, and one on each wall of the library,
 * and out in the open the two that lie on the way and one in the cloister; the others are for those who explore.
 * `facing` is the way a painting looks; those only seen by turning round on the way are left to visitors on their own.
 */
export function tourStops<T extends { at: Spot; facing: Spot }>(order: T[], halls: Halls, better: (a: T, b: T) => number): T[] {
  const stretches = new Map<string, T[]>();
  let nth = 0, great = 0;
  for (const o of order) {
    const { x, z } = o.at, deep = Math.abs(x) - halls.x, across = (z - halls.z) * Math.sign(x);
    let key: string; const out = openAt(o.at, halls.open);
    if (out >= 0 && out !== 2 && out !== 4 && out < 9) continue;
    if (out >= 0) key = out >= 34 ? "caverns" : out >= 25 ? "glasshouse" : out >= 17 ? "caverns" : out >= 9 ? "cloister" : `open ${out}`;
    else if (inHouseAt(o.at)) key = `house ${Math.floor(great++ / 2)}`;
    else if (acrossAt(o.at)) key = `library ${Math.floor(round(x - halls.library.x, z - halls.library.z) / (TURN / 4))}`;
    else if (deep < -1 || Math.abs(across) > halls.w / 2 + 0.1) key = z < CHAPEL_Z ? "chapel" : `rotunda ${Math.floor(nth++ / 3)}`;
    else {
      const walking = across < 0 ? 1 : -1; // in on the left, back on the right
      if (o.facing.x * Math.sign(x) * walking > 0.5) continue;
      key = `${x > 0} ${across < 0} ${Math.floor((deep + 0.3) / ROOM)}`;
    }
    stretches.set(key, [...(stretches.get(key) ?? []), o]);
  }
  const best = new Set([...stretches.values()].map((set) => [...set].sort(better)[0]));
  return order.filter((o) => best.has(o));
}
