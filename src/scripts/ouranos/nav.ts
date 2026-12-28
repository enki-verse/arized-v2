/*
 * Finding a way on foot. A handful of places are named by hand (path bends, doorways, the middle of each room);
 * every two that can be walked between in a straight line are joined, and routes run along those joins.
 */
export type P2 = [x: number, z: number];
type Seg = { ax: number; az: number; bx: number; bz: number; r: number };
type Circ = { x: number; z: number; r: number };

export function makeNav(places: P2[], segs: Seg[], circs: Circ[], height: (x: number, z: number) => number, edge: (x: number, z: number) => number) {
  const BODY = 0.42; // half the width a walker needs, a little more than the collisions ask
  const nearest = (s: Seg, x: number, z: number) => {
    const vx = s.bx - s.ax, vz = s.bz - s.az, t = Math.max(0, Math.min(1, ((x - s.ax) * vx + (z - s.az) * vz) / (vx * vx + vz * vz)));
    return Math.hypot(x - s.ax - vx * t, z - s.az - vz * t);
  };
  /** What stands near each square of the ground, so that a step is only measured against its neighbours. Made again whenever something has been put up or taken away. */
  const CELL = 4, squares = new Map<number, { circs: Circ[]; segs: Seg[] }>(), NONE = { circs: [] as Circ[], segs: [] as Seg[] }; let known = -1;
  const key = (i: number, j: number) => (i + 512) * 1024 + j + 512, cell = (v: number) => Math.floor(v / CELL);
  const around = (x: number, z: number) => {
    const now = circs.length * 65536 + segs.length;
    if (now !== known) {
      known = now; squares.clear();
      const put = (x0: number, z0: number, x1: number, z1: number, to: (q: typeof NONE) => void) => { for (let i = cell(x0 - BODY); i <= cell(x1 + BODY); i++) for (let j = cell(z0 - BODY); j <= cell(z1 + BODY); j++) { const k = key(i, j); let q = squares.get(k); if (!q) squares.set(k, (q = { circs: [], segs: [] })); to(q); } };
      for (const c of circs) put(c.x - c.r, c.z - c.r, c.x + c.r, c.z + c.r, (q) => q.circs.push(c));
      for (const s of segs) put(Math.min(s.ax, s.bx) - s.r, Math.min(s.az, s.bz) - s.r, Math.max(s.ax, s.bx) + s.r, Math.max(s.az, s.bz) + s.r, (q) => q.segs.push(s));
    }
    return squares.get(key(cell(x), cell(z))) ?? NONE;
  };
  /** `pad` is never more than BODY. */
  const free = (x: number, z: number, pad = BODY) => { const q = around(x, z); return !q.circs.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + pad) && !q.segs.some((s) => nearest(s, x, z) < s.r + pad) && edge(x, z) > 1.3; };
  /** Can someone walk straight from a to b? The ends themselves may be tight against a wall. */
  const clear = (a: P2, b: P2) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(len / 0.3));
    for (let i = 5; i < n - 5; i += 5) if (!free(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false; // a quick look first: most lines are blocked by something large
    const hs = [height(a[0], a[1])];
    for (let i = 1; i <= n; i++) {
      const x = a[0] + ((b[0] - a[0]) * i) / n, z = a[1] + ((b[1] - a[1]) * i) / n, y = height(x, z);
      const back = Math.min(i, 3); // over about a metre, so that a single step is no obstacle
      if (Math.abs(y - hs[i - back]) > Math.max(0.24, 0.72 * back * (len / n))) return false;
      if (Math.abs(y - hs[i - 1]) > 0.12) { // a kerb or a raised floor with no step up to it: the walker climbs no steeper than 0.75, so look closer
        let h0 = hs[i - 1]; for (let k = 1; k <= 4; k++) { const t = (i - 1 + k / 4) / n, h = height(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); if (Math.abs(h - h0) > (0.74 * len) / n / 4) return false; h0 = h; }
      }
      hs.push(y);
      const fromEnd = Math.min(i, n - i) * (len / n);
      if (!free(x, z, fromEnd < 0.7 ? 0.28 : BODY)) return false;
    }
    return true;
  };
  const far = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let joins: [number, number][][] = []; // each place's are worked out when a route first comes by
  const joined = (i: number) => joins[i] ??= places.flatMap((q, j) => (i !== j && far(places[i], q) < 26 && (joins[j] ? joins[j].some(([k]) => k === i) : clear(places[i], q)) ? [[j, far(places[i], q)] as [number, number]] : []));
  /** More places to walk between, once they are there. */
  const add = (more: P2[]) => { places.push(...more); joins = []; known = -1; };

  /** The way from a to b as a list of points, both included; null when there is none. */
  function route(a: P2, b: P2): P2[] | null {
    if (clear(a, b)) return [a, b];
    const cost = places.map((p) => (far(a, p) < 30 && clear(a, p) ? far(a, p) : Infinity)), from = places.map(() => -1), done = places.map(() => false);
    const out = places.map((p) => (far(b, p) < 30 && clear(p, b) ? far(b, p) : Infinity));
    let best = Infinity, end = -1;
    for (;;) {
      let k = -1;
      for (let i = 0; i < places.length; i++) if (!done[i] && cost[i] < (k < 0 ? Infinity : cost[k])) k = i;
      if (k < 0 || cost[k] >= best) break;
      done[k] = true;
      if (cost[k] + out[k] < best) { best = cost[k] + out[k]; end = k; }
      for (const [j, d] of joined(k)) if (cost[k] + d < cost[j]) { cost[j] = cost[k] + d; from[j] = k; }
    }
    if (end < 0) return null;
    const path: P2[] = [b];
    for (let k = end; k >= 0; k = from[k]) path.unshift(places[k]);
    path.unshift(a);
    return path;
  }
  /** Move a point off walls and columns to where someone could stand. */
  function stand(x: number, z: number): P2 {
    for (let it = 0; it < 8 && !free(x, z, 0.36); it++) {
      for (const s of segs) {
        const vx = s.bx - s.ax, vz = s.bz - s.az, t = Math.max(0, Math.min(1, ((x - s.ax) * vx + (z - s.az) * vz) / (vx * vx + vz * vz)));
        const dx = x - s.ax - vx * t, dz = z - s.az - vz * t, d = Math.hypot(dx, dz) || 1e-3, m = s.r + 0.38;
        if (d < m) { x += (dx / d) * (m - d); z += (dz / d) * (m - d); }
      }
      for (const c of circs) { const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz) || 1e-3, m = c.r + 0.38; if (d < m) { x += (dx / d) * (m - d); z += (dz / d) * (m - d); } }
    }
    return [x, z];
  }
  /** For checks: the places in sets that cannot reach each other. */
  const islands = () => { const seen = new Set<number>(), out: P2[][] = []; places.forEach((_, i) => { if (seen.has(i)) return; const q = [i], set: P2[] = []; seen.add(i); while (q.length) { const k = q.pop()!; set.push(places[k]); for (const [j] of joined(k)) if (!seen.has(j)) { seen.add(j); q.push(j); } } out.push(set); }); return out.sort((a, b) => b.length - a.length); };
  return { route, add, clear, stand, free, islands };
}
