/** A plain zip file, made in the browser. The pictures are already packed as small as they go, so they are stored as they are. No page in here, so it can be tested alone. */
export type Entry = { name: string; body: Blob; at: number };
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
async function check(b: Blob) { let c = 0xffffffff; const r = b.stream().getReader(); for (let x = await r.read(); !x.done; x = await r.read()) for (const v of x.value) c = TABLE[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
export async function zip(entries: Entry[]): Promise<Blob> {
  const parts: BlobPart[] = [], list: Uint8Array<ArrayBuffer>[] = []; let at = 0;
  for (const e of entries) {
    const name = new TextEncoder().encode(e.name), t = new Date(e.at), crc = await check(e.body), both = (d: DataView, o: number) => { d.setUint16(o, 20, true); d.setUint16(o + 2, 0x800, true); d.setUint16(o + 6, (t.getHours() << 11) | (t.getMinutes() << 5) | (t.getSeconds() >> 1), true); d.setUint16(o + 8, (Math.max(0, t.getFullYear() - 1980) << 9) | ((t.getMonth() + 1) << 5) | t.getDate(), true); d.setUint32(o + 10, crc, true); d.setUint32(o + 14, e.body.size, true); d.setUint32(o + 18, e.body.size, true); d.setUint16(o + 22, name.length, true); };
    const head = new Uint8Array(30 + name.length), h = new DataView(head.buffer); h.setUint32(0, 0x04034b50, true); both(h, 4); head.set(name, 30);
    const line = new Uint8Array(46 + name.length), l = new DataView(line.buffer); l.setUint32(0, 0x02014b50, true); l.setUint16(4, 20, true); both(l, 6); l.setUint32(42, at, true); line.set(name, 46);
    parts.push(head, e.body); list.push(line); at += head.length + e.body.size;
  }
  const end = new DataView(new ArrayBuffer(22)), long = list.reduce((n, x) => n + x.length, 0); end.setUint32(0, 0x06054b50, true); end.setUint16(8, list.length, true); end.setUint16(10, list.length, true); end.setUint32(12, long, true); end.setUint32(16, at, true);
  return new Blob([...parts, ...list, end.buffer], { type: "application/zip" });
}
