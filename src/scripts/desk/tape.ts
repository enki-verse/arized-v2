/** The recording being worked on, drawn as a wave: tap to move, drag to mark a piece, play it, cut it out, undo. */
import { cut, join, RATE, tighten, wav } from "./sound";
import { button, el, say } from "./ui";

const FINE = 400, LEAST = 0.3; // points of the drawing kept for each second; the shortest recording, in seconds
const time = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
export function tape(first: Float32Array) {
  let x = first, tops = new Float32Array(0), head = 0, piece: [number, number] | null = null, from = 0, wide = 0, url = "", raf = 0, until = Infinity;
  const before: Float32Array[] = [], sound = new Audio(), secs = () => x.length / RATE;
  const paper = el("canvas", { tabIndex: 0 }), along = el("input", { type: "range", min: 0, max: 1000, value: 0, hidden: true }), note = el("p", { className: "sub" });
  paper.setAttribute("role", "img"); along.setAttribute("aria-label", "Move along the recording");

  function measure() {
    const n = RATE / FINE; tops = new Float32Array(Math.ceil(x.length / n));
    for (let i = 0; i < x.length; i++) { const k = Math.floor(i / n), v = Math.abs(x[i]); if (v > tops[k]) tops[k] = v; }
    URL.revokeObjectURL(url); url = ""; stop(); see(from, wide || secs());
  }
  /** Which part of the recording fills the drawing. */
  function see(start: number, length: number) { wide = Math.min(secs(), Math.max(1.5, length)); from = Math.min(secs() - wide, Math.max(0, start)); along.hidden = wide > secs() - 0.01; along.value = String(along.hidden ? 0 : (from / (secs() - wide)) * 1000); draw(); }
  function closer(k: number) { const mid = piece ? (piece[0] + piece[1]) / 2 : sound.paused && head === 0 ? from + wide / 2 : head; see(mid - (wide * k) / 2, wide * k); }
  function draw() {
    const W = paper.clientWidth, H = paper.clientHeight; if (!W) return;
    const d = Math.min(3, devicePixelRatio || 1); if (paper.width !== Math.round(W * d)) { paper.width = Math.round(W * d); paper.height = Math.round(H * d); }
    const g = paper.getContext("2d")!, px = (s: number) => ((s - from) / wide) * W; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    if (piece) { g.fillStyle = "#f3d58a"; g.fillRect(px(piece[0]), 0, px(piece[1]) - px(piece[0]), H); }
    g.fillStyle = "#5b3a22";
    for (let i = 0; i < W; i += 2) { const a = Math.floor((from + (i / W) * wide) * FINE), b = Math.max(a + 1, Math.floor((from + ((i + 2) / W) * wide) * FINE)); let v = 0; for (let k = a; k < b && k < tops.length; k++) v = Math.max(v, tops[k]); const h = Math.max(1, Math.sqrt(v) * (H - 14)); g.fillRect(i, (H - h) / 2, 1.4, h); }
    if (piece) { g.fillStyle = "#a86a12"; for (const s of piece) { g.fillRect(px(s) - 1, 0, 2, H); g.beginPath(); g.arc(px(s), H - 7, 6, 0, 7); g.fill(); } }
    g.fillStyle = "#b3261e"; g.fillRect(px(head) - 1, 0, 2, H);
    play.textContent = !sound.paused ? "Stop" : piece ? "Play this piece" : "Play"; out.disabled = !piece; back.disabled = !before.length; nearer.disabled = wide <= 1.5; further.disabled = along.hidden;
    note.textContent = piece ? `${(piece[1] - piece[0]).toFixed(1)} seconds marked. Drag either edge to adjust it.` : `${time(head)} of ${time(secs())}. Drag across the wave to mark an umm or a pause.`;
    paper.setAttribute("aria-label", `The recording as a wave, ${secs().toFixed(1)} seconds long`);
  }

  function stop() { cancelAnimationFrame(raf); sound.pause(); }
  function follow() {
    if (sound.paused) { draw(); return; }
    head = Math.min(secs(), sound.currentTime);
    if (head >= until) { head = until; stop(); draw(); return; }
    if (head > from + wide || head < from) see(head - wide * 0.05, wide); else draw();
    raf = requestAnimationFrame(follow);
  }
  async function start() {
    if (!sound.paused) { stop(); draw(); return; }
    if (!url) { url = URL.createObjectURL(wav(x)); sound.src = url; }
    if (piece) { head = piece[0]; until = piece[1]; } else { until = Infinity; if (head > secs() - 0.05) head = 0; }
    sound.currentTime = head; try { await sound.play(); } catch { say("The sound could not be played."); return; }
    if (Math.abs(sound.currentTime - head) > 0.2) sound.currentTime = head; // iPhones forget a place chosen before the sound was loaded
    follow();
  }
  sound.addEventListener("ended", () => { cancelAnimationFrame(raf); if (until === Infinity) head = 0; draw(); });

  function change(next: Float32Array) { before.push(x); x = next; piece = null; measure(); }
  function remove() {
    if (!piece) return; const [a, b] = piece;
    if (secs() - (b - a) < LEAST) { say("That would leave nothing. Start again instead."); return; }
    head = Math.max(0, a - 1); change(cut(x, a, b)); // a little before the join, so Play lets Ari hear it
  }
  const play = button("Play", start), out = button("Cut it out", remove), back = button("Undo", () => { x = before.pop()!; piece = null; head = Math.min(head, secs()); measure(); });
  const nearer = button("Closer", () => closer(0.5)), further = button("Wider", () => closer(2));
  const pauses = button("Shorten long pauses", () => { const r = tighten(x); if (!r.count) { say("There are no long pauses."); return; } head = 0; change(r.x); say(r.count === 1 ? "One pause is shorter." : `${r.count} pauses are shorter.`); });
  along.addEventListener("input", () => { from = (Number(along.value) / 1000) * (secs() - wide); draw(); });

  let fixed: number | null = null, began = 0, dragging = false;
  const when = (e: PointerEvent) => { const r = paper.getBoundingClientRect(); return Math.min(secs(), Math.max(0, from + ((e.clientX - r.left) / r.width) * wide)); };
  paper.addEventListener("pointerdown", (e) => {
    if (e.button) return; const s = when(e), reach = ((e.pointerType === "mouse" ? 8 : 20) / paper.clientWidth) * wide; stop(); began = e.clientX; dragging = false; fixed = s;
    if (piece) { const [a, b] = piece, da = Math.abs(s - a), db = Math.abs(s - b); if (Math.min(da, db) < reach) { fixed = da < db ? b : a; dragging = true; } }
    paper.setPointerCapture(e.pointerId); draw();
  });
  paper.addEventListener("pointermove", (e) => { if (fixed === null) return; if (Math.abs(e.clientX - began) > 4) dragging = true; if (dragging) { const s = when(e); piece = s < fixed ? [s, fixed] : [fixed, s]; draw(); } });
  paper.addEventListener("pointerup", (e) => { if (fixed === null) return; if (!dragging) { piece = null; head = when(e); } else if (piece) { if (piece[1] - piece[0] < 0.02) piece = null; else head = piece[0]; } fixed = null; draw(); });
  paper.addEventListener("pointercancel", () => { fixed = null; draw(); });
  paper.addEventListener("keydown", (e) => {
    const step = e.key === "ArrowLeft" ? -0.1 : e.key === "ArrowRight" ? 0.1 : 0;
    if (step) { const s = Math.min(secs(), Math.max(0, (e.shiftKey && piece ? piece[1] : head) + step)); if (e.shiftKey) piece = s > (piece?.[0] ?? head) ? [piece?.[0] ?? head, s] : null; else { piece = null; head = s; } draw(); }
    else if (e.key === "Delete" || e.key === "Backspace") remove(); else if (e.key === " ") start(); else return;
    e.preventDefault();
  });
  new ResizeObserver(draw).observe(paper);
  const box = el("div", { className: "tape" }, paper, along, note, el("p", { className: "does" }, play, out, back, pauses, nearer, further));
  measure();
  return { box, secs, draw, stop, file: () => wav(x), add: (more: Float32Array) => { const end = secs(); wide = 0; head = Math.max(0, end - 1); change(join(x, more)); } };
}
