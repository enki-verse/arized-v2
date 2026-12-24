/** Working out which painting a picture is of, by its name and by what it looks like, and how large it is. No page in here, so it can be tested alone. */
import { slug, type Artwork } from "../../../netlify/shared/site.ts";

/** "the-fairy-raid_230cm x 140cm 2024.jpg" gives a title, a size and a year. */
export function guess(file: string) {
  let s = file.replace(/\.[a-z0-9]+$/i, "").replace(/[_]+/g, " "), dimensions = "", year = "";
  s = s.replace(/(\d+(?:\.\d+)?)\s*(?:cm)?[\s-]*[x×][\s-]*(\d+(?:\.\d+)?)\s*(?:cm)?/i, (_, a, b) => { dimensions = `${a} x ${b} cm`; return " "; });
  s = s.replace(/(?<!\d)(19[5-9]\d|20\d\d)(?!\d)/, (y) => { year = y; return " "; });
  s = s.replace(/-/g, " ").replace(/\s*\(\d+\)\s*$/, "").replace(/\s+/g, " ").trim();
  return { title: s ? s[0].toUpperCase() + s.slice(1) : "", dimensions, year };
}

/** How large a picture is, read without opening it: JPEG, PNG and TIFF, which between them are nearly everything. Null when it can't be told. */
export async function measure(file: Blob): Promise<{ w: number; h: number } | null> {
  const d = new DataView(await file.slice(0, 1 << 20).arrayBuffer()), n = d.byteLength;
  try {
    if (d.getUint32(0) === 0x89504e47) return { w: d.getUint32(16), h: d.getUint32(20) };
    const order = d.getUint16(0);
    if (order === 0xffd8) {
      let at = 2, turned = false;
      while (at + 9 < n) {
        if (d.getUint8(at) !== 0xff) return null;
        const mark = d.getUint8(at + 1), long = d.getUint16(at + 2); if (mark === 0xff) { at++; continue; }
        if (mark === 0xe1 && d.getUint32(at + 4) === 0x45786966) { const small = d.getUint16(at + 10) === 0x4949; turned ||= (tags(d, at + 10 + d.getUint32(at + 14, small), small).get(0x112) ?? 1) >= 5; }
        if (mark >= 0xc0 && mark <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mark)) { const h = d.getUint16(at + 5), w = d.getUint16(at + 7); return turned ? { w: h, h: w } : { w, h }; }
        at += 2 + long;
      }
      return null;
    }
    if (order === 0x4949 || order === 0x4d4d) { // the numbers are often at the end of the file
      const small = order === 0x4949; if (d.getUint16(2, small) !== 42) return null;
      const from = d.getUint32(4, small), t = tags(new DataView(await file.slice(from, from + 65536).arrayBuffer()), 0, small), w = t.get(256), h = t.get(257); return w && h ? ((t.get(0x112) ?? 1) >= 5 ? { w: h, h: w } : { w, h }) : null;
    }
  } catch { /* cut short, or not what it said it was */ }
  return null;
}
/** The first page of numbers in a TIFF, which is also how a JPEG says which way up it is. */
function tags(d: DataView, at: number, small: boolean): Map<number, number> {
  const out = new Map<number, number>();
  for (let i = 0, n = d.getUint16(at, small); i < n; i++) { const e = at + 2 + i * 12, kind = d.getUint16(e + 2, small); if (kind === 3) out.set(d.getUint16(e, small), d.getUint16(e + 8, small)); else if (kind === 4) out.set(d.getUint16(e, small), d.getUint32(e + 8, small)); }
  return out;
}

/** What a picture looks like, in 12 x 12 colours: `rgba` is that small picture. Two of the same painting come out alike whatever their size or brightness. */
export function look(rgba: ArrayLike<number>): Float32Array {
  const v = new Float32Array((rgba.length / 4) * 3); for (let i = 0, j = 0; i < rgba.length; i += 4) for (let c = 0; c < 3; c++) v[j++] = rgba[i + c];
  const mean = v.reduce((a, b) => a + b, 0) / v.length, long = Math.sqrt(v.reduce((a, b) => a + (b - mean) ** 2, 0)) || 1; return v.map((x) => (x - mean) / long);
}
const alike = (a: Float32Array, b: Float32Array) => a.reduce((t, x, i) => t + x * b[i], 0);
/** Tried on 50 of Ari's paintings against all 273: the same picture, even trimmed a little, scores about 0.95 or more, and different paintings stay under 0.9. */
export const SAME = 0.92;

const bare = (s: string) => slug(guess(s + ".x").title);
/** The painting a file is of. `sure` when nobody needs to look: it looks like one painting and no other, or its name is one painting's title. */
export function find(file: string, seen: Float32Array | null, works: Artwork[], looks: Map<string, Float32Array>): { id: string; sure: boolean } | null {
  const g = guess(file), name = slug(g.title), named = name && !/^(img|dsc|dscf|image|photo|scan|untitled|p)?-?\d*$/.test(name) ? works.filter((w) => bare(w.title) === name || w.id === slug(file.replace(/\.[^.]*$/, ""))) : [];
  if (seen) {
    const by = works.filter((w) => looks.has(w.id)).map((w) => ({ id: w.id, s: alike(seen, looks.get(w.id)!) })).sort((a, b) => b.s - a.s), like = by.filter((x) => x.s >= SAME);
    if (like.length === 1) return { id: like[0].id, sure: true };
    if (like.length) { const both = like.filter((x) => named.some((w) => w.id === x.id)); return { id: (both[0] ?? like[0]).id, sure: both.length === 1 }; } // the same painting is in the catalogue twice
    if (named.length) return { id: named[0].id, sure: false }; // named alike, but it doesn't look it: perhaps a photo with the wall around it
    return by[0]?.s > 0.8 ? { id: by[0].id, sure: false } : null;
  }
  return named.length ? { id: named[0].id, sure: named.length === 1 } : null;
}
