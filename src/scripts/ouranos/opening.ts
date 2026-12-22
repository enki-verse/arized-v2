/*
 * A live opening: other visitors appear as soft lights, and the host can walk a group round.
 * Guests who stay with the host walk where the host walks and see the painting the host is looking at, with a spot of light where the host points.
 * The room itself is live/worker.js. Nobody is named, and there is no chat.
 */
import * as THREE from "three";
type P2 = [number, number];
type Someone = { host: boolean; x: number; z: number; tx: number; tz: number; yaw: number; g: THREE.Group; seen: number };

export function makeOpening(o: {
  url: string; code: string; scene: THREE.Scene; eye: (x: number, z: number) => number;
  me: () => { x: number; z: number; yaw: number }; walkBeside: (to: P2, yaw: number, by: number) => void; stop: () => void;
  look: (id: string | null) => void; face: (id: string) => THREE.Mesh | undefined; looking: () => string | null;
}) {
  const $ = (id: string) => document.getElementById(id)!, bar = $("live"), said = $("liveSaid"), stay = $("liveStay") as HTMLButtonElement, end = $("liveEnd") as HTMLButtonElement;
  const people = new Map<number, Someone>(), key = sessionStorage.getItem("ouranos-host") ?? "";
  let ws: WebSocket | null = null, me = 0, host = false, wants = new URLSearchParams(location.search).has("host") && !!key, title = "", start = 0, skew = 0, over = false, tries = 0, with_ = true, begun = false;
  let hostLook: string | null = null, sent = { x: 1e9, z: 0, yaw: 0, t: 0 }, sentLook: string | null | undefined, lastWalk = 0;

  /* a light: a small bright heart, a halo, and a glow on the floor beneath */
  const halo = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.12, "rgba(255,255,255,0.75)"); r.addColorStop(0.4, "rgba(255,255,255,0.18)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const tints = [0xffd9a0, 0xbfe0ff, 0xffc4cf, 0xcdf0c8, 0xe2ccff, 0xfff1c2];
  const light = (id: number, isHost: boolean) => {
    const g = new THREE.Group(), color = new THREE.Color(isHost ? 0xffb43a : tints[id % tints.length]), size = isHost ? 1.5 : 1;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.NormalBlending })); glow.scale.setScalar(0.75 * size); g.add(glow);
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.032 * size, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.45, 1.35) })); g.add(heart);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.9 * size, 1.9 * size).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: halo, color, transparent: true, opacity: 0.3, depthWrite: false })); pool.name = "pool"; g.add(pool);
    g.traverse((m) => { m.renderOrder = 4; }); o.scene.add(g); return g;
  };
  const put = ([id, h, x, z, yaw]: number[]) => {
    if (id === me) return;
    let p = people.get(id);
    if (p && p.host !== !!h) { o.scene.remove(p.g); people.delete(id); p = undefined; }
    if (!p) { p = { host: !!h, x, z, tx: x, tz: z, yaw, g: light(id, !!h), seen: 0 }; people.set(id, p); }
    p.tx = x; p.tz = z; p.yaw = yaw; if (Math.hypot(p.x - x, p.z - z) > 14) { p.x = x; p.z = z; } // came by the map
  };
  const gone = (id: number) => { const p = people.get(id); if (p) { o.scene.remove(p.g); people.delete(id); } };

  /* where the host points: a soft round spot on the painting */
  const spot = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false })); spot.visible = false; spot.renderOrder = 5;
  const point = (id: string | null, u?: number, v?: number) => {
    const f = id ? o.face(id) : undefined; spot.visible = !!f && u !== undefined && v !== undefined; if (!spot.visible) return;
    const { w, h } = f!.userData.work as { w: number; h: number }; f!.add(spot); spot.position.set(u! * w, v! * h, 0.012); spot.scale.setScalar(Math.max(0.018, Math.min(w, h) * 0.055));
  };

  const hostOne = () => [...people.values()].find((p) => p.host), left = () => start - (Date.now() + skew);
  const show = () => {
    bar.classList.add("show"); const here = people.size, n = `${here} other${here === 1 ? "" : "s"} here`;
    if (over) said.textContent = `${title || "The opening"} has ended. Stay as long as you like.`;
    else if (!ws || ws.readyState !== 1) said.textContent = "Connecting to the opening…";
    else if (left() > 0) { const s = Math.ceil(left() / 1000), d = new Date(start); said.textContent = s > 5400 ? `${title} begins ${d.toLocaleString([], { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })}` : `${title} begins in ${s >= 60 ? `${Math.ceil(s / 60)} min` : `${s} s`} · ${n}`; }
    else said.textContent = `${title} · ${host ? "you are hosting · " : hostOne() ? "" : "waiting for Ari · "}${n}`;
    stay.hidden = over || host || !hostOne(); stay.textContent = with_ ? "Look around alone" : "Rejoin Ari"; end.hidden = !host || over;
  };
  function connect() {
    if (over) return;
    ws = new WebSocket(`${o.url.replace(/^http/, "ws")}/openings/${o.code}/live`);
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data as string);
      if (m.t === "in") { tries = 0; me = m.you; title = m.title; start = m.start; skew = m.now - Date.now(); for (const id of [...people.keys()]) gone(id); m.people.forEach(put); hostLook = m.look; sent.x = 1e9; sentLook = undefined; if (wants) ws!.send(JSON.stringify({ t: "host", key })); if (begun && with_ && hostLook) o.look(hostLook); }
      if (m.t === "host") { host = m.ok; if (!m.ok) { wants = false; sessionStorage.removeItem("ouranos-host"); } }
      if (m.t === "s") m.p.forEach(put);
      if (m.t === "gone") gone(m.id);
      if (m.t === "look") { hostLook = m.id; point(null); if (begun && with_ && !host) o.look(m.id); }
      if (m.t === "point") point(hostLook, m.u, m.v);
      if (m.t === "end") finish();
      show();
    };
    ws.onclose = (e) => {
      if (e.code === 4000) { over = true; said.textContent = e.reason === "full" ? "This opening is full. You can still look around on your own." : "This opening is not on any more. You can still look around."; bar.classList.add("show"); stay.hidden = end.hidden = true; return; }
      if (over) return;
      for (const id of [...people.keys()]) gone(id); show(); setTimeout(connect, Math.min(15000, 800 * 2 ** tries++) * (0.7 + Math.random() * 0.6));
    };
  }
  function finish() { over = true; for (const id of [...people.keys()]) gone(id); point(null); ws?.close(); show(); }
  const say = (m: unknown) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
  stay.addEventListener("click", () => { with_ = !with_; if (with_) { lastWalk = 0; if (hostLook) o.look(hostLook); } else o.stop(); stay.blur(); show(); });
  end.addEventListener("click", () => { if (end.dataset.sure) { say({ t: "end" }); } else { end.dataset.sure = "1"; end.textContent = "End it for everyone?"; setTimeout(() => { delete end.dataset.sure; end.textContent = "End the opening"; }, 4000); } });
  setInterval(show, 1000); connect(); show();

  let lastPoint = 0;
  return {
    /** Once the visitor is inside. */
    begin() { begun = true; if (with_ && !host && hostLook) o.look(hostLook); },
    get hosting() { return host; }, get following() { return with_ && !host && !over && !!hostOne(); },
    /** The visitor has taken a step or opened something for themselves: leave them to it. */
    own() { if (with_ && !host && hostOne()) { with_ = false; show(); } },
    /** The host's pointer over the painting, from -0.5 to 0.5 across and up; nothing when it is off it. */
    pointing(u?: number, v?: number) { const t = performance.now(); if (!host || (u !== undefined && t - lastPoint < 120)) return; lastPoint = t; say({ t: "point", u, v }); point(o.looking(), u, v); },
    update(t: number, dt: number) {
      const eye = o.me();
      for (const [id, p] of people) {
        const k = 1 - Math.exp(-dt * 5), y = o.eye(p.x += (p.tx - p.x) * k, p.z += (p.tz - p.z) * k) - 0.22 + 0.05 * Math.sin(t * 1.4 + id);
        p.g.position.set(p.x, y, p.z);
        // never in the way: gone while looking closely at a painting, and as one comes very near
        const show = o.looking() ? 0 : THREE.MathUtils.smoothstep(Math.hypot(p.x - eye.x, p.z - eye.z), 0.7, 1.5); p.seen += (show - p.seen) * k; p.g.visible = p.seen > 0.02;
        p.g.children.forEach((c, i) => { const mat = (c as THREE.Mesh).material as THREE.MeshBasicMaterial; mat.transparent = true; mat.opacity = [0.9, 1, 0.3][i] * p.seen; });
 (p.g.getObjectByName("pool") as THREE.Mesh).position.y = -y + o.eye(p.x, p.z) - 1.66;
      }
      if (!begun || over) return;
      const m = o.me(), now = performance.now();
      if (now - sent.t > 220 && (Math.hypot(m.x - sent.x, m.z - sent.z) > 0.05 || Math.abs(m.yaw - sent.yaw) > 0.25 || now - sent.t > 20000)) { sent = { ...m, t: now }; say({ t: "p", ...m }); }
      if (host) { const l = o.looking(); if (l !== sentLook) { sentLook = l; say({ t: "look", id: l }); point(null); } return; }
      const h = hostOne();
      if (with_ && h && !hostLook && now - lastWalk > 900 && Math.abs(Math.hypot(h.tx - m.x, h.tz - m.z) - 2.4) > 1.6) { lastWalk = now; o.walkBeside([h.tx, h.tz], h.yaw, me); }
    },
    state: () => ({ me, host, with: with_, title, over, hostLook, people: [...people].map(([id, p]) => [id, p.host, +p.x.toFixed(1), +p.z.toFixed(1)]), spot: spot.visible, said: said.textContent }),
  };
}
