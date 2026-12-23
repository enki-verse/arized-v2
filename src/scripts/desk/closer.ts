/** A painting shown as large as the screen allows. A click or tap goes closer to that spot, dragging moves around, another click steps back. */
import type { Artwork } from "../../../netlify/shared/site";
import { button, el, pic } from "./ui";

const CLOSE = 3;
export function closer(w: Artwork) {
  const path = w.images.large ?? w.images.medium, img = el("img", { src: pic(path, 2000), alt: w.title, draggable: false }), pane = el("div", { className: "pane" }, img);
  const way = button("Zoom in", () => zoom(!near, 0.5, 0.5));
  let near = false, sharp = false, under = 330;
  /** The size of the whole painting in the pane, and room for it above the buttons. */
  const fit = () => {
    const W = pane.clientWidth, most = Math.max(220, innerHeight - under), k = Math.min(W / (img.naturalWidth || 4), most / (img.naturalHeight || 3));
    return { w: (img.naturalWidth || 4) * k, h: (img.naturalHeight || 3) * k, most };
  };
  const lay = () => { if (!pane.clientWidth) return; const f = fit(); pane.style.height = `${Math.min(f.most, Math.max(f.h, f.most * 0.45))}px`; img.style.width = `${f.w * (near ? CLOSE : 1)}px`; };
  /** x and y: the spot on the painting, from 0 to 1, to bring to the middle. */
  function zoom(on: boolean, x: number, y: number) {
    near = on; pane.classList.toggle("near", near); way.textContent = near ? "See all of it" : "Zoom in"; lay();
    if (near) { pane.scrollLeft = x * img.offsetWidth - pane.clientWidth / 2; pane.scrollTop = y * img.offsetHeight - pane.clientHeight / 2; }
    if (near && !sharp) { sharp = true; const full = new Image(); full.onload = () => { img.src = full.src; }; full.src = pic(path, 4000); }
  }
  let from: { x: number; y: number; l: number; t: number } | null = null, moved = false;
  pane.addEventListener("pointerdown", (e) => { moved = false; if (e.pointerType !== "mouse" || e.button || !near) return; from = { x: e.clientX, y: e.clientY, l: pane.scrollLeft, t: pane.scrollTop }; pane.setPointerCapture(e.pointerId); });
  pane.addEventListener("pointermove", (e) => { if (!from) return; const x = e.clientX - from.x, y = e.clientY - from.y; if (Math.hypot(x, y) > 4) moved = true; pane.scrollLeft = from.l - x; pane.scrollTop = from.t - y; });
  for (const end of ["pointerup", "pointercancel"]) pane.addEventListener(end, () => { from = null; });
  pane.addEventListener("click", (e) => { if (moved) return; const r = img.getBoundingClientRect(), at = (v: number) => Math.min(1, Math.max(0, v)); zoom(!near, at((e.clientX - r.left) / r.width), at((e.clientY - r.top) / r.height)); });
  img.addEventListener("load", lay); new ResizeObserver(lay).observe(pane); addEventListener("resize", lay);
  /** Leave this much of the screen for what stands around the painting. */
  const leave = (px: number) => { if (px !== under) { const x = (pane.scrollLeft + pane.clientWidth / 2) / img.offsetWidth, y = (pane.scrollTop + pane.clientHeight / 2) / img.offsetHeight; under = px; zoom(near, x, y); } };
  return { pane, way, leave };
}
