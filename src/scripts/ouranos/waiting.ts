/*
 * While the island is being made ready: Ari's paintings, one after another, each drifting slowly closer, with one of
 * Ari's lines. The order is this visit's own (id="opening" in gallery.astro), and no line comes twice before all have been. Never more than two pictures are held, so it costs a phone next to nothing, and all of it goes at the door.
 */
type Slide = { small: string; large: string; title: string; toward: string; line: string; from?: [string, string] };
const MELT = 1800, /** Long enough to read without hurry: from five and a half seconds for a few words to eight for the longest. */ hold = (s: Slide) => Math.min(8000, 4800 + s.line.length * 34);
const intro = document.getElementById("intro")!, stage = document.getElementById("drift")!, words = document.getElementById("driftWords")!;
const all = JSON.parse(document.getElementById("slides")!.textContent!) as Slide[], order = (window as unknown as { ouranosLines: number[] }).ouranosLines, slides = order.map((i) => all[i]), phone = matchMedia("(pointer: coarse)").matches;
let at = 0, turn = 0, due = 0, busy = false;
/** Remember, on this device only, which lines have been met, so that the next visit begins with others. */
function meet(i: number) {
  try {
    const met = (JSON.parse(localStorage.getItem("ouranos-lines") ?? "[]") as number[]).filter((x) => x !== order[i]); met.push(order[i]);
    localStorage.setItem("ouranos-lines", JSON.stringify(met.length < all.length ? met : [order[i]]));
  } catch { /* a private window: every visit is the first */ }
}
const over = () => intro.classList.contains("hidden");

async function show(to: number) {
  if (busy || over()) return;
  busy = true; clearTimeout(due);
  const i = (to + slides.length) % slides.length, s = slides[i], mine = ++turn, img = new Image();
  img.src = phone ? s.small : s.large; img.alt = ""; img.style.transformOrigin = img.style.objectPosition = s.toward;
  const there = await img.decode().then(() => true, () => false); // a picture that will not come is passed over
  if (over() || mine !== turn) return;
  if (there) {
    const old = [...stage.querySelectorAll("img")]; at = i; meet(i);
    stage.append(img); void img.offsetWidth; img.classList.add("on");
    // every line has a piece of the page to itself and takes it away with it: an iPhone left the old words standing when they were only exchanged
    const said = [...words.children], next = document.createElement("div"), q = document.createElement("q"), by = document.createElement("small");
    q.textContent = s.line; by.textContent = s.title; next.append(q);
    if (s.from) { const c = document.createElement("cite"), work = document.createElement("i"); work.textContent = s.from[1]; c.append(`${s.from[0]}, `, work); next.append(c); }
    next.append(by); for (const o of said) o.classList.remove("on");
    setTimeout(() => { said.forEach((o) => o.remove()); words.append(next); void next.offsetWidth; next.classList.add("on"); }, 650);
    setTimeout(() => { for (const o of old) { o.closest("picture")?.remove(); o.remove(); } }, MELT + 100);
  }
  busy = false; due = window.setTimeout(() => void show((there ? at : i) + 1), there ? hold(s) : 1500);
}
setTimeout(() => { if (!over() && at === 0 && !words.style.display) meet(0); }, 1500); // not counted when it was hardly seen, or on a crossing to the other island, when no words are shown
due = window.setTimeout(() => void show(1), hold(slides[0]) - 1000);

/* a swipe, or an arrow key, turns to another */
let from: number | null = null;
intro.addEventListener("pointerdown", (e) => { from = e.clientX; });
addEventListener("pointerup", (e) => { const d = from === null ? 0 : e.clientX - from; from = null; if (Math.abs(d) > 40) void show(at + (d < 0 ? 1 : -1)); });
addEventListener("keydown", (e) => { if (!over() && /^Arrow(Left|Right)$/.test(e.key)) void show(at + (e.key === "ArrowRight" ? 1 : -1)); });
document.getElementById("enter")!.addEventListener("click", () => { clearTimeout(due); turn++; setTimeout(() => stage.replaceChildren(), 700); });
