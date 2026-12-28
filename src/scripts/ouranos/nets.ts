/*
 * A surface from a distance function, by naive surface nets: one point in each cell that the surface passes through, at the mean of the
 * places where it crosses the cell's edges, joined into quads across every edge it crosses. Used for rock that is hollow inside.
 */
import * as THREE from "three";

export type Field = (x: number, y: number, z: number) => number;
/** Three-dimensional value noise and a few octaves of it, about 0 to 1. */
export function noise3(seed = 0) {
  const h = (x: number, y: number, z: number) => { let n = (x * 374761393 + y * 668265263 + z * 1274126177 + seed * 974711) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
  const s = (t: number) => t * t * (3 - 2 * t);
  const one = (x: number, y: number, z: number) => {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), a = s(x - i), b = s(y - j), c = s(z - k);
    const l = (p: number, q: number, t: number) => p + (q - p) * t;
    return l(l(l(h(i, j, k), h(i + 1, j, k), a), l(h(i, j + 1, k), h(i + 1, j + 1, k), a), b), l(l(h(i, j, k + 1), h(i + 1, j, k + 1), a), l(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), a), b), c);
  };
  return (x: number, y: number, z: number, octaves = 3) => { let t = 0, w = 0.5, f = 1, all = 0; for (let o = 0; o < octaves; o++) { t += w * one(x * f, y * f, z * f); all += w; w *= 0.5; f *= 2.03; } return t / all; };
}

/** The surface where `f` is 0, solid where it is below; inside the box from `lo` to `hi`, in cells `cell` wide. Faces look out of the solid. */
export async function surfaceNets(f: Field, lo: THREE.Vector3, hi: THREE.Vector3, cell: number, pause?: () => Promise<void>) {
  const nx = Math.ceil((hi.x - lo.x) / cell), ny = Math.ceil((hi.y - lo.y) / cell), nz = Math.ceil((hi.z - lo.z) / cell);
  const sx = nx + 1, sy = ny + 1, vals = new Float32Array(sx * sy * (nz + 1));
  for (let k = 0; k <= nz; k++) {
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) vals[i + sx * (j + sy * k)] = f(lo.x + i * cell, lo.y + j * cell, lo.z + k * cell);
    if (pause && k % 12 === 11) await pause();
  }
  const at = (i: number, j: number, k: number) => vals[i + sx * (j + sy * k)];
  const index = new Int32Array(nx * ny * nz).fill(-1), pos: number[] = [];
  const E: [number, number, number, number, number, number][] = [[0, 0, 0, 1, 0, 0], [0, 1, 0, 1, 1, 0], [0, 0, 1, 1, 0, 1], [0, 1, 1, 1, 1, 1], [0, 0, 0, 0, 1, 0], [1, 0, 0, 1, 1, 0], [0, 0, 1, 0, 1, 1], [1, 0, 1, 1, 1, 1], [0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 0, 1], [0, 1, 0, 0, 1, 1], [1, 1, 0, 1, 1, 1]];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b, c, d, e, g] of E) {
      const p = at(i + a, j + b, k + c), q = at(i + d, j + e, k + g);
      if ((p < 0) === (q < 0)) continue;
      const t = p / (p - q); x += a + (d - a) * t; y += b + (e - b) * t; z += c + (g - c) * t; n++;
    }
    if (!n) continue;
    index[i + nx * (j + ny * k)] = pos.length / 3; pos.push(lo.x + (i + x / n) * cell, lo.y + (j + y / n) * cell, lo.z + (k + z / n) * cell);
  }
  const ix: number[] = [], cellAt = (i: number, j: number, k: number) => index[i + nx * (j + ny * k)];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) ix.push(a, c, b, a, d, c); else ix.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 0; i < nx; i++) { const p = at(i, j, k), q = at(i + 1, j, k); if ((p < 0) !== (q < 0)) quad(cellAt(i, j - 1, k - 1), cellAt(i, j, k - 1), cellAt(i, j, k), cellAt(i, j - 1, k), p >= 0); }
  for (let k = 1; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 1; i < nx; i++) { const p = at(i, j, k), q = at(i, j + 1, k); if ((p < 0) !== (q < 0)) quad(cellAt(i - 1, j, k - 1), cellAt(i - 1, j, k), cellAt(i, j, k), cellAt(i, j, k - 1), p >= 0); }
  for (let k = 0; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) { const p = at(i, j, k), q = at(i, j, k + 1); if ((p < 0) !== (q < 0)) quad(cellAt(i - 1, j - 1, k), cellAt(i, j - 1, k), cellAt(i, j, k), cellAt(i - 1, j, k), p >= 0); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix);
  // normals from the field itself, which is smoother than from the faces
  const nor = new Float32Array(pos.length), e = cell * 0.5;
  for (let v = 0; v < pos.length; v += 3) {
    const [x, y, z] = [pos[v], pos[v + 1], pos[v + 2]], a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1;
    nor[v] = a / l; nor[v + 1] = b / l; nor[v + 2] = c / l;
  }
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  return g;
}
