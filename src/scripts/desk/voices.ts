/** Recording a few words beside a painting. The sound is trimmed, evened out and edited here, in the browser, before it is kept. */
import type { Voice } from "../../../netlify/shared/voice";
import { closer } from "./closer";
import { MOST, polish, unwav } from "./sound";
import { tape } from "./tape";
import { $, button, choose, desk, el, field, pic, say, send, twice, work } from "./ui";

type Tape = ReturnType<typeof tape>;
let at: string | null = null, take: Tape | null = null, rec: MediaRecorder | null = null, ticking = 0, spoken = 0; // spoken: seconds in this recording, pauses left out
const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const player = (src: string) => el("audio", { controls: true, src, preload: "none" });
let large: ({ id: string } & ReturnType<typeof closer>) | null = null;
const room = () => MOST - (take?.secs() ?? 0), drop = () => { take?.stop(); take = null; };
/** A new piece of sound: the start of a recording, or more on the end of the one being worked on. */
async function ready(data: Blob) {
  try { const x = await polish(await data.arrayBuffer(), room()); if (take) take.add(x); else take = tape(x); } catch (e) { say((e as Error).message === "silent" ? "Nothing could be heard in that. Is the microphone on?" : "That sound file could not be opened."); }
  recorder();
}
async function begin() {
  take?.stop(); let mic: MediaStream;
  try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); } catch { say("The microphone is not available. Allow it for this site in your browser, or choose a sound file instead."); return; }
  const parts: Blob[] = [], r = (rec = new MediaRecorder(mic)), most = room(); let last = performance.now(); spoken = 0;
  r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  r.onstop = () => { clearInterval(ticking); mic.getTracks().forEach((t) => t.stop()); rec = null; ready(new Blob(parts, { type: r.mimeType })); };
  r.start(1000); recorder();
  ticking = window.setInterval(() => { const now = performance.now(); if (r.state === "recording") spoken += (now - last) / 1000; last = now; clock(); if (spoken >= most && r.state !== "inactive") r.stop(); }, 200);
}
const clock = () => { const t = $("vTime"); if (t && rec) t.textContent = `${rec.state === "paused" ? "Paused at " : ""}${time(MOST - room() + spoken)} of ${time(MOST)}`; };
function recorder() {
  const box = $("vMake"), w = at ? work(at) : null;
  const pickOne = button(w ? "Choose another painting" : "Choose a painting", () => choose({ title: "Which painting are you talking about?", list: () => desk.now.works.filter((x) => !desk.papers.edits.hidden.includes(x.id)).map((x) => ({ id: x.id, note: desk.papers.voices[x.id] ? "Has a recording" : undefined })), done: (id) => { at = id; drop(); recorder(); } }), w ? "small" : "btn");
  if (!w) { box.replaceChildren(el("p", {}, "Say a few words about a painting. Thirty seconds is plenty."), el("p", { className: "does" }, pickOne)); return; }
  const file = el("input", { type: "file", accept: "audio/*,.m4a,.mp3,.wav,.aac", hidden: true }); file.addEventListener("change", () => { if (file.files![0]) ready(file.files![0]); });
  const store = async (b: HTMLButtonElement) => { b.disabled = true; const r: Voice | null = await send(`/api/desk/voice?work=${w.id}`, take!.file()); b.disabled = false; if (!r) return; desk.papers.voices[w.id] = r; drop(); at = null; voices(); say("Kept. Listen to it below, then put it beside the painting."); };
  // the painting stays as it is, zoomed or not, while the buttons under it change
  if (large?.id !== w.id || !box.contains(large.pane)) {
    large = { id: w.id, ...closer(w) };
    box.replaceChildren(el("header", {}, el("div", {}, el("h2", { textContent: w.title }), el("p", { textContent: `${w.year} · ${w.medium}` })), large.way), large.pane, el("div", { id: "vDo" }));
    box.scrollIntoView({ block: "start" });
  }
  large.leave(take && !rec ? 500 : 330);
  $("vDo").replaceChildren(
    ...(rec ? [el("p", { className: "does" }, button("Stop", () => rec?.stop(), "btn"), button(rec.state === "paused" ? "Continue" : "Pause", () => { if (rec?.state === "paused") rec.resume(); else if (rec?.state === "recording") rec.pause(); recorder(); }), el("span", { id: "vTime" }))]
      : take ? [take.box, el("p", { className: "does" }, button("Keep it", store, "btn"), button("Add more to the end", () => (room() < 1 ? say(`It is already ${MOST} seconds long. Cut something out to make room.`) : begin())), twice("Start again", "Press again to lose this one", async () => { drop(); recorder(); }))]
      : [desk.papers.voices[w.id] ? el("p", { className: "sub", textContent: "This painting has a recording. Keeping a new one replaces it." }) : "", el("p", { className: "does" }, button("Record", begin, "btn"), button("Use a sound file", () => file.click()), pickOne, file)]));
  if (rec) clock(); else take?.draw();
}
/** Open a recording that was kept, to cut it or add to it. The one visitors hear stays until the new one is kept. */
async function reopen(id: string) {
  if (rec || take) { say("Keep the recording you are working on first, or start it again."); $("vMake").scrollIntoView({ block: "start" }); return; }
  const r = await fetch(`/api/voice/${id}?v=${desk.papers.voices[id].at}`).catch(() => null);
  if (!r?.ok) { say("That recording could not be opened."); return; }
  take = tape(unwav(await r.arrayBuffer())); at = id; recorder(); $("vMake").scrollIntoView({ block: "start" });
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
        button("Edit", () => reopen(id)), twice("Delete", "Press again to delete for good", async () => { if (await send("/api/desk/voice", { work: id, remove: true })) { delete desk.papers.voices[id]; voices(); say("Deleted."); } })));
  }) : [el("p", { textContent: "No recordings yet." })]));
}
