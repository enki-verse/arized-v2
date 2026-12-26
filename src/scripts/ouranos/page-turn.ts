/*
 * A page of the book being turned. The sheet is a row of narrow strips, each hinged on the one before it, so that it bends as
 * paper does: the hand lifts the outer edge first, and the middle of the sheet trails behind it.
 */
const STRIPS = 9, SECONDS = 1.05;

/** A still copy of what can be seen of a scrolling text: only the parts in view, so that a long chapter costs no more than a short one. */
function still(text: HTMLElement) {
  const page = document.createElement("div"), box = text.getBoundingClientRect(), css = getComputedStyle(text), from = text.firstElementChild;
  page.className = "book-text still"; page.style.cssText = `width:${text.clientWidth}px;height:${box.height}px;padding:0;overflow:hidden;position:absolute;left:0;top:0;flex:none`;
  for (const e of from?.children ?? []) {
    const r = e.getBoundingClientRect(); if (r.bottom < box.top || r.top > box.bottom) continue;
    const c = e.cloneNode(true) as HTMLElement; c.removeAttribute("id"); c.style.cssText = `position:absolute;margin:0;left:${css.paddingLeft};right:${css.paddingRight};top:${r.top - box.top}px`;
    page.append(c);
  }
  return page;
}

/** Turn to what `fill` puts into `text`. Gives back a way to finish at once. */
export function turnPage(text: HTMLElement, onward: boolean, fill: () => void) {
  const old = still(text); fill(); const fresh = onward ? null : still(text);
  const W = text.clientWidth, H = text.clientHeight, w = W / STRIPS, stage = document.createElement("div");
  stage.className = "page-stage"; stage.setAttribute("aria-hidden", "true"); stage.style.cssText = `left:${text.offsetLeft}px;top:${text.offsetTop}px;width:${W}px;height:${H}px`;
  // turning back, the old page lies underneath until the new one has come down over it
  const under = document.createElement("div"); under.className = "page-under"; if (!onward) under.append(old); stage.append(under);
  const cast = document.createElement("div"); cast.className = "page-cast"; stage.append(cast);
  const strips: { s: HTMLElement; front: HTMLElement; back: HTMLElement }[] = []; let into: HTMLElement = stage;
  for (let i = 0; i < STRIPS; i++) {
    const s = document.createElement("div"), front = document.createElement("div"), back = document.createElement("div"), view = (onward ? old : fresh!).cloneNode(true) as HTMLElement, a = document.createElement("i"), b = document.createElement("i");
    s.className = "page-strip"; s.style.width = `${w}px`; s.style.left = i ? `${w}px` : "0"; front.className = "page-front"; back.className = "page-back"; front.style.width = back.style.width = `${w + 0.6}px`;
    view.style.left = `${-i * w}px`; front.append(view, a); back.append(b); s.append(front, back); into.append(s); into = s; strips.push({ s, front: a, back: b });
  }
  text.parentElement!.append(stage);
  let raf = 0, t0 = 0, over = false;
  const end = () => { if (over) return; over = true; cancelAnimationFrame(raf); clearTimeout(late); stage.remove(); };
  const draw = (k: number) => { // 0 lying flat on the right, 1 turned over to the left
    const e = k * k * (3 - 2 * k), bend = Math.sin(Math.PI * k), base = -180 * Math.pow(e, 1.25); let angle = 0;
    strips.forEach(({ s, front, back }, i) => {
      // the sheet curls up from its outer edge, then opens out flat again on the other side
      const u = i / (STRIPS - 1), own = i ? -bend * (k < 0.5 ? 9 * (0.35 + u) : 9 * (1.1 - u)) * (1 - k) * 1.5 + bend * k * 7 * (1 - u) : base;
      angle += own; s.style.transform = `rotateY(${own.toFixed(3)}deg)`;
      const lie = Math.cos((angle * Math.PI) / 180);
      front.style.opacity = (0.42 * (1 - Math.max(0, lie)) ).toFixed(3); back.style.opacity = (0.36 * (1 - Math.max(0, -lie))).toFixed(3);
    });
    cast.style.opacity = (bend * 0.55).toFixed(3); cast.style.transform = `scaleX(${Math.max(0.02, Math.cos((Math.min(180, -base) * Math.PI) / 360) ** 0.7).toFixed(3)})`;
    strips[0].s.style.opacity = k > 0.86 ? ((1 - k) / 0.14).toFixed(3) : ""; // by then it lies beside the book, where nothing holds it
  };
  const frame = (now: number) => { t0 ||= now; const p = Math.min(1, (now - t0) / 1000 / SECONDS); draw(onward ? p : 1 - p); if (p < 1) raf = requestAnimationFrame(frame); else end(); };
  const late = setTimeout(end, SECONDS * 1000 + 1500); // should the browser stop drawing, the page is there all the same
  draw(onward ? 0 : 1); raf = requestAnimationFrame(frame);
  return end;
}
