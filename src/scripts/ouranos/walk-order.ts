/*
 * The order in which someone walking past the paintings meets them, worked out from where they hang, so it stays right
 * when paintings move or a hall changes length. Always clockwise: facing a painting, Next is the one to its right.
 * A hall is one loop: in along the wall on the left, across the far end, and back along the other wall to the door.
 */
type Spot = { x: number; y: number; z: number };
/** The two halls mirror each other: doors at x and -x, both on the line z, running l outwards and w wide. */
type Halls = { x: number; z: number; l: number; w: number };
const TURN = Math.PI * 2, CHAPEL_Z = -40;

export function walkOrder<T extends { at: Spot }>(hung: T[], halls: Halls): T[] {
  const place = ({ x, y, z }: Spot): number[] => {
    const deep = Math.abs(x) - halls.x, across = (z - halls.z) * Math.sign(x); // negative on the left, walking in
    if (deep < -1 || Math.abs(across) > halls.w / 2 + 0.1) return [z < CHAPEL_Z ? 3 : 2, (TURN - Math.atan2(x, z)) % TURN, -y]; // round the rotunda from its door, then the chapel
    const far = deep > halls.l - 0.5 && Math.abs(across) < 1; // the middle of the end wall
    // small works hang in columns: each is read from the top down
    return [x > 0 ? 0 : 1, far ? 1 : across < 0 ? 0 : 2, Math.round((across < 0 ? deep : -deep) * 100), -y];
  };
  return hung.map((o) => ({ o, k: place(o.at) }))
    .sort((a, b) => { const i = a.k.findIndex((v, n) => v !== b.k[n]); return i < 0 ? 0 : a.k[i] - b.k[i]; })
    .map(({ o }) => o);
}

const ROOM = 7.625; // from one arch of a hall to the next
/**
 * The guided tour: a few of those paintings, in the same order, spread evenly so the walk never skips far or turns back.
 * One from each side of every hall room, one on each far wall, every third in the rotunda, and the chapel.
 * `facing` is the way a painting looks; those only seen by turning round on the way are left to visitors on their own.
 */
export function tourStops<T extends { at: Spot; facing: Spot }>(order: T[], halls: Halls, better: (a: T, b: T) => number): T[] {
  const stretches = new Map<string, T[]>();
  let round = 0;
  for (const o of order) {
    const { x, z } = o.at, deep = Math.abs(x) - halls.x, across = (z - halls.z) * Math.sign(x);
    let key: string;
    if (deep < -1 || Math.abs(across) > halls.w / 2 + 0.1) key = z < CHAPEL_Z ? "chapel" : `rotunda ${Math.floor(round++ / 3)}`;
    else if (deep > halls.l - 0.5 && Math.abs(across) < 1) key = `end ${x > 0}`;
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
