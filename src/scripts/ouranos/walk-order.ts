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
