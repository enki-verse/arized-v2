/** Recording a few words beside a painting. The sound is trimmed and evened out here, in the browser, before it is kept. */
import type { Voice } from "../../../netlify/shared/voice";
import { closer } from "./closer";
import { $, button, choose, desk, el, field, pic, say, send, twice, work } from "./ui";

const MOST = 90, RATE = 24000;
/** Cut the quiet from both ends, bring the voice to an even level, and make a file every browser can play. */
export async function polish(data: ArrayBuffer): Promise<Blob> {
  const ac = new AudioContext(); let raw: AudioBuffer; try { raw = await ac.decodeAudioData(data); } finally { ac.close(); }
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(raw.duration * RATE)), RATE), s = off.createBufferSource(), low = off.createBiquadFilter();
  low.type = "highpass"; low.frequency.value = 70; s.buffer = raw; s.connect(low); low.connect(off.destination); s.start();
  const x = (await off.startRendering()).getChannelData(0), step = RATE / 50, loud: number[] = [];
  for (let i = 0; i + step <= x.length; i += step) { let t = 0; for (let k = i; k < i + step; k++) t += x[k] * x[k]; loud.push(Math.sqrt(t / step)); }
  const sorted = [...loud].sort((a, b) => a - b), voice = sorted[Math.floor(sorted.length * 0.9)] ?? 0, floor = Math.max(0.0015, voice * 0.12);
  if (voice < 0.0015) throw new Error("silent");
  let a = loud.findIndex((v) => v > floor), b = loud.findLastIndex((v) => v > floor);
  a = Math.max(0, a - 10) * step; b = Math.min(x.length, (b + 18) * step); if (b - a > MOST * RATE) b = a + MOST * RATE;
  let peak = 0; for (let i = a; i < b; i++) peak = Math.max(peak, Math.abs(x[i]));
  const gain = Math.min(0.14 / voice, 2.2 / peak), n = b - a, d = new DataView(new ArrayBuffer(44 + n * 2)), text = (at: number, t: string) => [...t].forEach((c, i) => d.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); d.setUint32(4, 36 + n * 2, true); text(8, "WAVEfmt "); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, RATE, true); d.setUint32(28, RATE * 2, true); d.setUint16(32, 2, true); d.setUint16(34, 16, true); text(36, "data"); d.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) { const fade = Math.min(1, i / 480, (n - i) / 1200), v = x[a + i] * gain, soft = Math.abs(v) < 0.7 ? v : Math.sign(v) * (0.7 + 0.28 * Math.tanh((Math.abs(v) - 0.7) / 0.28)); d.setInt16(44 + i * 2, soft * fade * 32767, true); }
  return new Blob([d], { type: "audio/wav" });
}

