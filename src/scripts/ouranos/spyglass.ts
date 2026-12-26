/* Looking through the telescope: a round field of view, a few degrees wide, that has to be brought onto the castle by hand. */
import * as THREE from "three";
import { CASTLE } from "./shelters";

const DEG = Math.PI / 180, FIELD = 5.2, $ = (id: string) => document.getElementById(id)!;
export function makeSpyglass(o: { camera: THREE.PerspectiveCamera; lens: THREE.Vector3; castle: { fetch(): void; update(t: number, found: number): void }; aim: (yaw: number, pitch: number) => void; calm: () => boolean; onOpen: () => void; onClose: () => void; found: () => void }) {
  const over = $("scope"), said = $("scopeSaid"), hint = said.textContent!, usual = { yaw: CASTLE.yaw - 0.12, pitch: CASTLE.pitch - 0.03 }, low = 0.0215; // the middle of the painting lies below the castle
  let on = false, yaw = usual.yaw, pitch = usual.pitch, steady = 0, found = false, shown = 0, fov = 0;
  const shut = () => { if (!on) return; on = false; over.classList.remove("show"); o.camera.fov = fov; o.camera.updateProjectionMatrix(); o.onClose(); };
  $("scopeClose").addEventListener("click", shut);
  o.aim(usual.yaw, usual.pitch);
  return {
    get on() { return on; }, shut,
    open() { if (on) return; on = true; fov = o.camera.fov; yaw = usual.yaw; pitch = usual.pitch; found = false; steady = 0; said.textContent = hint; over.classList.add("show"); o.castle.fetch(); o.onOpen(); },
    look(dx: number, dy: number) {
      const k = (FIELD * DEG) / (Math.min(innerWidth, innerHeight) * 0.86); yaw = Math.min(CASTLE.yaw + 0.3, Math.max(CASTLE.yaw - 0.3, yaw + dx * k)); pitch = Math.min(0.2, Math.max(-0.06, pitch + dy * k));
    },
    /** Once in each frame, after everything else has placed the camera. */
    update(t: number, dt: number) {
      const off = Math.hypot((yaw - CASTLE.yaw) * Math.cos(pitch), pitch - CASTLE.pitch);
      if (on) {
        steady = off < 0.9 * DEG ? steady + dt : 0;
        if (!found && steady > 0.7) { found = true; said.textContent = "Floating Castle, 2020"; o.found(); }
        if (found && off > 2.6 * DEG) { found = false; said.textContent = hint; }
        if (found) { const k = Math.min(1, dt * 1.4); yaw += (CASTLE.yaw - yaw) * k; pitch += (CASTLE.pitch - low - pitch) * k; }
        const c = o.camera, d = Math.min(innerWidth, innerHeight) * 0.86, hand = o.calm() ? 0 : 0.0009; // it is never held quite still
        c.position.copy(o.lens); c.rotation.set(pitch + hand * Math.sin(t * 1.3), yaw + hand * Math.sin(t * 0.9 + 1), 0, "YXZ"); c.fov = (2 * Math.atan(Math.tan((FIELD / 2) * DEG) * (innerHeight / d))) / DEG; c.updateProjectionMatrix(); o.aim(yaw, pitch);
      }
      shown += ((on && found ? 1 : 0) - shown) * Math.min(1, dt * (found ? 1.1 : 6)); o.castle.update(t, on ? shown : 0);
    },
  };
}
