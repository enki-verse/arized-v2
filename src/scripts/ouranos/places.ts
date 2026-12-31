/*
 * The website's other pages as places: the cloister (exhibitions, About, CV), the studio (In the Studio) and the sky theatre (sky-theatre.html, once the page called Worlds). They are
 * built after everything else is up, so that they never add to the busiest moment on a phone, and their pictures come and go with the visitor.
 */
import * as THREE from "three";
import { bakeLater } from "./baked";
import { makeCloister } from "./cloister";
import { BENCH, CLOISTER, outOf, placeWalks, STUDIO } from "./places-map";
import { makeStudio } from "./studio";
import { makeTheatre } from "./theatre";
import type { Kit } from "./kit";
import type { PlaceData } from "./places-data";
import type { Readable } from "./reader";

/** Somewhere to sit: the eye's place, and the way it looks. */
export type Seat = { x: number; z: number; y: number; look: number };
export type Playing = "off" | "noise" | "music";
/** What the page does for them. */
export type Host = { sit: (s: Seat) => void; mix: () => void; play: (what: Playing) => void; seated: () => boolean };

export async function makePlaces(to: THREE.Object3D, kit: Kit, data: PlaceData, host: Host, o: { baked: boolean }) {
  const bake = (area: string, room?: string, eye?: string) => (o.baked ? bakeLater(kit.scene, to, area, !kit.fancy, room, eye).catch((e) => console.warn("Ouranos: no baked light for", area, e)) : Promise.resolve());
  const cloister = await kit.alone(async () => { const made = makeCloister(to, kit, data); await kit.rest(150); await bake("cloister", `length(vRoom.xz - vec2(${CLOISTER.x.toFixed(1)}, ${CLOISTER.z.toFixed(1)})) < 14.5`, "1.45 / sqrt(1.0 + 0.7 * dot(irradiance, vec3(0.333)))"); return made; });
  const theatre = await kit.alone(async () => { const made = makeTheatre(to, kit, data); await kit.rest(150); await bake("theatre"); return made; });
  const studio = await kit.alone(async () => { const made = makeStudio(to, kit, data); await kit.rest(150); await bake("studio", `abs(vRoom.x - ${STUDIO.x.toFixed(2)}) < ${(STUDIO.d / 2 - 0.1).toFixed(2)} && abs(vRoom.z - ${STUDIO.z.toFixed(2)}) < ${(STUDIO.w / 2 - 0.1).toFixed(2)}`, "1.7 / sqrt(1.0 + 0.6 * dot(irradiance, vec3(0.333)))"); return made; });
  kit.reshade();

  const [bx, bz] = outOf(CLOISTER, 0, BENCH.z), bench: Seat = { x: bx, z: bz, y: CLOISTER.y + 1.22, look: CLOISTER.turn }, seats: Readable[] = [bench, theatre.seat].map((s) => ({ kind: "deed", say: "Sit for a while", act: () => host.sit(s), x: s.x, z: s.z, y: s.y, near: 1.6 }));
  let playing: Playing = "off"; const NEXT: Record<Playing, [Playing, string]> = { off: ["noise", "Turn the radio on"], noise: ["music", "Turn the dial"], music: ["off", "Turn the radio off"] };
  const tune = () => { playing = NEXT[playing][0]; studio.radio.say = NEXT[playing][1]; studio.glow(playing !== "off"); host.play(playing); }; studio.radio.say = NEXT.off[1]; studio.radio.act = tune; studio.mix.act = host.mix;

  /* dust in the light about the bench. It hangs still once somebody has sat for a while */
  const n = kit.fancy ? 420 : 200, P = new Float32Array(n * 3), own = new Float32Array(n * 3), r = kit.dice(29); for (let i = 0; i < n; i++) { own.set([r(), r(), r()], i * 3); P.set([(r() - 0.5) * 11, 0.3 + r() * 4.6, (r() - 0.5) * 11], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("own", new THREE.BufferAttribute(own, 3)); const move = { value: 0 }, soft = { value: 0 };
  const dust = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { move, soft }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: "attribute vec3 own; uniform float move; varying float a; void main() { vec3 p = position + vec3(sin(move * (0.3 + own.x) + own.y * 40.0), sin(move * 0.5 * (0.3 + own.y) + own.z * 40.0) * 0.5, cos(move * (0.3 + own.z) + own.x * 40.0)) * 0.5; vec4 v = modelViewMatrix * vec4(p, 1.0); a = (0.35 + 0.65 * own.z) * smoothstep(0.4, 1.4, -v.z); gl_PointSize = (9.0 + 14.0 * own.x) / max(0.6, -v.z); gl_Position = projectionMatrix * v; }", fragmentShader: "uniform float soft; varying float a; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(1.0, 0.86, 0.6) * a * soft * smoothstep(0.5, 0.05, d) * 0.55, 1.0); }" }));
  dust.position.set(bx, CLOISTER.y, bz); dust.visible = false; dust.frustumCulled = false; to.add(dust); let still = 0;

  return {
    readables: [...cloister.readables, ...theatre.readables, ...studio.readables, ...seats], walks: placeWalks(), stirred: studio.stirred, indoors: studio.indoors, theatre,
    /** How still it has become, from 0 to 1, for whoever sits in the cloister. */
    get still() { return still; },
    /** How well the radio is heard from here, from 0 to 1. */
    near: (x: number, z: number) => 1 / (1 + (Math.hypot(x - studio.radio.x, z - studio.radio.z) / 3.2) ** 2),
    update(t: number, dt: number, cam: THREE.Vector3) {
      cloister.update(cam); theatre.update(t, dt, cam); studio.update(dt, cam);
      const d = Math.hypot(cam.x - bx, cam.z - bz), rest = host.seated() && d < 1.5; still = THREE.MathUtils.clamp(still + (rest ? dt / 14 : -dt / 3), 0, 1); dust.visible = d < 16; soft.value = 1 - THREE.MathUtils.smoothstep(d, 8, 16); move.value += dt * (1 - still) ** 2 * (kit.calm() ? 0.3 : 1);
    },
  };
}
export type Places = Awaited<ReturnType<typeof makePlaces>>;