let at: string | null = null, take: Blob | null = null, rec: MediaRecorder | null = null, ticking = 0;
const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const player = (src: string) => el("audio", { controls: true, src, preload: "none" });
let large: ({ id: string } & ReturnType<typeof closer>) | null = null;
let heard = ""; // the address of the take being listened to
async function ready(data: Blob) {
  try { take = await polish(await data.arrayBuffer()); } catch (e) { take = null; say((e as Error).message === "silent" ? "Nothing could be heard in that. Is the microphone on?" : "That sound file could not be opened."); }
  recorder();
}
async function begin() {
  let mic: MediaStream;
  try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); } catch { say("The microphone is not available. Allow it for this site in your browser, or choose a sound file instead."); return; }
  const parts: Blob[] = [], r = (rec = new MediaRecorder(mic)), from = performance.now(); take = null;
  r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  r.onstop = () => { clearInterval(ticking); mic.getTracks().forEach((t) => t.stop()); rec = null; ready(new Blob(parts, { type: r.mimeType })); };
  r.start(1000); recorder();
  ticking = window.setInterval(() => { const s = (performance.now() - from) / 1000, t = $("vTime"); if (t) t.textContent = `${time(s)} of ${time(MOST)}`; if (s >= MOST) r.stop(); }, 200);
}
function recorder() {
  const box = $("vMake"), w = at ? work(at) : null;
  const pickOne = button(w ? "Choose another painting" : "Choose a painting", () => choose({ title: "Which painting are you talking about?", list: () => desk.now.works.filter((x) => !desk.papers.edits.hidden.includes(x.id)).map((x) => ({ id: x.id, note: desk.papers.voices[x.id] ? "Has a recording" : undefined })), done: (id) => { at = id; take = null; recorder(); } }), w ? "small" : "btn");
  if (!w) { box.replaceChildren(el("p", {}, "Say a few words about a painting. Thirty seconds is plenty."), el("p", { className: "does" }, pickOne)); return; }
  URL.revokeObjectURL(heard); heard = take ? URL.createObjectURL(take) : "";
  const file = el("input", { type: "file", accept: "audio/*,.m4a,.mp3,.wav,.aac", hidden: true }); file.addEventListener("change", () => { if (file.files![0]) ready(file.files![0]); });
  const store = async (b: HTMLButtonElement) => { b.disabled = true; const r: Voice | null = await send(`/api/desk/voice?work=${w.id}`, take!); b.disabled = false; if (!r) return; desk.papers.voices[w.id] = r; at = take = null; voices(); say("Kept. Listen to it below, then put it beside the painting."); };
  // the painting stays as it is, zoomed or not, while the buttons under it change
  if (large?.id !== w.id || !box.contains(large.pane)) {
    large = { id: w.id, ...closer(w) };
    box.replaceChildren(el("header", {}, el("div", {}, el("h2", { textContent: w.title }), el("p", { textContent: `${w.year} · ${w.medium}` })), large.way), large.pane, el("div", { id: "vDo" }));
    box.scrollIntoView({ block: "start" });
  }
  $("vDo").replaceChildren(
    ...(rec ? [el("p", { className: "does" }, button("Stop", () => rec?.stop(), "btn"), el("span", { id: "vTime", textContent: `0:00 of ${time(MOST)}` }))]
      : take ? [player(heard), el("p", { className: "does" }, button("Keep it", store, "btn"), button("Record again", begin), button("Throw it away", () => { take = null; recorder(); }, "plain"))]
      : [desk.papers.voices[w.id] ? el("p", { className: "sub", textContent: "This painting has a recording. Keeping a new one replaces it." }) : "", el("p", { className: "does" }, button("Record", begin, "btn"), button("Use a sound file", () => file.click()), pickOne, file)]));
}
export function voices() {
  if (!rec) recorder();
  const list = Object.entries(desk.papers.voices).filter(([id]) => work(id)).sort((a, b) => b[1].at - a[1].at);
  $("vOut").replaceChildren(...(list.length ? list.map(([id, v]) => {
    const w = work(id)!, words = field("Written out, for people who can't listen", el("textarea", { rows: 3, value: v.words, maxLength: 4000 }));
    const save = async (b: object) => { const r = await send("/api/desk/voice", { work: id, ...b }); if (r) desk.papers.voices[id] = r; return r; };
    words.input.addEventListener("change", async () => { if (await save({ words: words.input.value })) say("Saved."); });
    return el("article", { className: "paper" }, el("header", {}, el("img", { src: pic(w.images.thumbnail, 240), alt: "", loading: "lazy" }), el("div", {}, el("h2", { textContent: w.title }), el("p", { textContent: `${time(v.secs)} · ${v.on ? "Visitors can hear it" : "Only you can hear it"}` }))),
      player(`/api/voice/${id}?v=${v.at}`), words.label, el("p", { className: "does" }, button(v.on ? "Take it away from the painting" : "Put it beside the painting", async () => { if (await save({ on: !v.on })) { voices(); say(v.on ? "Visitors no longer hear it." : "It's beside the painting, on its page and in Ouranos."); } }),
        twice("Delete", "Press again to delete for good", async () => { if (await send("/api/desk/voice", { work: id, remove: true })) { delete desk.papers.voices[id]; voices(); say("Deleted."); } })));
  }) : [el("p", { textContent: "No recordings yet." })]));
}
