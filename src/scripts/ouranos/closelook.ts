/*
 * Looking closely at a painting without leaving the island. The camera glides from where the visitor
 * stands to face the painting squarely, a sharper picture replaces the one on the wall, and the visitor
 * can zoom and move across it. Stepping back glides to exactly where they were.
 */
import * as THREE from "three";

export type CloseLook = ReturnType<typeof makeCloseLook>;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const MOVE_KEYS = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"];

export function makeCloseLook(o: {
  canvas: HTMLCanvasElement; camera: THREE.PerspectiveCamera; renderer: THREE.WebGLRenderer; loader: THREE.TextureLoader; touch: boolean;
  /** Address of the sharp picture for a painting. */
  sharp: (face: THREE.Mesh) => string;
  /** Pixels to keep clear above and below the painting. */
  margins: () => [number, number];
  onOpen: (face: THREE.Mesh) => void; onClose: () => void;
}) {
  const { canvas, camera, renderer, touch } = o;
  let face: THREE.Mesh | null = null, on = false, k = 0, secs = 1;
  let zoom = 1, px = 0, py = 0;                  // where the view is...
  let tz = 1, tx = 0, ty = 0;                    // ...and where it is heading; tx, ty are metres across the painting
  let keep = [0, 0];
  let plain: THREE.Texture | null = null, fine: THREE.Texture | null = null, arrived = false;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const usual = renderer.getPixelRatio(), crisp = Math.min(devicePixelRatio, 2.5);
  const c = new THREE.Vector3(), q = new THREE.Quaternion(), v = new THREE.Vector3(), spot = new THREE.Vector3();

  const size = () => (face!.geometry as THREE.PlaneGeometry).parameters;
  /** How far off to stand so the painting fills the free part of the screen, and what is in view from there. */
  const frame = () => {
    const { width: w, height: h } = size(), H = innerHeight, free = Math.max(0.3, (H - keep[0] - keep[1]) / H);
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const need = Math.max(h / free, (w * 1.08) / camera.aspect) / 2 / tan;
    const d = Math.max(0.8, need), base = d / need, tall = (2 * d * tan) / base; // a small work is magnified rather than touched
    return { d, base, tall, wide: tall * camera.aspect, lift: ((keep[1] - keep[0]) / 2 / H) * tall };
  };
  const most = () => { const img = (face!.material as THREE.MeshStandardMaterial).map?.image as { width?: number } | undefined; return clamp(((img?.width ?? 1024) * 1.6) / ((size().width / frame().wide) * innerWidth * Math.min(devicePixelRatio, 2)), 3, 8); };
  const settle = () => {
    const { width: w, height: h } = size();
    tz = clamp(tz, 1, most());
    const free = 1 - 1 / tz;
    tx = clamp(tx, (-w / 2) * free, (w / 2) * free); ty = clamp(ty, (-h / 2) * free, (h / 2) * free);
  };
  const settled = () => { settle(); document.body.classList.toggle("zoomed", on && tz > 1.02); }; // the caption steps aside while zoomed in
  /** Zoom by a factor, keeping the point of the painting under (x, y) where it is on the screen. */
  const zoomAt = (f: number, x: number, y: number) => {
    const { wide, tall, lift } = frame(), nx = x / innerWidth - 0.5, ny = 0.5 - y / innerHeight, was = tz;
    tz = clamp(tz * f, 1, most());
    const s = 1 / was - 1 / tz;
    tx += nx * wide * s; ty += (ny * tall - lift) * s;
    settled();
  };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const onPainting = (x: number, y: number) => {
    ray.setFromCamera(ndc.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
    return ray.intersectObject(face!, false).length > 0;
  };
  const cursor = (x: number, y: number) => { canvas.style.cursor = !on ? "" : downs.size && tz > 1 ? "grabbing" : !onPainting(x, y) ? "pointer" : tz > 1.02 ? "grab" : "zoom-in"; };

  function open(f: THREE.Mesh, record = true) {
    if (on || k > 0) return;
    face = f; on = true; arrived = false;
    zoom = tz = 1; px = py = tx = ty = 0;
    f.getWorldPosition(c); f.getWorldQuaternion(q);
    o.onOpen(f);
    keep = o.margins();
    secs = calm ? 0.01 : clamp(0.6 + c.distanceTo(camera.position) * 0.07, 0.75, 1.3);
    if (record) history.pushState({ work: f.userData.work.id }, "");
    const mat = f.material as THREE.MeshStandardMaterial;
    o.loader.loadAsync(o.sharp(f)).then((t) => {
      if (!on || face !== f || !mat.map) { t.dispose(); return; }
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = mat.map.anisotropy;
      fine = t; // put up once the glide is over, so nothing stutters on the way
    }).catch(() => {});
  }
  function close(record = true) {
    if (!on) return;
    on = false; tz = 1; tx = ty = 0; downs.clear(); canvas.style.cursor = "";
    document.body.classList.remove("zoomed");
    if (!calm) secs = Math.min(secs, 0.8);
    if (record && history.state?.work) history.back();
    o.onClose();
  }
  /** Move the camera, which has just been put where the visitor stands. True while they are away from that spot. */
  function update(dt: number) {
    if (!face) return;
    k = clamp(k + ((on ? 1 : -1) * dt) / secs, 0, 1);
    const mat = face.material as THREE.MeshStandardMaterial;
    if (on && k === 1) {
      if (!arrived) { arrived = true; if (touch && crisp > usual) renderer.setPixelRatio(crisp); }
      if (fine && !plain) { renderer.initTexture(fine); plain = mat.map; mat.map = fine; }
    }
    if (!on && arrived) { arrived = false; if (touch && crisp > usual) renderer.setPixelRatio(usual); }
    const near = calm ? 1 : 1 - Math.exp(-dt * 11);
    zoom *= Math.pow(tz / zoom, near); px += (tx - px) * near; py += (ty - py) * near;
    const e = ease(k), { d, base, lift } = frame();
    spot.set(px, py - lift / zoom, d).applyQuaternion(q).add(c);
    camera.position.lerp(spot, e); camera.quaternion.slerp(q, e);
    camera.zoom = 1 + (base * zoom - 1) * e;
    camera.updateProjectionMatrix();
    if (!on && k === 0) {
      if (plain) { mat.map = plain; plain = null; }
      fine?.dispose(); fine = null; face = null;
    }
  }

  /* hands on the painting */
  const downs = new Map<number, { x: number; y: number; moved: number }>();
  let pinched = false;
  canvas.addEventListener("pointerdown", (e) => {
    if (!on || k < 0.6) return;
    if (!downs.size) pinched = false;
    downs.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: 0 });
    if (downs.size > 1) pinched = true;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!on) return;
    const p = downs.get(e.pointerId);
    if (p) {
      const dx = e.clientX - p.x, dy = e.clientY - p.y, { wide, tall } = frame();
      const other = [...downs].find(([id]) => id !== e.pointerId)?.[1];
      if (other) {
        const was = Math.hypot(p.x - other.x, p.y - other.y), now = Math.hypot(e.clientX - other.x, e.clientY - other.y);
        zoomAt(now / Math.max(was, 1), (e.clientX + other.x) / 2, (e.clientY + other.y) / 2);
      }
      const share = other ? 0.5 : 1; // each of two fingers carries half the drag
      tx -= (dx / innerWidth) * (wide / tz) * share; ty += (dy / innerHeight) * (tall / tz) * share;
      settle();
      p.moved += Math.abs(dx) + Math.abs(dy); p.x = e.clientX; p.y = e.clientY;
    }
    if (e.pointerType === "mouse") cursor(e.clientX, e.clientY);
  });
  const up = (e: PointerEvent) => {
    const p = downs.get(e.pointerId);
    downs.delete(e.pointerId);
    if (!on || !p || e.type === "pointercancel" || pinched || p.moved > 8) return;
    if (!onPainting(e.clientX, e.clientY)) close();
    else if (tz > 1.02) { tz = 1; settled(); } else zoomAt(2.5, e.clientX, e.clientY);
  };
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("wheel", (e) => {
    if (!on) return;
    e.preventDefault();
    zoomAt(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : e.ctrlKey ? 0.01 : 0.0018)), e.clientX, e.clientY);
  }, { passive: false });
  addEventListener("keydown", (e) => {
    if (!on || e.repeat) return;
    if (e.code === "Escape" || MOVE_KEYS.includes(e.code)) close();
    else if (e.key === "+" || e.key === "=") zoomAt(1.5, innerWidth / 2, innerHeight / 2);
    else if (e.key === "-") zoomAt(1 / 1.5, innerWidth / 2, innerHeight / 2);
  });
  addEventListener("popstate", () => close(false));
  addEventListener("resize", () => { if (on) { keep = o.margins(); settle(); } });

  return { open, close, update, get on() { return on; }, get away() { return on || k > 0; }, get state() { return { on, k, zoom, tz, tx, ty, sharp: !!plain }; } };
}
