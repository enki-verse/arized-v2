/** Working on the sound of a recording, in the browser. Sound is kept as plain samples, `RATE` a second, until it is made into a file. */
export const MOST = 90, RATE = 24000;
const STEP = RATE / 50;
/** How loud each fiftieth of a second is, how loud the voice is, and what counts as quiet. */
function levels(x: Float32Array) {
  const loud: number[] = [];
  for (let i = 0; i + STEP <= x.length; i += STEP) { let t = 0; for (let k = i; k < i + STEP; k++) t += x[k] * x[k]; loud.push(Math.sqrt(t / STEP)); }
  const sorted = [...loud].sort((a, b) => a - b), voice = sorted[Math.floor(sorted.length * 0.9)] ?? 0;
  return { loud, voice, floor: Math.max(0.0015, voice * 0.12) };
}
/** Open any sound file, cut the quiet from both ends and bring the voice to an even level. */
export async function polish(data: ArrayBuffer, most = MOST): Promise<Float32Array> {
  const ac = new AudioContext(); let raw: AudioBuffer; try { raw = await ac.decodeAudioData(data); } finally { ac.close(); }
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(raw.duration * RATE)), RATE), s = off.createBufferSource(), low = off.createBiquadFilter();
  low.type = "highpass"; low.frequency.value = 70; s.buffer = raw; s.connect(low); low.connect(off.destination); s.start();
  const x = (await off.startRendering()).getChannelData(0), { loud, voice, floor } = levels(x);
  if (voice < 0.0015) throw new Error("silent");
  let a = loud.findIndex((v) => v > floor), b = loud.findLastIndex((v) => v > floor);
  a = Math.max(0, a - 10) * STEP; b = Math.min(x.length, (b + 18) * STEP, a + Math.floor(most * RATE));
  let peak = 0; for (let i = a; i < b; i++) peak = Math.max(peak, Math.abs(x[i]));
  const gain = Math.min(0.14 / voice, 2.2 / peak);
  return x.slice(a, b).map((v) => { const g = v * gain; return Math.abs(g) < 0.7 ? g : Math.sign(g) * (0.7 + 0.28 * Math.tanh((Math.abs(g) - 0.7) / 0.28)); });
}
/** A file every browser can play. */
export function wav(x: Float32Array): Blob {
  const n = x.length, d = new DataView(new ArrayBuffer(44 + n * 2)), text = (at: number, t: string) => [...t].forEach((c, i) => d.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); d.setUint32(4, 36 + n * 2, true); text(8, "WAVEfmt "); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, RATE, true); d.setUint32(28, RATE * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); text(36, "data"); d.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) d.setInt16(44 + i * 2, x[i] * Math.min(1, i / 480, (n - i) / 1200) * 32767, true);
  return new Blob([d], { type: "audio/wav" });
}
/** Back from a file made by `wav`, with nothing lost. */
export const unwav = (b: ArrayBuffer) => Float32Array.from(new Int16Array(b.slice(44, b.byteLength - (b.byteLength % 2))), (v) => v / 32767);
/** Put one piece after another, melting them together for a hundredth of a second so the join doesn't click. */
export function join(a: Float32Array, b: Float32Array) {
  const f = Math.min(RATE / 100, a.length, b.length), at = a.length - f, out = new Float32Array(at + b.length);
  out.set(a); out.set(b, at); for (let i = 0; i < f; i++) { const k = (i + 1) / (f + 1); out[at + i] = a[at + i] * (1 - k) + b[i] * k; }
  return out;
}
/** Take out everything between two moments, in seconds. */
export const cut = (x: Float32Array, from: number, to: number) => join(x.subarray(0, Math.round(from * RATE)), x.subarray(Math.round(to * RATE)));
/** Bring every pause longer than `long` seconds down to `left`. */
export function tighten(x: Float32Array, long = 0.7, left = 0.4) {
  const { loud, floor } = levels(x), runs: [number, number][] = [];
  for (let i = 0, from = -1; i <= loud.length; i++) { const quiet = i < loud.length && loud[i] <= floor; if (quiet && from < 0) from = i; if (!quiet && from >= 0) { if ((i - from) / 50 > long) runs.push([from / 50, i / 50]); from = -1; } }
  return { x: runs.reduceRight((y, [a, b]) => cut(y, a + left / 2, b - left / 2), x), count: runs.length };
}
