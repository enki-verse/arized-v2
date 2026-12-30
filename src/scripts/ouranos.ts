/*
 * Ouranos: a walkable gallery on a floating island inside a cocoon of cloud,
 * lit by a vast glowing creature that glides through the clouds.
 * Plain three.js, no physics engine: collisions are circles and segments.
 */
import * as THREE from "three";
import { NO_PAINTINGS } from "./ouranos/bare"; // first, so that a test without pictures is in place before anything loads
import { makeGauge } from "./ouranos/gauge";
import { usePlain } from "./ouranos/plain";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import type { HallPlan } from "../lib/hang";
import { hangWall, LIBRARY_WALLS, mid, ROOM } from "../lib/wall";
import { makeReader, type Readable } from "./ouranos/reader";
import { FRAME, makeCastle, makeFrame } from "./ouranos/glass";
import { makeSpyglass } from "./ouranos/spyglass";
import { ARCH, MAZE, OUTSIDE, PAVILION, POND_STEPS, PONDS, STATUE, TELESCOPE } from "./ouranos/garden-map";
import { makeHud, loadSettings, MAP, type Place } from "./ouranos/hud";
import { makeAsk } from "./ouranos/ask";
import { makeSound, type Ears } from "./ouranos/sound";
import { borrowed, page, shell } from "./ouranos/outer";
import { makeCount } from "./ouranos/count";
import { makeLife } from "./ouranos/life";
import { makeOpening } from "./ouranos/opening";
import { LIVE_URL } from "../lib/live";
import { asset } from "../lib/asset";
import { countPage, uncounted } from "./visit";
import type { Shown } from "./ouranos/chosen";
import { makeVoice } from "./voice";
import { makeNav, type P2 } from "./ouranos/nav";
import { makeCloseLook } from "./ouranos/closelook";
import { acrossAt, inHouseAt, tourStops, walkOrder } from "./ouranos/walk-order";
import { edge, HEADLAND_WALKS, inland, LOOKOUTS, landTop, landUnder, onHeadlandWalk, REACH, RIM, tower, WALK_HALF } from "./ouranos/land";
import { makeWaters, waterTime } from "./ouranos/water";
import { atOnce, nextFrame, loadMeshes, plantScanned, shadowOnly, spread } from "./ouranos/scanned";
import { inSquares, showSquares } from "./ouranos/squares";
import { splitShadow } from "./ouranos/sunmap";
import { detail, makePace } from "./ouranos/pace";
import { sowUnderfoot } from "./ouranos/underfoot";
import { givenBack, forgetAll, letGo, lightShadow, makeWalls, slim, spent, watchUploads, type Hung } from "./ouranos/lean";
import { plantWillow } from "./ouranos/willow";
import { loadPacked, PACKED } from "./ouranos/packed";
import { isTight, lastPage, mayRetry, settled, savedSpot, saveSpot, watch } from "./ouranos/page-life";
import type { Far } from "./ouranos/far";
import { dice as mulberry32 } from "./ouranos/dice";
import type { Kit } from "./ouranos/kit";
import { besideEdge, courseEdge, type Edge, makeMason, roundEdge } from "./ouranos/mason";
import { makeJoin, makeMix, makePost } from "./ouranos/desk-things";
import { makeLetterbox, makeMirrorOfLight } from "./ouranos/letterbox";
import { UNSEEN } from "./ouranos/unseen";
import type { Places, Seat } from "./ouranos/places";
import { DUSK } from "./ouranos/dusk";
import type { Below } from "./ouranos/below";
import { CLOISTER, STUDIO, THEATRE } from "./ouranos/places-map";
import { endFloor, endPlaces, makeHallEnd, underEnd } from "./ouranos/hall-ends";
import { GREAT, HOUSE, HOUSE_SIDES, onSide, IDEAS } from "./ouranos/house-map";
import { fetchAhead } from "./ouranos/ahead";
import { bridgeEdge, BRIDGES, LIBRARY, linkEdge, onBridge, underBridge } from "./ouranos/bridges";
import { applyBake, exportForBake, FAR_GROUND, groundLit, HOME_GROUND, loadLight, type Ground } from "./ouranos/baked";

type Work = {
  id: string; title: string; year: string; dims: string; medium: string;
  w: number; h: number; img: string[]; glance: string[]; full: string[]; status: string; price: string | null;
};

const EXPOSURE = 0.8;
const EYE = 1.7;
const ROT_R = 9; // rotunda inner apothem
const ROT_H = 5.6;
const COL_R = ROT_R + 3.2; // outer colonnade
const ROT_SIDES = 16;
const HALL_X = 15; // gallery hall doors, facing each other across the fountain court
const HALL_Z = 27; // the court's centre line, south of the rotunda
const HALL_L = 30, HALL_W = 9.5, HALL_H = 6;
/** Each hall has three rooms, joined by walls of half a metre; the rest of its length is an open terrace. */
const HALL_ROOM = 7.125, HALL_IN = 3 * HALL_ROOM + 2 * 0.5;
const CHAPEL = { x: 0, z: -57, h: 4.2 };
const THOLOS = { x: 57, z: -15, h: [3.6, 3.2] }; // h for the west and east knolls // belvedere temples at (±x, z), on a levelled knoll

const rand = mulberry32(7);
/* ---------- small canvas textures ---------- */
/** On a phone the large ones are kept at half size, unless they are read or walked on (`fine`). */
function canvasTex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, fine = false) {
  let c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d")!, size);
  if (PHONE && !fine && size >= 1024) { const half = document.createElement("canvas"); half.width = half.height = size / 2; half.getContext("2d")!.drawImage(c, 0, 0, size / 2, size / 2); c.width = c.height = 0; c = half; }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const glowTex = () => canvasTex(128, (g, s) => {
  const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.25, "rgba(255,240,210,0.55)");
  r.addColorStop(1, "rgba(255,220,180,0)");
  g.fillStyle = r; g.fillRect(0, 0, s, s);
});
// Soft drop shadow behind each painting, after Ari's lightbox shadow.
const shadowTex = () => canvasTex(256, (g, s) => {
  g.filter = "blur(26px)";
  g.fillStyle = "rgba(0,0,0,0.7)";
  g.fillRect(s * 0.22, s * 0.2, s * 0.56, s * 0.6);
});

THREE.ShaderChunk.fog_vertex = THREE.ShaderChunk.fog_vertex.replace("vFogDepth = - mvPosition.z;", "vFogDepth = length( mvPosition.xyz );");
/** Direction toward the sun: south-west, about 40 degrees up. */
const SUN_DIR = new THREE.Vector3(-0.55, 0.66, 0.52).normalize();
/** Colour of the air at the horizon, where distant cloud melts away. */
const HAZE = "vec3(0.56, 0.74, 0.96)";
/** The pale yellow-green light low on the horizon, and the blues, from Ari's painting "I of the storm". */
const GLOW = "vec3(1.10, 1.07, 0.56)";
/* ---------- the light of the sky ---------- */
/** A soft sky with cloud all round. Not seen: it only lights the island, whose baked light was balanced against it. */
function makeSkyLight() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uWorm: { value: new THREE.Vector3(1, 0.3, 0).normalize() } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vDir; uniform float uTime; uniform vec3 uWorm;
      float hash(vec3 p){ p = fract(p*0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float noise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f*f*(3.0-2.0*f);
        return mix(mix(mix(hash(i+vec3(0,0,0)),hash(i+vec3(1,0,0)),f.x), mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x), mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y), f.z); }
      float fbm(vec3 p){ float v = 0.0, a = 0.5; for(int i=0;i<5;i++){ v += a*noise(p); p *= 2.03; a *= 0.5; } return v; }
      void main(){
        vec3 d = normalize(vDir);
        float t = uTime;
        vec3 w = normalize(uWorm);
        vec3 zenith = vec3(0.10, 0.27, 0.64);
        vec3 horizon = vec3(0.66, 0.77, 0.90);
        vec3 sky = mix(horizon, zenith, smoothstep(-0.05, 0.65, d.y));
        vec3 p = d * 2.3 + vec3(t * 0.006, 0.0, t * 0.004);
        float n = fbm(p);
        float n2 = fbm(d * 5.5 + n * 1.8 - vec3(0.0, t * 0.01, 0.0));
        // more cloud toward the horizon and below: the cocoon, with blue gaps overhead
        float cover = mix(0.60, 0.34, smoothstep(-0.3, 0.8, d.y));
        float v = n * 0.62 + n2 * 0.45;
        float dens = smoothstep(cover, cover + 0.2, v);
        // billows: lit where density falls away upward
        float nUp = fbm(p + vec3(0.0, 0.07, 0.0)) * 0.62 + n2 * 0.45;
        float shade = clamp(0.55 + (v - nUp) * 5.0, 0.0, 1.0);
        vec3 cloud = mix(vec3(0.58, 0.60, 0.76), vec3(1.0, 0.97, 0.91), shade);
        float glow = pow(max(dot(d, w), 0.0), 6.0);
        cloud = mix(cloud, vec3(1.0, 0.84, 0.60), glow * 0.55);
        vec3 col = mix(sky, cloud, dens);
        float sea = smoothstep(0.03, -0.12, d.y);
        vec3 seaCol = mix(vec3(0.95, 0.93, 0.90), vec3(0.60, 0.62, 0.78), smoothstep(-0.08, -0.7, d.y)) * (0.82 + 0.2 * n2);
        col = mix(col, seaCol, sea);
        col += vec3(1.0, 0.88, 0.66) * pow(max(dot(d, w), 0.0), 40.0) * 0.3;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  return mat;
}

/* ---------- the sky that is seen ---------- */
/** Clear blue with a few high wisps, haze at the horizon and a sea of cloud below. The cumulus stand in front of it. */
function makeSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uEve: DUSK },
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vDir; uniform float uEve;
      float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float noise(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0.0, a = 0.5; for(int i=0;i<5;i++){ v += a*noise(p); p = mat2(1.62,1.18,-1.18,1.62)*p + 7.3; a *= 0.5; } return v; }
      void main(){
        vec3 d = normalize(vDir);
        vec3 sun = vec3(${SUN_DIR.toArray().map((q) => q.toFixed(4)).join(", ")});
        float near = max(dot(d, sun), 0.0);
        vec3 col = mix(${HAZE}, vec3(0.10, 0.44, 0.92), smoothstep(-0.02, 0.36, d.y));
        col = mix(col, vec3(0.02, 0.19, 0.62), smoothstep(0.2, 0.9, d.y));
        col = mix(col, ${GLOW}, 0.75 * exp(-max(d.y, 0.0) * 11.0));
        col += vec3(1.0, 0.86, 0.62) * (0.16 * pow(near, 6.0) + 0.5 * pow(near, 60.0));
        if (d.y > 0.02) {
          // high wisps, drawn out along the wind, on a level sheet far above
          vec2 p = d.xz / (d.y + 0.16);
          vec2 q = vec2(dot(p, vec2(0.82, 0.57)) * 0.55, dot(p, vec2(-0.57, 0.82)) * 2.1);
          float n = fbm(q * 1.5 + 1.4 * fbm(p * 0.9 + 3.0));
          float wisp = smoothstep(0.46, 0.92, n) * smoothstep(0.04, 0.3, d.y);
          col = mix(col, vec3(1.25, 1.24, 1.22), wisp * 0.28);
        } else {
          // the sea of cloud: rounded tops lit from the sun's side, melting into haze at the horizon
          vec2 p = d.xz / max(0.03, -d.y) * 0.9;
          float n = fbm(p * 1.3), lit = fbm(p * 1.3 - sun.xz * 0.16);
          vec3 sea = mix(vec3(0.40, 0.50, 0.80), vec3(1.12, 1.10, 0.92), clamp(0.55 + (n - lit) * 6.0 + (n - 0.5) * 0.9, 0.0, 1.0));
          col = mix(col, sea, smoothstep(0.02, 0.4, -d.y));
        }
        if (uEve > 0.0) {
          // the evening: rose and gold low down, deepening to violet overhead; the clouds below keep their shapes in the last light
          float l = dot(col, vec3(0.3, 0.5, 0.2));
          vec3 eve = mix(vec3(1.18, 0.66, 0.42), vec3(0.42, 0.34, 0.62), smoothstep(-0.04, 0.42, d.y));
          eve = mix(eve, vec3(0.13, 0.13, 0.34), smoothstep(0.4, 0.95, d.y));
          eve = mix(eve, vec3(0.62, 0.42, 0.56) * (0.45 + 0.7 * l), smoothstep(0.0, 0.3, -d.y));
          eve += vec3(1.0, 0.55, 0.25) * (0.25 * pow(near, 5.0) + 0.6 * pow(near, 50.0));
          col = mix(col, eve * (0.7 + 0.45 * l), uEve);
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 32), mat);
  mesh.renderOrder = -1;
  return mesh;
}

/* ---------- the island ---------- */
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The paved fountain court between the halls: x0, x1, z0, z1. */
const COURT = [-(HALL_X - 4), HALL_X - 4, COL_R + 0.4, HALL_Z + 12] as const;
const inCourt = (x: number, z: number) => x > COURT[0] && x < COURT[1] && z > COURT[2] && z < COURT[3];
const inHall = (x: number, z: number, pad = 0) => Math.abs(z - HALL_Z) < HALL_W / 2 + 1.5 + pad && Math.abs(x) > HALL_X - 6.5 - pad && Math.abs(x) < HALL_X + HALL_L + 1.5 + pad;
/** Floor height inside a hall and its portico (steps ramp up at the entrance), or -1 outside. */
function hallFloor(x: number, z: number) {
  const lz = Math.abs(x) - HALL_X;
  const end = endFloor(x, z); if (end >= 0 || lz > HALL_IN + 0.5) return end;
  if (Math.abs(z - HALL_Z) > HALL_W / 2 + 0.75 || lz < -6.2) return -1;
  return 0.32 * Math.min(1, Math.max(0, (lz + 6.2) / 1.3)); // steps at the door
}
/** How far the chapel's floor stands above its ledge: the porch, then the room, with a ramp at each step. */
function chapelFloor(x: number, z: number) {
  const dx = Math.abs(x - CHAPEL.x), dz = z - CHAPEL.z;
  if (dx > 3.5 || dz < -3.5 || dz > 6.4 || (dz > 3.5 && dx > 1.7)) return 0;
  return dz > 3.7 ? 0.12 * smooth(6.4, 5.8, dz) : 0.12 + 0.18 * smooth(3.7, 3.2, dz);
}
/** The second land across the clouds, once it is built. */
let far: Far | null = null;
const CROSSING = "ouranos-crossing";
/** On a phone on the first land, the second as bare ground, with its bridges. */
let farView: { update(t: number, cam: THREE.Vector3): void } | null = null;
/** Where the walker stands: the ground, a floor, a bridge, or the second land. */
function walkH(x: number, z: number) {
  const f = hallFloor(x, z);
  if (f >= 0) return f;
  const there = far?.floor(x, z) ?? null;
  if (there !== null && edge(x, z) < 0) return there;
  return Math.max(groundH(x, z) + chapelFloor(x, z), there ?? -Infinity);
}
/** Metres to the nearest drop, wherever the walker is: this land, the bridges, or the other land. */
const brink = (x: number, z: number) => (far ? Math.max(edge(x, z), far.edge(x, z)) : edge(x, z));
/** Which way leads back from the drop. */
function safe(x: number, z: number) {
  if (edge(x, z) >= brink(x, z)) return inland(x, z);
  const e = 0.35, a = brink(x + e, z) - brink(x - e, z), b = brink(x, z + e) - brink(x, z - e), l = Math.hypot(a, b) || 1;
  return [a / l, b / l];
}
/** Height of the ground: a flat heart for the buildings, a rolling meadow, hills rising to golden cliffs at the rim. */
function groundH(x: number, z: number) {
  const r = Math.hypot(x, z), a = Math.atan2(x, z);
  let h = smooth(44, 63, r) * (1 - 0.72 * smooth(66, 88, r)) * (3.2 + 2.2 * Math.sin(3 * a + 1) + 1.4 * Math.sin(7 * a + 2) + 0.7 * Math.sin(13 * a));
  h += 0.45 * Math.sin(x * 0.13) * Math.cos(z * 0.11) * smooth(18, 34, r);
  const flat = Math.max(smooth(HALL_X + HALL_L + 2, HALL_X + HALL_L + 7, Math.abs(x)), smooth(HALL_W / 2 + 2.5, HALL_W / 2 + 7, Math.abs(z - HALL_Z))); // halls and court
  h *= Math.max(flat, 0) * smooth(COL_R + 4, COL_R + 9, r);
  const dc = Math.hypot(x - CHAPEL.x, z - CHAPEL.z);
  h = h + (CHAPEL.h - h) * (1 - smooth(8, 19, dc));
  // level platforms for the two belvedere temples
  for (const sx of [-1, 1]) {
    const dt = Math.hypot(x - sx * THOLOS.x, z - THOLOS.z);
    if (dt < 18) h = h + (THOLOS.h[(sx + 1) / 2] - h) * (1 - smooth(5.5, 18, dt));
  }
  // the lookouts at the headlands' tips are level too
  for (const l of LOOKOUTS) { const d = Math.hypot(x - l.x, z - l.z); if (d < 14) h = h + (3 - h) * (1 - smooth(5, 15, d)); }
  for (const b of BRIDGES) { const d = Math.hypot(x - b.a[0], z - b.a[1]); if (d < 8 && h < b.ya) h += (b.ya - 0.03 - h) * (1 - smooth(2.6, 8, d)); } // and up to the foot of each bridge
  return h;
}
/** Centre lines of the winding walk to the chapel and the walks to the belvederes. */
const windX = (z: number) => 3.5 * Math.sin(z * 0.15);
const walkZ = (ax: number) => -2 + (THOLOS.z + 2) * smooth(COL_R, THOLOS.x - 4, ax);
function isPath(x: number, z: number) {
  const r = Math.hypot(x, z), ax = Math.abs(x);
  if (r < COL_R + 2.2) return true; // plaza around the rotunda
  if (ax < HALL_X - 4 && z > COL_R && z < HALL_Z + 12) return true; // fountain court between the halls
  if (ax < 1.9 && z >= HALL_Z + 12 && z < 60) return true; // the approach from the south
  if (inHall(x, z, -1.2)) return true; // hall porticoes and floors
  if (z < -COL_R + 1 && z > -52 && Math.abs(x - windX(z)) < 1.7 * Math.hypot(1, 0.525 * Math.cos(z * 0.15))) return true; // winding walk to the chapel
  // walks out to two belvederes overlooking the sky
  if (ax > COL_R && ax < THOLOS.x - 2 && Math.abs(z - walkZ(ax)) < 1.6 * Math.hypot(1, (walkZ(ax + 0.1) - walkZ(ax - 0.1)) / 0.2)) return true;
  if (Math.hypot(ax - THOLOS.x, z - THOLOS.z) < 5.2 || onHeadlandWalk(x, z)) return true;
  return Math.hypot(x - CHAPEL.x, z - CHAPEL.z) < 7; // chapel ledge
}
function makeGround(cell: number) {
  const geo = landTop(groundH, cell);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x, z);
    const n = Math.sin(x * 0.37) * Math.cos(z * 0.29) * 0.5 + Math.sin(x * 1.3 + z * 0.8) * 0.25;
    const hh = groundH(x, z);
    if (r < ROT_R) c.setRGB(0.93, 0.89, 0.82); // marble floor
    else if (isPath(x, z)) c.setRGB(0.40 + n * 0.04, 0.32 + n * 0.03, 0.21 + n * 0.02); // trodden earth between the stones
    else {
      // meadow: lush green in the hollows, drier and warmer up on the slopes, in soft patches
      const patch = 0.5 + 0.5 * Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2) * Math.cos(z * 0.13 - x * 0.05);
      const dry = Math.min(1, Math.max(0, hh * 0.08 + patch * 0.45 - 0.1));
      c.setRGB(0.19 + dry * 0.16 + n * 0.03, 0.33 + dry * 0.07 + n * 0.04, 0.09 + dry * 0.05 + n * 0.02);
    }
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
  const mesh = new THREE.Mesh(geo, groundLit(surfaceDetail(nm("ground", new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })), "ground")));
  mesh.receiveShadow = true;
  mesh.userData.area = "ground";
  return mesh;
}
/** Cliffs round the rim and the root of rock beneath. */
function makeUnderside(detail: number) {
  const g = new THREE.Group(), { cliffs, root } = landUnder(groundH, detail);
  const c = new THREE.Mesh(cliffs, rockMat);
  c.castShadow = c.receiveShadow = true;
  g.add(c, new THREE.Mesh(root, rockMat));
  return g;
}

/* ---------- water ---------- */
const HALF_WAY = 1.6; // reflections are taken from about eye height, so what stands around looks right in them
const courtWater = makeWaters(new THREE.Vector3(0, HALF_WAY, HALL_Z), 17, SUN_DIR), domeWater = makeWaters(new THREE.Vector3(0, HALF_WAY, 0), ROT_R, SUN_DIR), eastWater = makeWaters(new THREE.Vector3(HALL_X + 25, HALF_WAY, HALL_Z), 5, SUN_DIR);
/** Everything planted takes its place from one run of chance numbers: skip as many as earlier water used, or the trees move and the baked light no longer fits. */
const skip = (n: number) => { while (n--) rand(); };

/* ---------- architecture ---------- */
/** Name a material: named surfaces under an area group take part in the light bake. */
function nm<T extends THREE.Material>(name: string, m: T) { m.name = name; return m; }
const marble = nm("marble", new THREE.MeshStandardMaterial({ color: 0xefe7d8, roughness: 0.55 }));
/**
 * Solid (3D) noise surface detail, so no UVs are needed: faint veins in marble, patchy hand-laid plaster
 * in whitewash, each with a little relief so light rakes across it.
 */
const NOISE_GLSL = `
  float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n3(vec3 x) {
    vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm3(vec3 p) { return n3(p) * 0.55 + n3(p * 2.03 + 7.1) * 0.3 + n3(p * 4.1 + 3.3) * 0.15; }
`;
/** Photo-scanned textures (Poly Haven, CC0), shrunk to webp in public/tex. */
const texLoad = new THREE.TextureLoader();
const scanCache = new Map<string, THREE.Texture>();
const texWaits: Promise<unknown>[] = [];
const SHOT = typeof location !== "undefined" && new URLSearchParams(location.search).has("shot"); // still pictures: everything is ready at once
const PHONE = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches; // relief maps come at half size on phones
function scanTex(name: string, color = false) {
  let t = scanCache.get(name);
  if (!t) {
    let done: (v: unknown) => void = () => {};
    texWaits.push(new Promise((r) => { done = r; }));
    t = PACKED ? loadPacked(`/tex/${name}`, done, done) : texLoad.load(asset(`/tex/${name}${PHONE && name.endsWith("_nrm") ? "-s" : ""}.webp`), done, undefined, done);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (PACKED || name.startsWith("scan-")) t.flipY = false; // these sit on glTF UVs
    t.anisotropy = 8;
    t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    scanCache.set(name, t);
  }
  return t;
}
/**
 * Scanned surface detail projected from three sides in world space (no UVs needed): limestone-like grain
 * on marble, hand-trowelled plaster on walls, golden strata on the sandstone crags. Colour, relief and
 * roughness all come from the scans; marble keeps a few faint veins.
 */
type Surface = "marble" | "plaster" | "rock" | "ground";
function surfaceDetail(m: THREE.MeshStandardMaterial, kind: Surface) {
  const set = kind === "rock" ? "cliff_side" : kind === "ground" ? "turf" : "white_plaster_02";
  const scale = kind === "rock" ? 0.22 : kind === "marble" ? 0.55 : kind === "ground" ? 0.45 : 0.9;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tScanC = { value: scanTex(`${set}_col`, true) };
    if (kind !== "ground") sh.uniforms.tScanR = { value: scanTex(`${set}_rgh`) };
    sh.vertexShader = "varying vec3 vSWP; varying vec3 vSWN;\n" + sh.vertexShader.replace("#include <worldpos_vertex>", `#include <worldpos_vertex>
      #ifdef USE_INSTANCING
        mat4 sm = modelMatrix * instanceMatrix;
      #else
        mat4 sm = modelMatrix;
      #endif
      vSWP = (sm * vec4(transformed, 1.0)).xyz;
      vSWN = normalize(mat3(sm) * objectNormal);`);
    const body = kind === "ground" ? `
      // meadow floor: close turf between the modelled blades (blender/turf.py), coloured by the island's own patches;
      // farther off the same turf is laid larger, so that the slopes keep a grain and never show a repeating weave
      float off = smoothstep(2.0, 26.0, length(vViewPosition));
      vec3 near = texture2D(tScanC, vSWP.xz * 0.62).rgb, wide = texture2D(tScanC, vSWP.zx * 0.17 + 0.37).rgb, far = texture2D(tScanC, (vSWP.xz + vSWP.zx * vec2(0.4, -0.4)) * 0.047).rgb;
      vec3 sc = mix(near * 0.75 + wide * 0.25, wide * 0.55 + far * 0.45, off);
      float green = max(smoothstep(0.88, 1.02, vColor.g / max(vColor.r, 0.01)), 1.0 - smoothstep(0.36, 0.48, vColor.b / max(vColor.r, 0.01))); // grass, green or corn-gold; not trodden earth
      vec3 det = sc / vec3(0.116, 0.151, 0.0237);
      float clumps = fbm3(vec3(vSWP.xz * 0.9, 4.0)), drifts = fbm3(vec3(vSWP.xz * 0.12, 7.0)); // thick here, thin and yellower there
      det = pow(mix(vec3(dot(det, vec3(0.33))), det, 0.4), vec3(1.25)) * (0.6 + 0.56 * clumps) * mix(vec3(0.82, 0.92, 0.85), vec3(1.2, 1.08, 1.1), drifts);
      diffuseColor.rgb *= mix(vec3(1.0), det, green * 0.92);
      float bumpH = dot(sc, vec3(0.33)) * 0.05 * green * (1.0 - off);` : kind === "rock" ? `
      vec3 sc = tri3(tScanC, vSWP * ${scale.toFixed(2)}, tw);
      float l = dot(sc, vec3(0.333));
      // keep the crags' own golden colour; take light and shade, and only a little hue, from the scan
      // up close a finer layer of the same rock adds grain; far off a much larger one takes over, so the picture never shows as a repeating weave
      float away = smoothstep(12.0, 60.0, length(vViewPosition));
      vec3 sf = tri3(tScanC, vSWP.yzx * 0.8 + 3.7, tw.yzx), sb = tri3(tScanC, vSWP * vec3(0.043, 0.061, 0.043) + 0.31, tw);
      l = mix(l, dot(sb, vec3(0.333)), away * 0.85);
      float f = mix(dot(sf, vec3(0.333)), 0.113, away);
      diffuseColor.rgb *= mix(vec3(1.0), mix(sc, sb, away) / max(l, 0.05), 0.3) * 0.77 * mix(1.0, l / 0.113, 0.6) * mix(1.0, f / 0.113, 0.45);
      float bumpH = l * 0.14 * (1.0 - away) + f * 0.05;` : kind === "marble" ? `
      vec3 sc = tri3(tScanC, vSWP * ${scale.toFixed(2)}, tw);
      float l = dot(sc, vec3(0.299, 0.587, 0.114));
      float big = fbm3(vSWP * 0.35);
      float vein = pow(1.0 - abs(sin(dot(vSWP, vec3(1.3, 0.7, 0.9)) * 1.7 + big * 9.0)), 14.0) * 0.12;
      diffuseColor.rgb *= (1.0 + (l - 0.55) * 0.6) * (1.04 - big * 0.16) - vein * vec3(0.6, 0.55, 0.45);
      // weather: rain streaks down the faces and a faint earthy tide mark near the ground
      float streak = smoothstep(0.52, 0.85, fbm3(vSWP * vec3(2.6, 0.22, 2.6))) * (1.0 - abs(vSWN.y));
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.8, 0.77, 0.7), streak * 0.55);
      diffuseColor.rgb *= mix(vec3(0.9, 0.86, 0.79), vec3(1.0), smoothstep(0.0, 0.55, vSWP.y + (big - 0.5) * 0.5));
      float bumpH = l * 0.006;` : `
      vec3 sc = tri3(tScanC, vSWP * ${scale.toFixed(2)}, tw);
      float l = dot(sc, vec3(0.299, 0.587, 0.114));
      diffuseColor.rgb *= 1.0 + (l - 0.55) * 0.28;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.93, 0.9, 0.84), smoothstep(0.55, 0.8, fbm3(vSWP * vec3(0.9, 0.25, 0.9))) * 0.5);
      float bumpH = l * 0.02;`;
    sh.fragmentShader = `uniform sampler2D tScanC; uniform sampler2D tScanR; varying vec3 vSWP; varying vec3 vSWN;
      vec3 tri3(sampler2D t, vec3 p, vec3 w) { return texture2D(t, p.zy).rgb * w.x + texture2D(t, p.xz).rgb * w.y + texture2D(t, p.xy).rgb * w.z; }
      ` + NOISE_GLSL + sh.fragmentShader
      .replace("#include <color_fragment>", "#include <color_fragment>\n vec3 tw = pow(abs(normalize(vSWN)), vec3(4.0)); tw /= tw.x + tw.y + tw.z;\n" + body)
      .replace("#include <roughnessmap_fragment>", kind === "ground" ? "#include <roughnessmap_fragment>" : `#include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor * (0.6 + 0.8 * tri3(tScanR, vSWP * ${scale.toFixed(2)}, tw).r), 0.05, 1.0);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      {
        // relief from the scan, in screen space
        vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
        float dhx = dFdx(bumpH), dhy = dFdy(bumpH);
        vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
        float det = dot(dpx, r1);
        vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
        normal = normalize(abs(det) * normal - grad);
      }`);
  };
  m.customProgramCacheKey = () => "detail-" + kind;
  return m;
}
for (const n of ["white_plaster_02", "cliff_side"]) { scanTex(`${n}_col`, true); scanTex(`${n}_rgh`); }
scanTex("turf_col", true);
surfaceDetail(marble, "marble");
const stone = nm("stone", new THREE.MeshStandardMaterial({ color: 0xcdbba0, roughness: 0.85 }));
surfaceDetail(stone, "plaster");
const gold = nm("gold", new THREE.MeshStandardMaterial({ color: 0xd8a640, roughness: 0.35, metalness: 0.7, emissive: 0x3a2508 }));
const wallMat = surfaceDetail(nm("wall", new THREE.MeshStandardMaterial({ color: 0xf0ebe2, roughness: 0.9 })), "plaster");

/**
 * A round wall with arched openings cut through it, standing on y = 0: its outer face with the reveals, and its inner face.
 * Built from upright strips that all break at the same heights, so there are no hairline gaps.
 */
function pierced(ri: number, ro: number, h: number, n: number, w: number, wh: number, y0: number) {
  const outer: number[] = [], inner: number[] = [], seg = (2 * Math.PI) / n, hw = w / 2, ys = y0 + wh - hw; // ys: where the arch springs
  const at = (r: number, a: number, y: number) => [Math.sin(a) * r, y, Math.cos(a) * r];
  const quad = (o: number[], A: number[], B: number[], C: number[], D: number[]) => o.push(...A, ...B, ...C, ...A, ...C, ...D);
  const NA = 16, NW = 6, xs: number[] = [];
  const arch = (x: number) => ys + Math.sqrt(Math.max(0, hw * hw - x * x));
  for (let i = 0; i <= NA; i++) xs.push(-Math.cos((i / NA) * Math.PI) * hw); // evenly round the arch
  for (let k = 0; k < n; k++) {
    const mid = (k + 0.5) * seg, edge = hw / ro; // angles, measured on the outer face
    const face = (a0: number, a1: number, y: [number, number], z: [number, number]) => {
      quad(outer, at(ro, a0, y[0]), at(ro, a1, y[1]), at(ro, a1, z[1]), at(ro, a0, z[0]));
      quad(inner, at(ri, a1, y[1]), at(ri, a0, y[0]), at(ri, a0, z[0]), at(ri, a1, z[1]));
    };
    for (let i = 0; i < NW; i++) { // the wall to the next opening
      const a = (t: number) => mid + edge + (seg - 2 * edge) * t, a0 = a(i / NW), a1 = a((i + 1) / NW);
      for (const [y, z] of [[0, y0], [y0, ys], [ys, h]]) face(a0, a1, [y, y], [z, z]);
    }
    for (let i = 0; i < NA; i++) { // above and below the opening, and the arch's underside
      const x0 = xs[i], x1 = xs[i + 1], a0 = mid + x0 / ro, a1 = mid + x1 / ro, b0 = arch(x0), b1 = arch(x1);
      face(a0, a1, [0, 0], [y0, y0]); face(a0, a1, [b0, b1], [h, h]);
      quad(outer, at(ro, a0, y0), at(ro, a1, y0), at(ri, a1, y0), at(ri, a0, y0));
      quad(outer, at(ri, a0, b0), at(ri, a1, b1), at(ro, a1, b1), at(ro, a0, b0));
    }
    const l = mid - edge, r = mid + edge;
    quad(outer, at(ro, l, y0), at(ri, l, y0), at(ri, l, ys), at(ro, l, ys));
    quad(outer, at(ri, r, y0), at(ro, r, y0), at(ro, r, ys), at(ri, r, ys));
  }
  const make = (v: number[]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((v.length / 3) * 2), 2));
    g.computeVertexNormals();
    return g;
  };
  return { outer: make(outer), inner: make(inner) };
}
function shadowed<T extends THREE.Object3D>(o: T) {
  o.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return o;
}
/**
 * An Ionic column as one merged mesh: a moulded Attic base, a fluted shaft with a gentle swelling (entasis),
 * and a capital with carved scrolls (volutes) on its front and back. Cached by size.
 */
const columnCache = new Map<string, THREE.BufferGeometry>();
/** Reverse each triangle of a non-indexed geometry (after mirroring it). */
function flipWinding(g: THREE.BufferGeometry) {
  for (const name of Object.keys(g.attributes)) {
    const a = g.attributes[name] as THREE.BufferAttribute, n = a.itemSize, arr = a.array as Float32Array;
    for (let t = 0; t < a.count; t += 3) for (let c = 0; c < n; c++) {
      const i1 = (t + 1) * n + c, i2 = (t + 2) * n + c, tmp = arr[i1]; arr[i1] = arr[i2]; arr[i2] = tmp;
    }
    a.needsUpdate = true;
  }
  return g;
}
function columnGeometry(h: number, r: number) {
  const key = `${h.toFixed(2)}:${r.toFixed(2)}`;
  const hit = columnCache.get(key);
  if (hit) return hit;
  const parts: THREE.BufferGeometry[] = [];
  const V = (x: number, y: number) => new THREE.Vector2(x, y);
  // plinth and Attic base: torus, scotia, torus
  parts.push(new THREE.BoxGeometry(r * 2.7, 0.12, r * 2.7).translate(0, 0.06, 0));
  parts.push(new THREE.LatheGeometry([V(0, 0.12), V(r * 1.3, 0.12), V(r * 1.34, 0.16), V(r * 1.3, 0.2), V(r * 1.18, 0.21), V(r * 1.08, 0.235), V(r * 1.1, 0.25), V(r * 1.15, 0.27), V(r * 1.12, 0.3), V(r * 1.0, 0.31), V(0, 0.31)], 32));
  // shaft: 24 flutes separated by narrow fillets
  const FL = 24, AS = FL * 4, RINGS = 8, y0 = 0.3;
  const pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= RINGS; j++) {
    const t = j / RINGS, y = y0 + h * t;
    const R = r * (1 - 0.13 * t + 0.035 * Math.sin(Math.PI * Math.min(1, t * 1.4))); // tapers, with a slight swell low down
    const end = Math.min(1, Math.min(t, 1 - t) * RINGS * 0.5); // flutes die out into plain rings at top and bottom
    for (let i = 0; i <= AS; i++) {
      const u = (i % 4) / 4, th = (i / AS) * Math.PI * 2;
      const depth = u < 0.25 ? 0 : Math.sin(((u - 0.25) / 0.75) * Math.PI) * 0.06 * end; // concave flute after a fillet
      const rr = R * (1 - depth);
      pos.push(Math.sin(th) * rr, y, Math.cos(th) * rr);
    }
    if (j < RINGS) for (let i = 0; i < AS; i++) { const k = j * (AS + 1) + i, k2 = k + AS + 1; idx.push(k, k + 1, k2, k + 1, k2 + 1, k2); } // wound so faces point outward
  }
  const shaft = new THREE.BufferGeometry();
  shaft.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  shaft.setIndex(idx);
  shaft.computeVertexNormals();
  parts.push(shaft);
  const top = y0 + h, rt = r * 0.87;
  // astragal bead and the echinus moulding under the scrolls
  parts.push(new THREE.TorusGeometry(rt * 1.02, r * 0.05, 6, 32).rotateX(Math.PI / 2).translate(0, top - 0.02, 0));
  parts.push(new THREE.LatheGeometry([V(0, top), V(rt * 1.04, top), V(rt * 1.18, top + 0.05), V(rt * 1.22, top + 0.1), V(rt * 1.12, top + 0.14), V(0, top + 0.14)], 32));
  // volutes: a scroll at each side, carved on front and back, joined by a cushion (pulvinus)
  const vr = r * 0.42, vy = top + 0.1, vx = r * 1.02;
  const spiral = new THREE.Shape();
  const turns = 2.6, N = 60;
  const sp = (th: number, k: number) => vr * (1 - th / (turns * Math.PI * 2)) * k + vr * 0.12;
  for (let i = 0; i <= N; i++) { const th = (i / N) * turns * Math.PI * 2; const rr = sp(th, 1); const f = i === 0 ? "moveTo" : "lineTo"; spiral[f](Math.cos(th) * rr, Math.sin(th) * rr); }
  for (let i = N; i >= 0; i--) { const th = (i / N) * turns * Math.PI * 2; const rr = sp(th, 0.72); spiral.lineTo(Math.cos(th) * rr, Math.sin(th) * rr); }
  const band = new THREE.ExtrudeGeometry(spiral, { depth: r * 0.06, bevelEnabled: true, bevelThickness: r * 0.02, bevelSize: r * 0.015, bevelSegments: 1, curveSegments: 4 });
  const D = r * 0.95; // half depth of the capital, front to back
  for (const sx of [-1, 1]) {
    // the cushion: a roll running front to back, pinched at its middle
    const cush = new THREE.LatheGeometry([V(0, -D), V(vr * 0.98, -D), V(vr * 0.8, -D * 0.4), V(vr * 0.7, 0), V(vr * 0.8, D * 0.4), V(vr * 0.98, D), V(0, D)], 20).rotateX(Math.PI / 2);
    parts.push(cush.translate(sx * vx, vy, 0));
    for (const sz of [-1, 1]) {
      const b = band.clone();
      if (sx < 0) flipWinding(b.scale(-1, 1, 1)); // a mirror turns faces inside out; turn them back
      if (sz < 0) b.rotateY(Math.PI);
      parts.push(b.translate(sx * vx, vy, sz * D));
      parts.push(new THREE.CylinderGeometry(vr * 0.16, vr * 0.16, r * 0.08, 10).rotateX(Math.PI / 2).translate(sx * vx, vy, sz * (D + r * 0.03)));
    }
  }
  // the channel joining the scrolls across the front and back
  parts.push(new THREE.BoxGeometry(vx * 2, vr * 0.5, D * 2 + r * 0.04).translate(0, vy + vr * 0.72, 0));
  // abacus: a thin moulded slab on top
  parts.push(new THREE.BoxGeometry(r * 2.55, 0.05, r * 2.35).translate(0, top + 0.27, 0));
  parts.push(new THREE.BoxGeometry(r * 2.42, 0.05, r * 2.22).translate(0, top + 0.225, 0));
  const prepared = parts.map((g) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute("uv"); if (!n.attributes.normal) n.computeVertexNormals(); return n; });
  const geo = mergeGeometries(prepared)!;
  // and as it looks from afar: the same outline without the carving
  const plain = [new THREE.BoxGeometry(r * 2.7, 0.12, r * 2.7).translate(0, 0.06, 0), new THREE.LatheGeometry([V(r * 1.32, 0.12), V(r * 1.32, 0.2), V(r * 1.1, 0.27), V(r, y0), V(r * 1.02, y0 + h * 0.35), V(r * 0.95, y0 + h * 0.7), V(rt, top), V(rt * 1.2, top + 0.1)], 16), new THREE.BoxGeometry(vx * 2 + vr * 1.7, vr * 1.8, D * 2).translate(0, vy, 0), new THREE.BoxGeometry(r * 2.5, 0.1, r * 2.3).translate(0, top + 0.25, 0)];
  geo.userData.plain = mergeGeometries(plain.map((g) => { const n = g.toNonIndexed(); n.deleteAttribute("uv"); return n; }))!;
  columnCache.set(key, geo);
  return geo;
}
function column(h = 6.4, r = 0.42) {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(columnGeometry(h, r), marble);
  shaft.userData.column = true;
  g.add(shaft);
  return shadowed(g);
}

type Seg = { ax: number; az: number; bx: number; bz: number; r: number };
type Circ = { x: number; z: number; r: number };
const segs: Seg[] = [];
const circs: Circ[] = [];
const gates: (Seg & { shut: boolean })[] = [];
const dirOf = (a: number) => [Math.sin(a), Math.cos(a)] as const;

/** Solid cores inside walls, seen by the sun only: they stop thin lines of light slipping in where pieces meet. */
const core = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
function makeRotunda(scene: THREE.Scene) {
  const g = new THREE.Group();
  g.userData.area = "rotunda";
  const half = Math.PI / ROT_SIDES;
  const H = ROT_H, T = 0.6;
  const side = 2 * (ROT_R + T) * Math.tan(half) + 0.02; // outer edges meet
  const DOOR = 3.9;
  for (let k = 0; k < ROT_SIDES; k++) {
    const a = k * 2 * half;
    const [sx, sz] = dirOf(a);
    const d = ROT_R + T / 2;
    if (k === 0) {
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(side, H - DOOR, T), wallMat);
      lintel.position.set(sx * d, DOOR + (H - DOOR) / 2, sz * d);
      lintel.rotation.y = a;
      g.add(lintel);
      continue;
    }
    const wall = new THREE.Mesh(new THREE.BoxGeometry(side, H, T), wallMat);
    wall.position.set(sx * d, H / 2, sz * d);
    wall.rotation.y = a;
    const skirting = new THREE.Mesh(new THREE.BoxGeometry(2 * ROT_R * Math.tan(half), 0.18, 0.06), stone);
    skirting.position.set(sx * (ROT_R - 0.03), 0.09, sz * (ROT_R - 0.03));
    skirting.rotation.y = a;
    const lining = new THREE.Mesh(new THREE.BoxGeometry(2 * ROT_R * Math.tan(half), H - 0.35, 0.06), PAINTS.rose);
    lining.position.set(sx * (ROT_R + 0.01), (H - 0.35) / 2 + 0.05, sz * (ROT_R + 0.01)); lining.rotation.y = a;
    g.add(wall, lining, skirting);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(side, H + 1, T / 2), core);
    inner.position.set(sx * d, H / 2 - 0.5, sz * d); inner.rotation.y = a; inner.castShadow = true; inner.visible = false;
    g.add(inner); shadowOnly.push(inner);
    const [ax, az] = dirOf(a - half), [bx, bz] = dirOf(a + half);
    const rr = ROT_R / Math.cos(half) + 0.3;
    segs.push({ ax: ax * rr, az: az * rr, bx: bx * rr, bz: bz * rr, r: 0.45 });
  }
  // outer colonnade
  for (let k = 0; k < ROT_SIDES; k++) {
    const a = (k + 0.5) * 2 * half;
    const [sx, sz] = dirOf(a);
    const c = column(H - 0.8, 0.36);
    c.position.set(sx * COL_R, 0, sz * COL_R); c.rotation.y = a;
    blobAt(c.position, 1.8);
    g.add(c);
    circs.push({ x: sx * COL_R, z: sz * COL_R, r: 0.45 });
  }
  const step = new THREE.Mesh(new THREE.CylinderGeometry(COL_R + 0.9, COL_R + 1.1, 0.14, 64), marble);
  step.position.y = 0.02;
  const entab = new THREE.Mesh(new THREE.CylinderGeometry(COL_R + 0.55, COL_R + 0.55, 0.8, 64, 1, true), marble);
  entab.position.y = H + 0.4; entab.userData.strip = 36;
  const roof = new THREE.Mesh(new THREE.RingGeometry(ROT_R + 0.3, COL_R + 0.6, 64), marble);
  roof.rotation.x = -Math.PI / 2; roof.position.y = H + 0.8;
  const roofUnder = new THREE.Mesh(new THREE.RingGeometry(ROT_R + 0.3, COL_R + 0.6, 64), marble);
  roofUnder.rotation.x = Math.PI / 2; roofUnder.position.y = H;
  const DRUM = 4.4;
  const plasterDS = surfaceDetail(nm("plaster", new THREE.MeshStandardMaterial({ color: 0xf3ece0, roughness: 0.9, side: THREE.DoubleSide })), "plaster");
  // the drum: a thick round wall with sixteen arched openings cut right through it
  const DR = ROT_R + 0.6, DI = ROT_R + 0.2, WW = 1.3, WH = 2.2, WY = H + 1.5;
  const walls = pierced(DI, DR, DRUM, ROT_SIDES, WW, WH, WY - H);
  walls.outer.translate(0, H, 0); walls.inner.translate(0, H, 0);
  g.add(new THREE.Mesh(walls.outer, plasterDS), new THREE.Mesh(walls.inner, wallMat));
  // slim marble pilasters inside, where the walls meet
  for (let k = 1; k <= ROT_SIDES; k++) {
    const a = (k - 0.5) * 2 * half, [sx, sz] = dirOf(a), r = ROT_R / Math.cos(half) - 0.09;
    for (const [w, h, d, y] of [[0.34, H - 0.3, 0.2, (H - 0.3) / 2], [0.46, 0.22, 0.3, 0.11], [0.44, 0.14, 0.28, H - 0.37], [0.52, 0.1, 0.34, H - 0.25]]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), marble);
      pil.position.set(sx * r, y, sz * r); pil.rotation.y = a;
      g.add(pil);
    }
  }
  const V2 = (x: number, y: number) => new THREE.Vector2(x, y), top = H + DRUM;
  // round mouldings; `rows` is the height of the band each gets in the light map, so its light runs round without a join
  const turned = (pts: [number, number][], rows: number) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => V2(x, y)), 96), marble); m.userData.strip = rows; g.add(m); return m; };
  turned([[ROT_R + 0.6, H + 0.02], [ROT_R - 0.2, H + 0.02], [ROT_R - 0.18, H - 0.12], [ROT_R - 0.08, H - 0.2], [ROT_R + 0.35, H - 0.2]], 40); // cornice where the walls meet the drum
  turned([[DI + 0.32, top + 0.02], [DI - 0.16, top + 0.02], [DI - 0.18, top - 0.08], [DI - 0.06, top - 0.14], [DI - 0.04, top - 0.24], [DI + 0.02, top - 0.27]], 34); // and where the drum meets the dome
  // outside: a sill course under the windows and a cornice with dentils where the dome springs
  turned([[DR, H + 1.2], [DR + 0.16, H + 1.22], [DR + 0.18, H + 1.33], [DR + 0.1, H + 1.39], [DR, H + 1.41]], 26);
  turned([[DR, top - 0.42], [DR + 0.1, top - 0.4], [DR + 0.12, top - 0.3], [DR + 0.32, top - 0.22], [DR + 0.36, top - 0.06], [DR + 0.42, top - 0.02], [DR + 0.42, top + 0.06], [DR, top + 0.06]], 40);
  {
    const N = 150, dent = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.13, 0.14), marble, N), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion();
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      m4.compose(new THREE.Vector3(Math.sin(a) * (DR + 0.13), H + DRUM - 0.36, Math.cos(a) * (DR + 0.13)), q4.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), new THREE.Vector3(1, 1, 1));
      dent.setMatrixAt(i, m4);
    }
    g.add(dent);
  }
  // the openings wear moulded marble surrounds with a keystone and sill, pilasters between
  const glowWin = nm("glow", new THREE.MeshBasicMaterial());
  const frameShape = new THREE.Shape();
  {
    const o = 0.17, wo = WW / 2 + o, ho = WH + o;
    frameShape.moveTo(-wo, -0.02); frameShape.lineTo(-wo, ho - wo); frameShape.absarc(0, ho - wo, wo, Math.PI, 0, true); frameShape.lineTo(wo, -0.02); frameShape.lineTo(-wo, -0.02);
    const hole = new THREE.Path(), wi = WW / 2;
    hole.moveTo(-wi, 0); hole.lineTo(wi, 0); hole.lineTo(wi, WH - wi); hole.absarc(0, WH - wi, wi, 0, Math.PI, false); hole.lineTo(-wi, 0);
    frameShape.holes.push(hole);
  }
  const frameGeo = new THREE.ExtrudeGeometry(frameShape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 16 });
  for (let k = 0; k < ROT_SIDES; k++) {
    const a = (k + 0.5) * 2 * half;
    const [sx, sz] = dirOf(a);
    const at = (r: number, y: number, obj: THREE.Object3D, rot = a) => { obj.position.set(sx * r, y, sz * r); obj.rotation.y = rot; g.add(obj); return obj; };
    at(DR - 0.02, WY, new THREE.Mesh(frameGeo, marble));
    at(DR + 0.14, WY + WH + 0.08, new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 0.12), marble)); // keystone
    at(DR + 0.12, WY - 0.06, new THREE.Mesh(new THREE.BoxGeometry(WW + 0.5, 0.1, 0.26), marble)); // sill
    // Blender only: daylight pouring in, never seen in the website
    at(DR - 0.05, WY, new THREE.Mesh(archShape(WW, WH), glowWin), a + Math.PI).visible = false;
    // a pilaster between this window and the next
    const pa = (k + 1) * 2 * half, [px, pz] = dirOf(pa);
    const pil = new THREE.Mesh(new THREE.BoxGeometry(0.42, DRUM - 1.87, 0.12), plasterDS);
    pil.position.set(px * (DR + 0.06), H + 1.41 + (DRUM - 1.87) / 2, pz * (DR + 0.06)); pil.rotation.y = pa; g.add(pil);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.1, 0.18), marble);
    cap.position.set(px * (DR + 0.08), H + DRUM - 0.5, pz * (DR + 0.08)); cap.rotation.y = pa; g.add(cap);
  }
  const domeMat = plasterDS;
  const R = ROT_R + 0.6, OC = 0.2;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 24, 0, Math.PI * 2, OC, Math.PI / 2 - OC), domeMat);
  dome.position.y = H + DRUM;
  // coffered ceiling inside, shrinking toward the oculus as in the old domes
  const cof = canvasTex(256, (c2, S) => {
    c2.fillStyle = "#efe6d4"; c2.fillRect(0, 0, S, S);
    const steps: [number, string][] = [[0.1, "#ddd2bd"], [0.2, "#cfc3ac"], [0.3, "#c3b69e"]];
    for (const [m, col] of steps) { c2.fillStyle = col; c2.fillRect(S * m, S * m, S * (1 - 2 * m), S * (1 - 2 * m)); }
    c2.fillStyle = "#c9a45a"; c2.beginPath(); c2.arc(S / 2, S / 2, S * 0.05, 0, Math.PI * 2); c2.fill(); // a gilt rosette
  });
  cof.wrapS = cof.wrapT = THREE.RepeatWrapping; cof.repeat.set(16, 5); cof.anisotropy = 8;
  const inDome = new THREE.Mesh(new THREE.SphereGeometry(R - 0.13, 64, 24, 0, Math.PI * 2, OC + 0.035, Math.PI / 2 - OC - 0.035),
    nm("coffer", new THREE.MeshStandardMaterial({ map: cof, bumpMap: cof, bumpScale: 4, roughness: 0.7, side: THREE.BackSide })));
  inDome.position.y = H + DRUM;
  inDome.receiveShadow = true; inDome.userData.strip = dome.userData.strip = 100;
  g.add(inDome);
  // inlaid marble floor: rings and rays around the pool
  const inlay = canvasTex(1024, (c2, S) => {
    const cx = S / 2;
    const rings: [number, string][] = [[1, "#e9e0cf"], [0.94, "#b98c78"], [0.9, "#e9e0cf"], [0.62, "#9ea6a8"], [0.58, "#efe7d8"], [0.3, "#b98c78"], [0.27, "#e6dccb"]];
    for (const [r, col] of rings) { c2.fillStyle = col; c2.beginPath(); c2.arc(cx, cx, (S / 2) * r, 0, Math.PI * 2); c2.fill(); }
    // alternating rays between the two outer bands
    for (let i = 0; i < 32; i++) {
      const a0 = (i / 32) * Math.PI * 2, a1 = ((i + 1) / 32) * Math.PI * 2;
      c2.fillStyle = i % 2 ? "#ddd1bd" : "#efe7d8";
      c2.beginPath(); c2.arc(cx, cx, (S / 2) * 0.9, a0, a1); c2.arc(cx, cx, (S / 2) * 0.62, a1, a0, true); c2.closePath(); c2.fill();
    }
    c2.strokeStyle = "rgba(120,100,80,0.35)"; c2.lineWidth = 2;
    for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2; c2.beginPath(); c2.moveTo(cx + Math.cos(a) * S * 0.31, cx + Math.sin(a) * S * 0.31); c2.lineTo(cx + Math.cos(a) * S * 0.45, cx + Math.sin(a) * S * 0.45); c2.stroke(); }
  }, true);
  inlay.anisotropy = 8;
  const floorDisc = new THREE.Mesh(new THREE.CircleGeometry(ROT_R - 0.05, 96), nm("inlay", new THREE.MeshStandardMaterial({ map: inlay, roughness: 0.3, envMapIntensity: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })));
  floorDisc.rotation.x = -Math.PI / 2; floorDisc.position.y = 0.095;
  floorDisc.receiveShadow = true;
  g.add(floorDisc);
  // sixteen ribs rising over the dome, and a little lantern of columns crowning the oculus
  for (let k = 0; k < 16; k++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(R + 0.03, 0.09, 6, 40, Math.PI / 2 - OC), marble);
    rib.position.y = H + DRUM; rib.rotation.y = (k / 16) * Math.PI * 2;
    g.add(rib);
  }
  const LY = H + DRUM + R * Math.cos(OC), LR = R * Math.sin(OC);
  const oculus = new THREE.Group();
  oculus.add(new THREE.Mesh(new THREE.CylinderGeometry(LR + 0.15, LR + 0.25, 0.4, 48, 1, true), marble).translateY(0.1));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2, c = column(1.15, 0.1);
    c.position.set(Math.sin(a) * (LR - 0.15), 0.3, Math.cos(a) * (LR - 0.15)); c.rotation.y = a; oculus.add(c);
  }
  oculus.add(new THREE.Mesh(new THREE.CylinderGeometry(LR + 0.05, LR + 0.05, 0.28, 48), marble).translateY(1.85));
  const cupola = new THREE.Mesh(new THREE.SphereGeometry(LR, 32, 10, 0, Math.PI * 2, 0, Math.PI / 2), plasterDS);
  cupola.position.y = 1.98; oculus.add(cupola);
  oculus.add(new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 10), gold).translateY(1.98 + LR + 0.15));
  oculus.add(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.7, 8), gold).translateY(1.98 + LR + 0.6));
  oculus.position.y = LY - 0.05;
  const rim = new THREE.Mesh(new THREE.LatheGeometry([
    [2.36, 0], [2.36, 0.1], [2.33, 0.13], [2.28, 0.15], [2.25, 0.2], [2.25, 0.3], [2.28, 0.34], [2.34, 0.37], [2.37, 0.41], [2.36, 0.46], [2.31, 0.49], [2.24, 0.5],
    [2.06, 0.5], [2.01, 0.485], [1.98, 0.45], [1.97, 0.4], [1.97, 0.1],
  ].map(([x, y]) => new THREE.Vector2(x, y)), 128), marble);
  rim.userData.strip = 120;
  skip(27);
  const water = domeWater.pool(1.97, 0.34);
  water.position.y = 0.33;
  circs.push({ x: 0, z: 0, r: 2.4 });
  g.add(step, entab, roof, roofUnder, dome, oculus, rim, water);
  scene.add(shadowed(g));
  step.castShadow = water.castShadow = false;
}

function makeFountain(scene: THREE.Scene) {
  const g = new THREE.Group();
  g.userData.area = "court";
  g.position.set(0, 0, HALL_Z);
  blobAt(g.position, 9.5);
  // basin: a plinth, a swelling belly between mouldings and a rolled rim, around sunken water
  const profile = (pts: number[][], seg: number) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
  const roll = (r: number, y: number, k: number, from = -90, to = 90, n = 5) => Array.from({ length: n + 1 }, (_, i) => { const t = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [r + Math.cos(t) * k, y + Math.sin(t) * k]; });
  const basin = new THREE.Mesh(profile([
    [0.01, 0], [3.86, 0], [3.86, 0.1], [3.8, 0.13], ...roll(3.68, 0.18, 0.055), [3.6, 0.25], [3.57, 0.3], [3.6, 0.42], [3.66, 0.52], [3.68, 0.57], [3.64, 0.6], [3.64, 0.63],
    ...roll(3.7, 0.71, 0.07, -80, 100), [3.6, 0.8], [3.28, 0.8], ...roll(3.2, 0.76, 0.04, 90, 180), [3.12, 0.72], [3.06, 0.7], [3.05, 0.15], [0.01, 0.15],
  ], 96), marble);
  // carved upright leaves (gadroons) around a vessel: ripples in its radius between two heights
  const gadroon = (geo: THREE.BufferGeometry, n: number, depth: number, y0: number, y1: number) => {
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), f = Math.sin(Math.PI * Math.min(1, Math.max(0, (y - y0) / (y1 - y0))));
      const k = 1 - depth * Math.sqrt(f) * Math.pow(1 - Math.abs(Math.sin((Math.atan2(p.getX(i), p.getZ(i)) * n) / 2)), 2);
      p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
    }
    geo.computeVertexNormals();
    return geo;
  };
  const LAND = 1.51, water = courtWater.pool(3.06, 0.42, LAND, true); // LAND: where the falling water meets the pool
  water.position.y = 0.58;
  // a baluster stem: square-cut foot, turned rings, a swelling vase
  const stem = new THREE.Mesh(gadroon(profile([
    [0.01, 0.15], [0.72, 0.15], [0.72, 0.62], [0.66, 0.66], ...roll(0.56, 0.72, 0.06), [0.46, 0.8], [0.38, 0.88], ...roll(0.36, 0.94, 0.04), [0.27, 1.0],
    [0.29, 1.08], [0.36, 1.18], [0.4, 1.3], [0.39, 1.42], [0.33, 1.6], [0.26, 1.78], [0.22, 1.92], ...roll(0.24, 1.98, 0.04), [0.2, 2.04], [0.24, 2.14], [0.36, 2.26], [0.5, 2.35], [0.01, 2.35],
  ], 96), 12, 0.09, 1.02, 1.9), marble);
  const bowl = new THREE.Mesh(gadroon(profile([
    [0.01, 2.3], [0.42, 2.31], [0.6, 2.34], [0.8, 2.4], [0.98, 2.49], [1.12, 2.6], [1.2, 2.71], [1.22, 2.76], ...roll(1.24, 2.81, 0.045), [1.2, 2.86], [1.15, 2.84], [1.0, 2.76], [0.01, 2.75],
  ], 144), 24, 0.075, 2.32, 2.76), marble);
  const bowlWater = courtWater.pool(1.17, 0.15, 0.45);
  bowlWater.position.y = 2.83;
  g.add(basin, water, stem, bowl, bowlWater);
  scene.add(shadowed(g));
  water.castShadow = bowlWater.castShadow = false;
  circs.push({ x: 0, z: HALL_Z, r: 3.9 });
  skip(1560);
  // the bowl brims over: two uneven veils that gather into strands and break into drops
  g.add(courtWater.sheet({ n: 46, r0: 1.285, y0: 2.85, vr: 0.3, vy: 0, yEnd: 0.58, wide: 0.027, seed: 1, film: 1 }));
  g.add(courtWater.sheet({ n: 37, r0: 1.28, y0: 2.86, vr: 0.4, vy: 0.05, yEnd: 0.58, wide: 0.019, seed: 2, film: 0.5 }));
  // a jet rises from the bowl, opens at the top and falls back
  const UP = 4.5, rnd = mulberry32(77), many = PHONE ? 0.5 : 1, up = (a: number, b: number) => a + rnd() * (b - a);
  g.add(courtWater.sheet({ n: 5, r0: 0.02, y0: 2.83, vr: 0.12, vy: UP, yEnd: 2.83, wide: 0.02, seed: 3, film: 1 }));
  g.add(courtWater.sheet({ n: 13, r0: 0.03, y0: 2.83, vr: 0.5, vy: UP * 0.97, yEnd: 2.83, wide: 0.012, seed: 4 }));
  const flying = (n: number, make: () => { r: number; y: number; vr: number; vy: number; life: number; size: number }) => Array.from({ length: Math.round(n * many) }, make);
  g.add(courtWater.drops([
    ...flying(420, () => { const vy = UP * up(0.84, 1.03); return { r: up(0, 0.04), y: 2.83, vr: 0.05 + 0.75 * rnd() * rnd(), vy, life: (2 * vy) / 9.8, size: up(0.004, 0.011) }; }),
    // shed by the strands on their way down
    ...flying(260, () => { const vy = up(-0.6, 0.2), y = up(1.9, 2.8); return { r: up(1.28, 1.4), y, vr: up(0.15, 0.5), vy, life: (vy + Math.sqrt(vy * vy + 19.6 * (y - 0.58))) / 9.8, size: up(0.003, 0.008) }; }),
    // thrown up where they land
    ...flying(420, () => { const vy = up(0.5, 1.9) * up(0.6, 1); return { r: LAND + up(-0.1, 0.1), y: 0.59, vr: up(-0.45, 0.6), vy, life: (2 * vy) / 9.8, size: up(0.003, 0.008) }; }),
  ], rnd));
  return (t: number) => { waterTime.value = t; };
}

const POTS: [number, number][] = [-1, 1].flatMap((sx) => [HALL_Z - 9.5, HALL_Z + 9.5, HALL_Z + 12.5].map((z) => [sx * 7.5, z] as [number, number]));
/** The fountain court: laurels in terracotta pots and benches facing the water. */
function makeCourt(scene: THREE.Scene) {
  const g = new THREE.Group();
  g.userData.area = "court";
  // scanned terracotta pots, planted with laurel (see makePlants)
  const potMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.85, 1.0, 1.15), map: scanTex("scan-pot_col", true), normalMap: scanTex("scan-pot_nrm"), roughness: 0.85 });
  const pots = new THREE.InstancedMesh(new THREE.BufferGeometry(), potMat, POTS.length);
  pots.castShadow = pots.receiveShadow = true; pots.frustumCulled = false;
  texWaits.push(loadMeshes("scan-pot").then((m) => { pots.geometry = m.get("r0")!; }));
  const pm = new THREE.Matrix4();
  POTS.forEach(([x, z], i) => { pots.setMatrixAt(i, pm.makeScale(2.2, 1.9, 2.2).setPosition(x, 0.03, z)); circs.push({ x, z, r: 0.75 }); });
  const soil = new THREE.InstancedMesh(new THREE.CircleGeometry(0.42, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2e2118, roughness: 1 }), POTS.length);
  POTS.forEach(([x, z], i) => soil.setMatrixAt(i, pm.makeTranslation(x, 0.6, z)));
  scene.add(pots, soil);
  // benches on the court's long sides, facing the fountain
  for (const sx of [-1, 1]) for (const dz of [-4.5, 4.5]) {
    const x = sx * 8.2, z = HALL_Z + dz;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 2.2), marble); seat.position.set(x, 0.46, z);
    const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.25), stone); l1.position.set(x, 0.21, z - 0.8);
    const l2 = l1.clone(); l2.position.z = z + 0.8;
    g.add(seat, l1, l2);
    segs.push({ ax: x, az: z - 1.1, bx: x, bz: z + 1.1, r: 0.45 });
  }
  scene.add(shadowed(g));
}
/** A little round temple at the end of a walk, looking out over the sky. */
function makeTholos(scene: THREE.Scene, x: number, z: number) {
  const g = new THREE.Group();
  g.userData.area = "outer";
  g.position.set(x, groundH(x, z), z);
  const R = 2.8, N = 8, CH = 3.0;
  const turned = (pts: [number, number][], rows: number, mat: THREE.Material = marble) => {
    const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 72), mat);
    m.userData.strip = rows; g.add(m); return m;
  };
  // three low steps with rounded nosings, and a floor inlaid with a darker ring
  const steps: [number, number][] = [];
  [[R + 1.45, -0.02], [R + 1.12, 0.14], [R + 0.8, 0.3]].forEach(([r, y]) => steps.push([r, y - 0.2], [r, y - 0.03], [r - 0.012, y - 0.009], [r - 0.035, y]));
  turned([...steps, [R - 0.6, 0.3], [0.01, 0.3]], 90);
  const inlaid = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.72, 64).rotateX(-Math.PI / 2).translate(0, 0.306, 0), stone);
  g.add(inlaid);
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const c = column(CH, 0.24); c.position.set(Math.cos(a) * R, 0.3, Math.sin(a) * R); c.rotation.y = Math.PI / 2 - a; g.add(c);
    circs.push({ x: x + Math.cos(a) * R, z: z + Math.sin(a) * R, r: 0.35 });
  }
  // the ring the columns carry: a stepped architrave, a plain frieze, dentils and a cornice; then down the inside
  const top = 0.3 + CH + 0.62, ro = R + 0.4, ri = R - 0.34;
  turned([[ri, top], [ro - 0.06, top], [ro - 0.06, top + 0.1], [ro - 0.03, top + 0.11], [ro - 0.03, top + 0.22], [ro + 0.03, top + 0.25], [ro + 0.03, top + 0.29], [ro - 0.03, top + 0.31], [ro - 0.03, top + 0.52],
    [ro + 0.05, top + 0.55], [ro + 0.06, top + 0.64], [ro + 0.24, top + 0.68], [ro + 0.27, top + 0.74], [ro + 0.27, top + 0.8], [ro + 0.33, top + 0.86], [ro + 0.3, top + 0.9], [ro - 0.1, top + 0.94]], 80);
  turned([[ri + 0.06, top + 0.8], [ri - 0.1, top + 0.78], [ri - 0.12, top + 0.7], [ri, top + 0.6], [ri, top]], 40);
  const dent = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.1, 0.12), marble, 64), dm = new THREE.Matrix4();
  for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2; dent.setMatrixAt(i, dm.makeRotationY(a).setPosition(Math.sin(a) * (ro + 0.08), top + 0.59, Math.cos(a) * (ro + 0.08))); }
  g.add(dent);
  // the dome, ribbed outside and plain within, under a gilded finial on a turned foot
  const dy = top + 0.9, dr = ro - 0.08;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(dr, 64, 20, 0, Math.PI * 2, 0, Math.PI / 2), whitewash); dome.position.y = dy; dome.userData.strip = 70;
  const under = new THREE.Mesh(new THREE.SphereGeometry(dr - 0.16, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), nm("lining", new THREE.MeshStandardMaterial({ color: 0xdfe6ee, roughness: 0.9, side: THREE.BackSide }))); under.position.y = dy; under.userData.strip = 60;
  g.add(dome, under);
  for (let k = 0; k < N; k++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(dr + 0.005, 0.05, 6, 32, Math.PI / 2 - 0.12), marble);
    rib.position.y = dy; rib.rotation.y = ((k + 0.5) / N) * Math.PI * 2; g.add(rib);
  }
  turned([[0.5, dy + dr - 0.06], [0.46, dy + dr + 0.05], [0.26, dy + dr + 0.1], [0.16, dy + dr + 0.2], [0.14, dy + dr + 0.32], [0.01, dy + dr + 0.33]], 20);
  const fin = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), gold); fin.position.y = dy + dr + 0.48; g.add(fin);
  // a bench looking out to the sky
  const out = Math.sign(x);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 2.2), marble); seat.position.set(out * 0.9, 0.76, 0);
  for (const e of [-0.8, 0.8]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.25), stone); l.position.set(out * 0.9, 0.51, e); g.add(l); }
  g.add(seat);
  scene.add(shadowed(g));
  blobAt(new THREE.Vector3(x, groundH(x, z), z), 9);
}

/** A bench on each lookout, facing back across the bay to the island. */
function makeLookouts(scene: THREE.Scene) {
  for (const l of LOOKOUTS) {
    const g = new THREE.Group(), turn = Math.atan2(-l.x, -l.z), y = groundH(l.x, l.z), bx = l.x - Math.sin(turn) * 1.6, bz = l.z - Math.cos(turn) * 1.6;
    g.position.set(bx, y, bz); g.rotation.y = turn; g.userData.area = "outer";
    g.add(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.62), marble).translateY(0.48));
    for (const e of [-0.85, 0.85]) g.add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.5), stone).translateY(0.21).translateX(e));
    scene.add(shadowed(g));
    const c = Math.cos(turn), n = Math.sin(turn);
    segs.push({ ax: bx - c * 1.1, az: bz + n * 1.1, bx: bx + c * 1.1, bz: bz - n * 1.1, r: 0.4 });
  }
}

/** Terracotta roof: rows of barrel tiles running down the slope, each course lapping the one below. */
const roofCache = new Map<string, THREE.CanvasTexture>();
function roofTiles(ru: number, rv: number, height = false) {
  const key = `${height}`;
  let base = roofCache.get(key);
  if (!base) {
    base = canvasTex(256, (g, S) => {
      const rr = mulberry32(height ? 77 : 77);
      const cols = 4, rows = 2, cw = S / cols, rh = S / rows;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const tone = 0.85 + rr() * 0.3, x0 = r * rh, y0 = c * cw;
        for (let y = 0; y < cw; y++) {
          const across = Math.sin((y / cw) * Math.PI); // barrel profile
          for (let x = 0; x < rh; x += 4) {
            const along = x / rh; // darker under the lap of the next course
            const lap = Math.min(1, along * 6);
            const l = height ? across * 200 * lap + 30 : (60 + 140 * across) * (0.55 + 0.45 * lap) * tone;
            g.fillStyle = height ? `rgb(${l | 0},${l | 0},${l | 0})` : `rgb(${Math.min(255, l * 1.55) | 0},${(l * 0.72) | 0},${(l * 0.48) | 0})`;
            g.fillRect(x0 + x, y0 + y, 4, 1);
          }
        }
      }
    });
    if (height) base.colorSpace = THREE.NoColorSpace;
    base.wrapS = base.wrapT = THREE.RepeatWrapping;
    roofCache.set(key, base);
  }
  const t = base.clone();
  t.repeat.set(ru, rv);
  t.needsUpdate = true;
  return t;
}
const whitewash = surfaceDetail(nm("whitewash", new THREE.MeshStandardMaterial({ color: 0xf6f2ea, roughness: 0.95 })), "plaster");
function archShape(w: number, h: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, Math.PI, 0, true); s.lineTo(w / 2, 0); s.lineTo(-w / 2, 0);
  return new THREE.ShapeGeometry(s, 16);
}
/** A whitewashed domed chapel on a ledge in the cliffs, after Ari's painting. */
type Hole = [centre: number, sill: number, width: number, height: number];
/** A wall `w` wide and `h` high with arched openings cut through. */
function wallWith(w: number, h: number, thick: number, holes: Hole[]) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
  for (const [x, y, ow, oh] of holes) { const p = new THREE.Path(), r = ow / 2; p.moveTo(x - r, y); p.lineTo(x - r, y + oh - r); p.absarc(x, y + oh - r, r, Math.PI, 0, true); p.lineTo(x + r, y); p.closePath(); s.holes.push(p); }
  return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 20 });
}
/** A slab with an arched opening, or an arched band when `band` is set. */
function arched(w: number, h: number, depth: number, ow: number, oh: number, band = 0) {
  const s = new THREE.Shape();
  if (band) { const bw = ow / 2 + band; s.moveTo(-bw, 0); s.lineTo(-bw, oh - ow / 2); s.absarc(0, oh - ow / 2, bw, Math.PI, 0, true); s.lineTo(bw, 0); }
  else { s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h); s.lineTo(w / 2, h); s.lineTo(w / 2, 0); }
  s.lineTo(ow / 2, 0); s.lineTo(ow / 2, oh - ow / 2); s.absarc(0, oh - ow / 2, ow / 2, 0, Math.PI, false); s.lineTo(-ow / 2, 0); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 20 });
}
/** Is a point inside the chapel's walls, or inside its drum and dome? As a test for the shader. */
function chapelIndoors() {
  const f = (n: number) => n.toFixed(3), p = `(vRoom - vec3(${f(CHAPEL.x)}, ${f(CHAPEL.h)}, ${f(CHAPEL.z)}))`;
  return `(${p}.y > 0.29 && (${p}.y < 4.0 ? max(abs(${p}.x), abs(${p}.z)) < 3.45 : length(vec3(${p}.xz, max(${p}.y - 5.12, 0.0))) < 2.92))`;
}
function makeChapel(scene: THREE.Scene, work: Work | null, hang: Hang) {
  const g = new THREE.Group();
  g.userData.area = "outer";
  g.position.set(CHAPEL.x, CHAPEL.h, CHAPEL.z);
  const blue = nm("blue", new THREE.MeshStandardMaterial({ color: 0x4a6f8c, roughness: 0.6, side: THREE.DoubleSide }));
  const dark = nm("dark", new THREE.MeshStandardMaterial({ color: 0x2a2c3c, roughness: 0.3 }));
  const day = nm("glow", new THREE.MeshBasicMaterial()); // Blender only: daylight coming in at the windows
  const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rot = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = rot; g.add(m); return m; };
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const turned = (pts: [number, number][], rows: number, mat: THREE.Material = whitewash) => { const m = put(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 72), mat, 0, 0, 0); m.userData.strip = rows; return m; };
  const T = 0.35, IN = 3.5 - T, FLOOR = 0.3;
  const wall = (w: number, h: number, holes: Hole[]) => wallWith(w, h, T, holes);
  // four walls on a low plinth, a projecting roof band and a parapet
  put(wall(7, 4, [[0, FLOOR, 1.4, 2.2], [-2.55, 1.5, 0.7, 1.2], [2.55, 1.5, 0.7, 1.2]]), whitewash, 0, 0, IN);
  put(wall(7, 4, []), whitewash, 0, 0, -3.5);
  for (const e of [-1, 1]) put(wall(2 * IN + 0.4, 4, [[-1.7, 1.5, 0.7, 1.2], [1.7, 1.5, 0.7, 1.2]]), whitewash, e > 0 ? IN : -IN, 0, 0, (e * Math.PI) / 2);
  put(box(7.3, 0.26, 7.3), stone, 0, 0.13, 0);
  const tiles = canvasTex(256, (c, S) => {
    // cement tiles as in the island chapels: cream and blue stars, four to a picture
    c.fillStyle = "#e6ddc8"; c.fillRect(0, 0, S, S);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      const x = (i + 0.5) * S / 2, y = (j + 0.5) * S / 2, r = S * 0.2;
      c.fillStyle = "#6f8ba0"; c.beginPath(); for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, q = k % 2 ? r * 0.45 : r; c.lineTo(x + Math.sin(a) * q, y + Math.cos(a) * q); } c.fill();
      c.fillStyle = "#c9a45a"; c.beginPath(); c.arc(x, y, r * 0.2, 0, 7); c.fill();
      c.fillStyle = "#a9654a"; for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { c.beginPath(); c.arc((i + u) * S / 2, (j + v) * S / 2, r * 0.32, 0, 7); c.fill(); }
      c.strokeStyle = "rgba(90,80,65,0.5)"; c.lineWidth = 2; c.strokeRect(i * S / 2, j * S / 2, S / 2, S / 2);
    }
  });
  tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(9, 9); tiles.anisotropy = 8;
  put(new THREE.PlaneGeometry(2 * IN, 2 * IN).rotateX(-Math.PI / 2), nm("tiles", new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.45 })), 0, FLOOR, 0);
  put(box(1.4, 0.04, T), stone, 0, FLOOR - 0.02, 3.5 - T / 2); // threshold
  // the roof is a square with a round opening under the drum
  const roof = new THREE.Shape(); roof.moveTo(-3.68, -3.68); roof.lineTo(3.68, -3.68); roof.lineTo(3.68, 3.68); roof.lineTo(-3.68, 3.68); roof.closePath();
  const eye = new THREE.Path(); eye.absarc(0, 0, 2.8, 0, Math.PI * 2, true); roof.holes.push(eye);
  const lid = new THREE.ExtrudeGeometry(roof, { depth: 0.16, bevelEnabled: false, curveSegments: 72 }).rotateX(-Math.PI / 2);
  put(lid, whitewash, 0, 3.9, 0);
  for (const e of [-1, 1]) { put(box(7.1, 0.34, 0.26), whitewash, 0, 4.19, e * 3.42); put(box(0.26, 0.34, 6.58), whitewash, e * 3.42, 4.19, 0); }
  // the drum, with eight arched windows cut through, a cornice, and the dome: white outside, a starry blue within
  const drum = pierced(2.8, 3.04, 1.08, 8, 0.44, 0.7, 0.18);
  for (const d of [drum.outer, drum.inner]) put(d, whitewash, 0, 4.05, 0);
  turned([[3.04, 4.94], [3.14, 4.98], [3.18, 5.08], [3.12, 5.14], [2.98, 5.15]], 24);
  turned([[2.95, 5.14], [2.7, 5.14], [2.68, 5.08], [2.76, 5.03], [2.81, 4.98]], 24);
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) / 8) * Math.PI * 2, sx = Math.sin(a), sz = Math.cos(a);
    put(arched(0, 0, 0.08, 0.44, 0.7, 0.08), whitewash, sx * 3.0, 4.23, sz * 3.0, a);
    put(archShape(0.44, 0.7), day, sx * 3.0, 4.23, sz * 3.0, a + Math.PI).visible = false;
  }
  const dome = put(new THREE.SphereGeometry(2.98, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2), whitewash, 0, 5.12, 0); dome.userData.strip = 80;
  const night = canvasTex(1024, (c, S) => {
    c.fillStyle = "#2f5f93"; c.fillRect(0, 0, S, S);
    const r = mulberry32(7);
    c.fillStyle = "#e9c874";
    for (let row = 1; row < 9; row++) { // stars in rings, fewer towards the crown, stretched to look even on the dome
      const v = row / 9.5, n = Math.max(5, Math.round(30 * Math.sin((v * Math.PI) / 2)));
      for (let i = 0; i < n; i++) {
        const x = ((i + (row % 2) / 2) / n) * S, y = v * S, q = 13 + r() * 5, wide = 0.24 / Math.sin((v * Math.PI) / 2);
        c.save(); c.translate(x, y); c.scale(wide, 1); c.beginPath(); for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, m = k % 2 ? q * 0.4 : q; c.lineTo(Math.sin(a) * m, Math.cos(a) * m); } c.fill(); c.restore();
      }
    }
  });
  night.anisotropy = 8;
  put(new THREE.SphereGeometry(2.86, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2), nm("stars", new THREE.MeshStandardMaterial({ map: night, roughness: 0.85, side: THREE.BackSide })), 0, 5.12, 0).userData.strip = 90;
  turned([[0.5, 8.02], [0.42, 8.13], [0.2, 8.18], [0.12, 8.3], [0.01, 8.32]], 14);
  put(new THREE.SphereGeometry(0.16, 24, 16), gold, 0, 8.45, 0);
  // barrel-vaulted porch, open in front, with the door set back in its shade
  put(arched(3.4, 2.5, 0.35, 1.9, 2.9 - 0.75), whitewash, 0, 0, 5.35);
  for (const e of [-1, 1]) put(box(0.35, 2.5, 1.85), whitewash, e * 1.525, 1.25, 4.425);
  const vault = put(new THREE.CylinderGeometry(1.7, 1.7, 2.2, 40, 1, false, -Math.PI / 2, Math.PI), whitewash, 0, 2.5, 4.6); vault.rotation.x = -Math.PI / 2;
  put(box(3.0, 0.1, 1.85), whitewash, 0, 2.6, 4.425); // the porch ceiling
  put(new THREE.TorusGeometry(1.7, 0.07, 8, 40, Math.PI), whitewash, 0, 2.5, 5.7);
  put(box(3.54, 0.12, 0.1), whitewash, 0, 2.5, 5.7); // a moulding where the vault springs from the walls
  for (const e of [-1, 1]) put(box(0.1, 0.12, 2.2), whitewash, e * 1.7, 2.5, 4.6);
  put(arched(0, 0, 0.12, 1.4, 2.2, 0.13), stone, 0, FLOOR, 3.48);
  // the door stands open, its two leaves folded back into the room
  for (const e of [-1, 1]) {
    const leaf = new THREE.Shape(); leaf.moveTo(0, 0); leaf.lineTo(-e * 0.69, 0); leaf.lineTo(-e * 0.69, 2.2); leaf.absarc(-e * 0.7, 1.5, 0.7, Math.PI / 2, e > 0 ? 0 : Math.PI, e > 0); leaf.closePath();
    const d = new THREE.Group(); d.position.set(e * 0.7, FLOOR + 0.02, IN - 0.03); d.rotation.y = -e * 1.75;
    d.add(new THREE.Mesh(new THREE.ExtrudeGeometry(leaf, { depth: 0.05, bevelEnabled: false, curveSegments: 16 }), blue));
    for (const y of [0.35, 1.3]) d.add(new THREE.Mesh(box(0.6, 0.09, 0.08), blue).translateX(-e * 0.35).translateY(y).translateZ(0.025));
    d.add(new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), gold).translateX(-e * 0.6).translateY(1.0).translateZ(0.075));
    g.add(d);
  }
  put(box(2.6, 0.12, 0.45), stone, 0, 0.06, 5.95); put(box(3.0, 0.12, 2.0), stone, 0, 0.06, 4.6);
  // windows with blue shutters
  const win = (x: number, z: number, rot: number) => {
    const w = new THREE.Group(); w.position.set(x, 1.5, z); w.rotation.y = rot;
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, a: number, b: number, c: number) => { const m = new THREE.Mesh(geo, mat); m.position.set(a, b, c); w.add(m); };
    const sun = new THREE.Mesh(archShape(0.7, 1.2), day); sun.rotation.y = Math.PI; sun.position.z = -0.03; sun.visible = false; w.add(sun);
    add(box(0.03, 1.15, 0.03), blue, 0, 0.58, -0.17); add(box(0.68, 0.03, 0.03), blue, 0, 0.6, -0.17);
    add(box(0.8, 0.05, 0.14), stone, 0, -0.02, -T - 0.03);
    add(arched(0, 0, 0.09, 0.7, 1.2, 0.09), whitewash, 0, 0, 0);
    add(box(1.0, 0.08, 0.2), stone, 0, -0.04, 0.08);
    for (const e of [-1, 1]) { add(box(0.36, 0.9, 0.05), blue, e * 0.65, 0.47, 0.03); for (let k = 0; k < 6; k++) add(box(0.28, 0.03, 0.03), blue, e * 0.65, 0.14 + k * 0.13, 0.06); }
    g.add(w);
  };
  for (const e of [-1, 1]) { win(e * 2.55, 3.5, 0); win(e * 3.5, -1.7, e * Math.PI / 2); win(e * 3.5, 1.7, e * Math.PI / 2); }
  // a bell gable on the corner, with a real opening and a bronze bell hung in it
  put(arched(1.5, 1.55, 0.42, 0.72, 1.12), whitewash, 2.6, 4.3, 3.0);
  const peak = new THREE.Shape(); peak.moveTo(-0.84, 0); peak.lineTo(0.84, 0); peak.lineTo(0, 0.55); peak.closePath();
  put(new THREE.ExtrudeGeometry(peak, { depth: 0.52, bevelEnabled: false }), whitewash, 2.6, 5.85, 2.95);
  put(box(0.74, 0.05, 0.06), dark, 2.6, 5.12, 3.21);
  put(new THREE.LatheGeometry([[0.01, 0.42], [0.09, 0.4], [0.12, 0.3], [0.14, 0.14], [0.21, 0.02], [0.2, 0]].reverse().map(([a, b]) => new THREE.Vector2(a, b)), 32), gold, 2.6, 4.68, 3.21);
  // inside: one painting in an arched recess, and a bench along each side
  put(arched(3.3, 3.2, 0.14, 2.5, 2.95), whitewash, 0, FLOOR, -IN);
  put(box(3.5, 0.09, 0.24), stone, 0, FLOOR + 3.22, -IN + 0.1);
  for (const e of [-1, 1]) {
    put(box(0.5, 0.09, 4.2), stone, e * (IN - 0.27), FLOOR + 0.45, -0.4);
    for (const z of [-2.2, -0.4, 1.4]) put(box(0.42, 0.42, 0.22), whitewash, e * (IN - 0.27), FLOOR + 0.2, z);
  }
  scene.add(shadowed(g));
  // solid cores for the sun only: without them thin lines of light slip through where walls and roof meet
  const block = (geo: THREE.BufferGeometry, x: number, y: number, z: number) => { const m = put(geo, core, x, y, z); m.castShadow = true; m.visible = false; shadowOnly.push(m); };
  for (const e of [-1, 1]) {
    block(box(7, 1.06, 0.3), 0, 3.53, e * 3.34); block(box(0.3, 1.06, 7), e * 3.34, 3.53, 0);
    for (const f of [-1, 1]) block(box(0.3, 4, 0.3), e * 3.34, 2, f * 3.34);
  }
  block(lid, 0, 3.92, 0);
  if (work) hang(work, g, 0, FLOOR + 1.55, -IN + 0.02, 0);
  const wallTo = (ax: number, az: number, bx: number, bz: number, r = 0.2) => segs.push({ ax: CHAPEL.x + ax, az: CHAPEL.z + az, bx: CHAPEL.x + bx, bz: CHAPEL.z + bz, r });
  const M = 3.5 - T / 2;
  wallTo(-M, -M, M, -M);
  for (const e of [-1, 1]) { wallTo(e * M, -M, e * M, M); wallTo(e * M, M, e * 1.02, M); wallTo(e * 1.53, M, e * 1.53, 5.55); wallTo(e * 2.88, -2.5, e * 2.88, 1.7, 0.25); }
}

/* ---------- gallery halls: colonnaded, gabled, top-lit ---------- */
/** Oak laid in a herringbone, waxed to a low shine. */
let hallFloorCache: THREE.MeshStandardMaterial | null = null;
function hallFloorMat(w: number, l: number) {
  if (hallFloorCache) return hallFloorCache;
  const t = canvasTex(1024, (g, S) => {
    // blocks 1 by 4 units, laid in an L that repeats every 8 units both ways
    const N = 16, u = S / N, r = mulberry32(12), nz = tileNoise(31, 64);
    const block = (x: number, y: number, w2: number, h2: number, tone: number, warm: number) => {
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        g.fillStyle = `rgb(${168 * tone + warm},${118 * tone},${72 * tone})`; g.fillRect(x * u + ox, y * u + oy, w2 * u, h2 * u);
        g.strokeStyle = "rgba(52,30,14,0.75)"; g.lineWidth = 2; g.strokeRect(x * u + ox, y * u + oy, w2 * u, h2 * u);
      }
    };
    for (let k = 0; k < N; k++) for (let m = 0; m < N / 8; m++) {
      block((k + m * 8) % N, k, 4, 1, 0.82 + r() * 0.3, r() * 12);
      block((k + m * 8 + 7) % N, k, 1, 4, 0.82 + r() * 0.3, r() * 12);
    }
    const img = g.getImageData(0, 0, S, S); // the grain
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = (j * S + i) * 4, v = 0.9 + 0.2 * nz(i / S, j / S, 32, 3); img.data[k] *= v; img.data[k + 1] *= v; img.data[k + 2] *= v; }
    g.putImageData(img, 0, 0);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(w / 2, l / 2);
  t.anisotropy = 8;
  hallFloorCache = nm("hallfloor", new THREE.MeshStandardMaterial({ map: t, roughness: 0.38, envMapIntensity: 0.4 }));
  return hallFloorCache;
}
/** The colours of the hall rooms, in order from the door. Deep and a little earthy, so the paintings carry the light. */
const paint = (name: string, color: number) => surfaceDetail(nm(name, new THREE.MeshStandardMaterial({ color, roughness: 0.92 })), "plaster");
const PAINTS = { red: paint("paintred", 0x9c5c4c), green: paint("paintgreen", 0x66796b), blue: paint("paintblue", 0x526b83), ochre: paint("paintochre", 0xb9966a), rose: paint("paintrose", 0xc48a6c) };
const ROOMS = { e: [PAINTS.red, PAINTS.green, PAINTS.blue], w: [PAINTS.ochre, PAINTS.green, PAINTS.red] };
type Hang = (w: Work, parent: THREE.Object3D, x: number, y: number, z: number, rotY: number) => void;
function makeHall(scene: THREE.Scene, side: 1 | -1, plan: HallPlan<Work>, hang: Hang, fancy: boolean) {
  const L = HALL_IN, W = HALL_W, H = HALL_H, T = 0.5, DOOR = 3.8, DOORH = 4.5;
  const g = new THREE.Group();
  g.userData.area = side > 0 ? "hall-e" : "hall-w";
  g.position.set(side * HALL_X, 0, HALL_Z);
  g.rotation.y = side * Math.PI / 2; // local +z points away from the rotunda
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m;
  };
  // floor, walls, ceiling
  const floor = add(new THREE.PlaneGeometry(W, L + 0.5), hallFloorMat(W, L + 0.5), 0, 0.32, L / 2);
  floor.rotation.x = -Math.PI / 2;
  add(new THREE.BoxGeometry(T, H, L), wallMat, -(W + T) / 2, H / 2, L / 2); // the walls meet edge to edge, never overlapping
  add(new THREE.BoxGeometry(T, H, L), wallMat, (W + T) / 2, H / 2, L / 2);
  const pier = (W - DOOR) / 2;
  add(new THREE.BoxGeometry(pier + T, H, T), wallMat, -(DOOR / 2 + (pier + T) / 2), H / 2, -T / 2);
  add(new THREE.BoxGeometry(pier + T, H, T), wallMat, DOOR / 2 + (pier + T) / 2, H / 2, -T / 2);
  add(new THREE.BoxGeometry(DOOR, H - DOORH, T), wallMat, 0, DOORH + (H - DOORH) / 2, -T / 2);
  // three rooms in a row, joined by arches on one line; the last arch, a little larger, opens onto the terrace and the sky
  const N = 3, X = 0.5, F = 0.32, LINE = 0.03, CEIL = 4.9, AW = 2.8, AH = 3.7, OW = 3.6, OH = 3.85, RL0 = HALL_ROOM, EYE_W = 3.4;
  const lights: THREE.Mesh[] = [], skyMat = nm("skylight", new THREE.MeshBasicMaterial({ color: new THREE.Color(0xf2f6ff).multiplyScalar(1.7) }));
  for (let k = 0; k < N; k++) {
    const z0 = k * (RL0 + X), z1 = z0 + RL0, zc = (z0 + z1) / 2, color = ROOMS[side > 0 ? "e" : "w"][k], top = CEIL - 0.42;
    // painted walls up to a picture rail, white above
    for (const sx of [-1, 1]) {
      add(new THREE.BoxGeometry(0.06, top - F, RL0), color, sx * (W / 2), F + (top - F) / 2, zc);
      add(new THREE.BoxGeometry(0.12, 0.24, RL0), marble, sx * (W / 2 - 0.05), F + 0.12, zc); // skirting
      add(new THREE.BoxGeometry(0.1, 0.07, RL0), marble, sx * (W / 2 - 0.05), top, zc); // rail
      add(new THREE.BoxGeometry(0.3, 0.12, RL0), marble, sx * (W / 2 - 0.15), CEIL - 0.06, zc); // cornice, in two steps
      add(new THREE.BoxGeometry(0.16, 0.12, RL0), marble, sx * (W / 2 - 0.08), CEIL - 0.18, zc);
    }
    for (const [z, open, h] of [[z0, k ? AW : DOOR, k ? AH + F : DOORH], [z1, k < N - 1 ? AW : OW, (k < N - 1 ? AH : OH) + F]] as const) {
      const inn = z === z0 ? 1 : -1, pw = (W - open - 0.5) / 2;
      for (const sx of [-1, 1]) {
        const x = sx * (W / 2 - pw / 2);
        if (k === 0 && inn > 0) add(new THREE.BoxGeometry(pw, top - F, 0.06), color, x, F + (top - F) / 2, z);
        add(new THREE.BoxGeometry(pw, 0.24, 0.12), marble, x, F + 0.12, z + inn * 0.05);
      }
      if (k === 0 && inn > 0 && h + 0.25 < top) add(new THREE.BoxGeometry(open + 0.5, top - h - 0.25, 0.06), color, 0, (top + h + 0.25) / 2, z);
      if (k > 0 || inn < 0) add(wallWith(W, top - F, LINE, [[0, 0.001, open + 0.4, h - F + 0.2]]), color, 0, F, inn > 0 ? z : z - LINE); // cut to the arch
      add(new THREE.BoxGeometry(W - 0.2, 0.07, 0.1), marble, 0, top, z + inn * 0.05);
      add(new THREE.BoxGeometry(W - 0.3, 0.12, 0.3), marble, 0, CEIL - 0.06, z + inn * 0.15);
      add(new THREE.BoxGeometry(W - 0.2, 0.12, 0.16), marble, 0, CEIL - 0.18, z + inn * 0.08);
    }
    // the wall to the next room or to the terrace, with its arch
    {
      const last = k === N - 1, aw = last ? OW : AW, ah = last ? OH : AH;
      add(wallWith(last ? W + 2 * T : W, last ? H : H - 0.02, X, [[0, F - 0.06, aw, ah + 0.06]]), wallMat, 0, 0, z1);
      add(new THREE.BoxGeometry(aw + 0.02, 0.05, X + 0.16), marble, 0, F - 0.005, z1 + X / 2); // a stone sill between the two floors
      for (const [z, turn] of [[z1, Math.PI], [z1 + X, 0]] as const) { const b = add(arched(0, 0, 0.09, aw, ah, 0.25), marble, 0, F, z); b.rotation.y = turn; }
    }
    // a ceiling with a square lantern over the middle of the room
    const e = EYE_W / 2;
    for (const sx of [-1, 1]) {
      add(new THREE.BoxGeometry(W / 2 - e, 0.2, RL0), wallMat, sx * (e + (W / 2 - e) / 2), CEIL + 0.1, zc);
      add(new THREE.BoxGeometry(EYE_W, 0.2, RL0 / 2 - e), wallMat, 0, CEIL + 0.1, zc + sx * (e + (RL0 / 2 - e) / 2));
      add(new THREE.BoxGeometry(0.14, 1.0, EYE_W + 0.28), wallMat, sx * (e + 0.07), CEIL + 0.68, zc);
      add(new THREE.BoxGeometry(EYE_W, 1.0, 0.14), wallMat, 0, CEIL + 0.68, zc + sx * (e + 0.07));
      add(new THREE.BoxGeometry(0.07, 0.16, EYE_W), marble, sx * e / 3, CEIL + 1.02, zc); // glazing bars
      add(new THREE.BoxGeometry(EYE_W, 0.16, 0.07), marble, 0, CEIL + 1.02, zc + sx * e / 3);
      add(new THREE.BoxGeometry(0.12, 0.1, EYE_W + 0.24), marble, sx * (e + 0.0), CEIL - 0.04, zc); // a moulding round the opening
      add(new THREE.BoxGeometry(EYE_W, 0.1, 0.12), marble, 0, CEIL - 0.04, zc + sx * e);
    }
    const glass = add(new THREE.PlaneGeometry(EYE_W, EYE_W), skyMat, 0, CEIL + 1.12, zc);
    glass.rotation.x = Math.PI / 2; lights.push(glass);
    // benches to either side of the way through, in every other room
    if (k % 2) for (const sx of [-1, 1]) {
      add(new THREE.BoxGeometry(0.6, 0.1, 2.0), marble, sx * 1.95, F + 0.46, zc);
      for (const q of [-0.7, 0.7]) add(new THREE.BoxGeometry(0.44, 0.42, 0.26), stone, sx * 1.95, F + 0.21, zc + q);
    }
  }
  // gabled roof over hall and portico
  const PORCH = 4.8;
  const RL = L + PORCH + 0.8, rz = (L - PORCH + 0.4) / 2;
  const eave = W / 2 + T + 0.7, rise = 2.3;
  const slope = Math.hypot(eave, rise);
  const ang = Math.atan2(rise, eave);
  // scanned clay roof tiles; the scan's tile courses run down its height, so turn it to run down the slope
  const rt = (n: string, color = false) => { const t = scanTex(n, color).clone(); t.repeat.set(slope / 2.5, RL / 2.5); t.rotation = Math.PI / 2; t.needsUpdate = true; return t; };
  const roofMat = nm("roof", new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, map: rt("clay_roof_tiles_02_col", true), normalMap: rt("clay_roof_tiles_02_nrm"), roughnessMap: rt("clay_roof_tiles_02_rgh") }));
  const r1 = add(new THREE.BoxGeometry(slope, 0.25, RL), roofMat, -eave / 2, H + 0.45 + rise / 2, rz); r1.rotation.z = ang;
  const r2 = add(new THREE.BoxGeometry(slope, 0.25, RL), roofMat, eave / 2, H + 0.45 + rise / 2, rz); r2.rotation.z = -ang;
  add(new THREE.BoxGeometry(1.0, 0.7, RL), marble, -(W / 2 + T), H + 0.2, rz); // entablature along each side
  add(new THREE.BoxGeometry(1.0, 0.7, RL), marble, W / 2 + T, H + 0.2, rz);
  add(new THREE.BoxGeometry(W + 2 * T + 1.0, 0.7, 1.0), marble, 0, H + 0.2, L + 0.3);
  // a stone plinth and string course around the outside
  for (const sx of [-1, 1]) {
    add(new THREE.BoxGeometry(0.14, 0.7, L + T), stone, sx * (W / 2 + T + 0.07), 0.35, L / 2);
    add(new THREE.BoxGeometry(0.2, 0.08, L + T), marble, sx * (W / 2 + T + 0.1), 0.74, L / 2);
  }
  for (const sx of [-1, 1]) { // and to either side of the way out
    const w = (W + 2 * T - OW - 0.5) / 2, x = sx * (W / 2 + T - w / 2);
    add(new THREE.BoxGeometry(w, 0.7, 0.1), stone, x, 0.35, L + T + 0.05); add(new THREE.BoxGeometry(w, 0.08, 0.16), marble, x, 0.74, L + T + 0.08);
  }
  // pilasters along the outside walls
  for (let z = 2; z < L - 1.5; z += 4) for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.25, H - 0.2, 0.7), marble, sx * (W / 2 + T + 0.12), (H - 0.2) / 2, z);
  // broader pilasters over the corners, where the walls join
  for (const sx of [-1, 1]) for (const z of [-T / 2, L + T / 2]) add(new THREE.BoxGeometry(0.16, H - 0.2, T + 0.4), marble, sx * (W / 2 + T + 0.07), (H - 0.2) / 2, z);
  // ---- the entrance: a temple front on a podium, columns between two antae ----
  const FW = W + 2 * T + 0.6; // front width
  const FZ = -PORCH; // front of the podium
  const podium = add(new THREE.BoxGeometry(FW, 0.32, PORCH + 0.3), marble, 0, 0.16, FZ / 2 + 0.15);
  podium.receiveShadow = true;
  for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(FW + 0.9 - i * 0.3, 0.107, 0.42), marble, 0, 0.0535 + i * 0.107, FZ - 1.05 + i * 0.35);
  // antae: the side walls run forward to frame the porch
  for (const sx of [-1, 1]) {
    add(new THREE.BoxGeometry(T, H - 1.27, PORCH - 0.7 - T), wallMat, sx * (W + T) / 2, 0.32 + (H - 1.27) / 2, -(PORCH - 0.7 + T) / 2);
    add(new THREE.BoxGeometry(T + 0.06, 0.82, PORCH - 1.0 - T), marble, sx * (W + T) / 2, H - 0.95 + 0.41, -(PORCH - 1.0 + T) / 2); // the beam above it, up to the roof
    add(new THREE.BoxGeometry(T + 0.16, H - 1.27, 0.5), marble, sx * (W + T) / 2, 0.32 + (H - 1.27) / 2, -(PORCH - 0.7) + 0.2);
  }
  // six columns on the podium
  const cols = 6;
  const colX = (i: number) => -FW / 2 + 0.55 + (i / (cols - 1)) * (FW - 1.1);
  for (let i = 0; i < cols; i++) {
    const c = column(H - 0.95 - 0.32 - 0.62, 0.34);
    c.position.set(colX(i), 0.32, FZ + 0.55);
    g.add(c);
  }
  // entablature: architrave, a frieze with a meander band, and a projecting cornice
  const key = canvasTex(256, (c2, S) => {
    c2.fillStyle = "#efe7d8"; c2.fillRect(0, 0, S, S);
    c2.strokeStyle = "#a89a80"; c2.lineWidth = 7; c2.lineCap = "square";
    const u = S / 4, y0 = S * 0.3, hh = S * 0.4;
    for (let k = 0; k < 4; k++) {
      const x = k * u;
      c2.beginPath();
      c2.moveTo(x, y0 + hh); c2.lineTo(x + u * 0.75, y0 + hh); c2.lineTo(x + u * 0.75, y0); c2.lineTo(x + u * 0.2, y0);
      c2.lineTo(x + u * 0.2, y0 + hh * 0.65); c2.lineTo(x + u * 0.5, y0 + hh * 0.65); c2.lineTo(x + u * 0.5, y0 + hh * 0.35);
      c2.stroke();
      c2.beginPath(); c2.moveTo(x + u * 0.75, y0 + hh); c2.lineTo(x + u, y0 + hh); c2.stroke();
    }
    c2.fillStyle = "#a89a80"; c2.fillRect(0, S * 0.12, S, 5); c2.fillRect(0, S * 0.84, S, 5);
  });
  key.wrapS = THREE.RepeatWrapping; key.repeat.set(FW / 2.2, 1);
  const friezeMat = nm("frieze", new THREE.MeshStandardMaterial({ map: key, roughness: 0.6 }));
  const parts: [number, number, number, THREE.Material][] = [
    [H - 0.95, 0.45, 0.9, marble], // architrave
    [H - 0.5, 0.55, 0.8, friezeMat], // frieze
    [H + 0.05, 0.12, 1.1, marble], // bed moulding
    [H + 0.17, 0.3, 1.3, marble], // cornice
  ];
  for (const [y0, hgt, dep, m] of parts) add(new THREE.BoxGeometry(FW + 0.2 + (dep - 0.8), hgt, dep), m, 0, y0 + hgt / 2, FZ + 0.55);
  // the far end, in hall-ends.ts
  makeHallEnd(g, side, { scene, fancy, mats: { marble, stone, gold, whitewash, wall: wallMat, rock: rockMat }, nm, scan: (n, c) => scanTex(n, c), shadowed, segs, circs, sun: SUN_DIR, dice: mulberry32, homeGround: groundH, arched, column, frieze: friezeMat, pool: (r, depth) => eastWater.pool(r, depth) });
  // coffered porch ceiling, so no roof timbers show from below
  add(new THREE.BoxGeometry(FW - 0.2, 0.18, PORCH - 0.2), marble, 0, H - 0.95 + 0.1, FZ / 2 + 0.1);
  for (let z = FZ + 1.2; z < -0.4; z += 1.1) add(new THREE.BoxGeometry(FW - 0.3, 0.16, 0.14), stone, 0, H - 0.95 - 0.06, z);
  // pediment: a recessed tympanum framed by raking cornices
  const tri = new THREE.Shape();
  tri.moveTo(-eave, 0); tri.lineTo(eave, 0); tri.lineTo(0, rise); tri.lineTo(-eave, 0);
  add(new THREE.ExtrudeGeometry(tri, { depth: 0.6, bevelEnabled: false }), marble, 0, H + 0.47, FZ + 0.4);
  const back = add(new THREE.ExtrudeGeometry(tri, { depth: 0.5, bevelEnabled: false }), marble, 0, H + 0.5, L + 0.2);
  void back;
  for (const sx of [-1, 1]) { const rk = add(new THREE.BoxGeometry(slope + 0.6, 0.26, 0.5), marble, sx * eave / 2, H + 0.5 + rise / 2 + 0.1, L + 0.7); rk.rotation.z = -sx * ang; }
  const boss = add(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 32), gold, 0, H + 0.5 + rise * 0.36, L + 0.74); boss.rotation.x = Math.PI / 2;
  for (const sx of [-1, 1]) {
    const rk = add(new THREE.BoxGeometry(slope + 0.6, 0.26, 0.6), marble, sx * eave / 2, H + 0.5 + rise / 2 + 0.1, FZ + 0.3);
    rk.rotation.z = -sx * ang;
  }
  const disc = add(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 32), gold, 0, H + 0.5 + rise * 0.36, FZ + 0.38);
  disc.rotation.x = Math.PI / 2;
  // the doorway: moulded jambs and lintel under a projecting hood on consoles
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.4, DOORH - 0.32, 0.22), marble, sx * (DOOR / 2 + 0.2), 0.32 + (DOORH - 0.32) / 2, -T - 0.05);
  add(new THREE.BoxGeometry(DOOR + 0.8, 0.4, 0.24), marble, 0, DOORH + 0.2, -T - 0.05);
  add(new THREE.BoxGeometry(DOOR + 1.3, 0.16, 0.5), marble, 0, DOORH + 0.48, -T - 0.12);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.22, 0.5, 0.36), marble, sx * (DOOR / 2 + 0.45), DOORH + 0.12, -T - 0.12);
  add(new THREE.BoxGeometry(W + 2 * T + 0.5, 0.3, L + 0.9), marble, 0, 0.15, L / 2 + 0.2).material = stone; // plinth course outside the walls
  scene.add(shadowed(g));
  for (const l of lights) l.castShadow = false;
  // Paintings, as planned in lib/hang.ts, hung to a common centre line
  const at = (w: Work) => F + mid(w.h), pierX = (open: number) => (W + open + 0.5) / 4;
  plan.ahead.forEach((w, i) => { const k = Math.floor(i / 2); if (w && k < N) hang(w, g, (i % 2 ? 1 : -1) * pierX(k < N - 1 ? AW : OW), at(w), k * (RL0 + X) + RL0 - LINE, Math.PI); });
  plan.behind.forEach((w, i) => { const k = Math.floor(i / 2); if (w && k < N - 1) hang(w, g, (i % 2 ? 1 : -1) * pierX(AW), at(w), (k + 1) * (RL0 + X) + LINE, 0); });
  // on the side walls the order runs from the door inwards; lib/wall.ts places them, for the desk as well
  for (const { room, side: sx, group, set } of plan.walls) for (const { w, x, y } of hangWall(set, group).spots) hang(w, g, sx * (W / 2 - LINE), F + y, room * (RL0 + X) + RL0 / 2 + x, -sx * Math.PI / 2);
  // colliders, in world space
  const wp = (x: number, z: number) => new THREE.Vector3(x, 0, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y).add(g.position);
  const seg = (ax: number, az: number, bx: number, bz: number, r = 0.35) => {
    const A = wp(ax, az), B = wp(bx, bz);
    segs.push({ ax: A.x, az: A.z, bx: B.x, bz: B.z, r });
  };
  seg(-(W + T) / 2, -(PORCH - 0.5), -(W + T) / 2, L + T);
  seg((W + T) / 2, -(PORCH - 0.5), (W + T) / 2, L + T);
  for (const sx of [-1, 1]) {
    seg(sx * (W + T) / 2, L + T / 2, sx * (OW / 2 + 0.3), L + T / 2, 0.3);
  }
  seg(-(W + T) / 2, -T / 2, -DOOR / 2, -T / 2);
  seg(DOOR / 2, -T / 2, (W + T) / 2, -T / 2);
  for (let k = 0; k < N; k++) {
    const z1 = k * (RL0 + X) + RL0, zc = z1 - RL0 / 2;
    if (k < N - 1) for (const sx of [-1, 1]) seg(sx * (W + T) / 2, z1 + X / 2, sx * (AW / 2 + 0.3), z1 + X / 2, 0.3);
    if (k % 2) for (const sx of [-1, 1]) seg(sx * 1.95, zc - 0.9, sx * 1.95, zc + 0.9, 0.35);
  }
  for (let i = 0; i < cols; i++) {
    const c = wp(colX(i), FZ + 0.55);
    circs.push({ x: c.x, z: c.z, r: 0.45 });
  }
}

/* ---------- golden sandstone crags, boulders, floating peaks ---------- */
/** Tileable fractal value noise on the unit square (period 1). */
function tileNoise(seed: number, G = 32) {
  const rr = mulberry32(seed);
  const grid = new Float32Array(G * G).map(() => rr());
  const vn = (x: number, y: number, P: number) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const at = (i: number, j: number) => grid[(((j % P) + P) % P) * G + (((i % P) + P) % P)];
    return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v;
  };
  return (x: number, y: number, f0 = 4, oct = 4) => {
    let f = 0, a = 0.5, fr = f0;
    for (let o = 0; o < oct && fr <= G; o++) { f += a * vn(x * fr, y * fr, fr); fr *= 2; a *= 0.5; }
    return f;
  };
}
const rockMat = surfaceDetail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), "rock");
/** Towers of sandstone in clusters along the rim, leaving the walks and the views across the bays open. */
function makeCrags(scene: THREE.Scene, detail: number) {
  const arcs: [number, number, number][] = [[0.3, 0.62, 2], [1.12, 1.3, 1], [2.2, 2.45, 2], [2.62, 2.98, 3], [3.36, 3.62, 2], [3.75, 4.2, 4], [4.66, 4.9, 2], [5.85, 6.05, 1]];
  let seed = 100;
  for (const [a0, a1, n] of arcs) for (let i = 0; i < n; i++) {
    const a = a0 + (a1 - a0) * ((i + rand() * 0.8) / n), h = 10 + rand() * 19, rb = 3.4 + rand() * 3.2;
    let r = 48; while (r < 84 && edge(Math.sin(a) * r, Math.cos(a) * r) > rb * 0.9) r += 0.5;
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    if ([-1, 0, 1].some((u) => [-1, 0, 1].some((v) => isPath(x + u * (rb + 0.6), z + v * (rb + 0.6))))) continue;
    const m = new THREE.Mesh(tower(h, rb, seed++, detail), rockMat);
    m.position.set(x, groundH(x, z) - 1.2, z);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    circs.push({ x, z, r: rb * 0.95 });
  }
}
/** Any spot in the square around the island. */
const somewhere = () => [(rand() * 2 - 1) * REACH, (rand() * 2 - 1) * REACH] as const;
function makeBoulders(scene: THREE.Scene) {
  const ms: THREE.Matrix4[] = [], cs: THREE.Color[] = [];
  for (let i = 0; i < 9000 && ms.length < 150; i++) {
    const [x, z] = somewhere();
    if (Math.hypot(x, z) < 20 || edge(x, z) < 2.5 || isPath(x, z) || inHall(x, z, 2)) continue;
    const big = rand() < 0.15, s = big ? 0.9 + rand() * 1.0 : 0.2 + rand() * 0.5;
    const y = groundH(x, z);
    if (Math.abs(x) < 9 && z > 36) { rand(); rand(); rand(); rand(); continue; } // keep the avenue clear
    ms.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y - s * 0.12, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((rand() - 0.5) * 0.3, rand() * 6.28, (rand() - 0.5) * 0.3)), new THREE.Vector3(s, s, s)));
    cs.push(new THREE.Color(1.35, 1.35, 1.35).multiplyScalar(0.9 + rand() * 0.35)); // the scans are dark, damp rock; ours sits in the sun
    if (linkEdge(x, z) < 0.5 || bridgeEdge(x, z) > -0.4) { ms[ms.length - 1].elements[13] -= 4; continue; } // in the way of a bridge: laid under the turf
    if (big) { circs.push({ x, z, r: s * 1.1 }); blobAt(new THREE.Vector3(x, y, z), s * 3.4); }
  }
  PLANTED.rock = ms;
  texWaits.push(setBoulders(scene, ms, cs));
}
/** Stones and flowers, too small to make out from across the clouds: drawn only from their own land and close to it. */
const small: { o: THREE.Object3D; on: Ground }[] = [];
/** Three scanned boulders, each scaled to about two units across, take turns at these places. */
function setBoulders(scene: THREE.Scene, ms: THREE.Matrix4[], cs: THREE.Color[], on: Ground = HOME_GROUND) {
  const size = [1.35, 1.6, 1.0];
  return loadMeshes("scan-rocks").then((geos) => {
    for (let k = 0; k < 3; k++) {
      const mine = ms.map((_, i) => i).filter((i) => i % 3 === k);
      const im = new THREE.InstancedMesh(geos.get(`r${k}`)!.scale(size[k], size[k], size[k]), new THREE.MeshStandardMaterial({ map: scanTex(`scan-r${k}_col`, true), normalMap: scanTex(`scan-r${k}_nrm`), roughness: 0.95 }), mine.length);
      mine.forEach((i, j) => { im.setMatrixAt(j, ms[i]); im.setColorAt(j, cs[i]); });
      im.castShadow = im.receiveShadow = true; im.name = "stones";
      const o = inSquares(im, 32, (s) => (PHONE ? (s > 0.8 ? 110 : 14 + s * 40) : s > 0.8 ? Infinity : 40 + s * 90)); scene.add(o); small.push({ o, on }); // a scan is about two units across; a phone keeps to those close by
    }
  });
}

const foliageTime = { value: 0 };
function randomDir() {
  const u = rand() * 2 - 1, t = rand() * Math.PI * 2, r = Math.sqrt(1 - u * u);
  return new THREE.Vector3(r * Math.cos(t), u, r * Math.sin(t));
}
function leafTexture() {
  const t = canvasTex(512, (g, s) => {
    const rr = mulberry32(21);
    for (let i = 0; i < 1100; i++) {
      const a = rr() * Math.PI * 2, d = Math.sqrt(rr()) * s * 0.45;
      const x = s / 2 + Math.cos(a) * d, y = s / 2 + Math.sin(a) * d;
      const l = 55 + rr() * 45;
      g.save(); g.translate(x, y); g.rotate(rr() * Math.PI * 2);
      g.fillStyle = `hsl(${85 + rr() * 30}, ${35 + rr() * 25}%, ${l}%)`;
      g.beginPath(); g.ellipse(0, 0, 9 + rr() * 8, 4 + rr() * 3, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  });
  return t;
}
function grassTexture() {
  return canvasTex(256, (g, s) => {
    const rr = mulberry32(5);
    for (let i = 0; i < 90; i++) {
      const x = s * 0.08 + rr() * s * 0.84, h = s * (0.45 + rr() * 0.5), lean = (rr() - 0.5) * s * 0.25;
      const gr = g.createLinearGradient(0, s, 0, s - h);
      gr.addColorStop(0, `hsl(${95 + rr() * 15}, 40%, 22%)`);
      gr.addColorStop(1, `hsl(${70 + rr() * 25}, 50%, ${55 + rr() * 15}%)`);
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(x - 3, s); g.quadraticCurveTo(x + lean * 0.3, s - h * 0.6, x + lean, s - h); g.lineTo(x + 3, s); g.fill();
    }
  });
}
/** Leaves and grass: alpha-cut cards, lit from both sides the same way, with a little wind. */
function foliageMaterial(map: THREE.Texture, sway = 0.05, edgeFade = false) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 });
  m.customProgramCacheKey = () => "foliage" + (edgeFade ? "-fade" : "");
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = foliageTime;
    if (edgeFade) {
      // a card seen edge-on gives itself away as a flat sheet: let it fade out and its neighbours fill in
      sh.vertexShader = "attribute vec3 cardN; varying float vEdge;\n" + sh.vertexShader.replace("#include <worldpos_vertex>", `#include <worldpos_vertex>
        {
          #ifdef USE_INSTANCING
            mat4 im4 = modelMatrix * instanceMatrix;
          #else
            mat4 im4 = modelMatrix;
          #endif
          vec3 wn = normalize(mat3(im4) * cardN);
          vec3 vd = normalize(cameraPosition - (im4 * vec4(transformed, 1.0)).xyz);
          vEdge = smoothstep(0.12, 0.4, abs(dot(wn, vd)));
        }`);
      sh.fragmentShader = "varying float vEdge;\n" + sh.fragmentShader.replace("#include <alphatest_fragment>", "diffuseColor.a *= vEdge;\n#include <alphatest_fragment>");
    }
    sh.vertexShader = "uniform float uTime;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = instanceMatrix[3].xyz;
      #else
        vec3 ip = vec3(0.0);
      #endif
      float w = sin(uTime * 1.4 + ip.x * 0.31 + ip.z * 0.23 + position.y * 0.6) + 0.5 * sin(uTime * 2.7 + position.x * 2.0);
      transformed.xz += w * ${sway.toFixed(3)} * max(position.y, 0.0) * vec2(1.0, 0.6);`);
    sh.fragmentShader = sh.fragmentShader.replace("float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;", "float faceDirection = 1.0;")
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
      {
        // sunlight shining through thin leaves: a warm glow when the sun is behind the foliage
        float back = max(dot(normalize(-vViewPosition), directionalLights[0].direction), 0.0);
        reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * vec3(1.0, 1.08, 0.55) * (0.07 + 0.45 * pow(back, 4.0));
      }
      #endif`);
  };
  return m;
}
/** Merge n square cards, each sampled with an outward normal, into one geometry. */
function cardCloud(n: number, sample: () => { p: THREE.Vector3; n: THREE.Vector3 }, min: number, max: number) {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const { p, n: nrm } = sample();
    const size = min + rand() * (max - min);
    const g = new THREE.PlaneGeometry(size, size);
    g.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 6.28, rand() * 6.28, rand() * 6.28)));
    g.translate(p.x, p.y, p.z);
    const nn = g.attributes.normal as THREE.BufferAttribute;
    for (let k = 0; k < nn.count; k++) nn.setXYZ(k, nrm.x, nrm.y, nrm.z);
    parts.push(g);
  }
  return mergeGeometries(parts)!;
}
const blobs: THREE.Matrix4[] = [];
function blobAt(m: THREE.Matrix4 | THREE.Vector3, size: number, sz?: number) {
  const p = m instanceof THREE.Vector3 ? m : new THREE.Vector3().setFromMatrixPosition(m);
  blobs.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x, groundH(p.x, p.z) + 0.03, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), new THREE.Vector3(size, sz ?? size, 1)));
}
function makeBlobs(scene: THREE.Scene) {
  const tex = canvasTex(128, (g, s) => {
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, "rgba(0,0,0,0.75)"); r.addColorStop(0.5, "rgba(0,0,0,0.35)"); r.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = r; g.fillRect(0, 0, s, s);
  });
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.6, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), blobs.length);
  blobs.forEach((m, i) => im.setMatrixAt(i, m));
  im.renderOrder = 1;
  scene.add(im);
}
type Height = (x: number, z: number) => number;
/** Flagstones laid over every walk, court and plaza, in running bond. */
function makePaving(scene: THREE.Scene) {
  const R_PLAZA = COL_R + 2.3, R_THOLOS = 5.25, R_CHAPEL = 7, rounds = [{ x: 0, z: 0, r: R_PLAZA }, { ...CHAPEL, r: R_CHAPEL }, ...[-1, 1].map((e) => ({ x: e * THOLOS.x, z: THOLOS.z, r: R_THOLOS })), ...LOOKOUTS];
  const { SW, SD, ms, cs, cut, lay, round } = makeMason(groundH, rand, (x, z) => inCourt(x, z) || inHall(x, z, 0.4), rounds.map((c) => roundEdge(c)));
  round(0, 0, COL_R + 1.05, R_PLAZA);
  for (const sx of [-1, 1]) round(sx * THOLOS.x, THOLOS.z, 4.05, R_THOLOS);
  round(CHAPEL.x, CHAPEL.z, 0.4, R_CHAPEL);
  for (const l of LOOKOUTS) round(l.x, l.z, 0, l.r);
  /** A walk laid in courses across its own line: every other course begins and ends with a half stone, so both edges run true. */
  const laid: Edge[] = []; // walks already down: a later one is cut to them where they meet, so that no stone lies on another
  const walk = (at: (u: number) => [number, number], u0: number, u1: number, half: number) => {
    const n = Math.round((2 * half) / SW), w = (2 * half) / n, du = Math.sign(u1 - u0) * 0.02, line: [number, number][] = [], others = laid.slice();
    let [px, pz] = at(u0), run = SD / 2, row = 0, last = NaN; const before: Edge[] = [];
    let end = null as { x: number; z: number; h: number } | null;
    for (let u = u0; (u1 - u) * du > 0; u += du) {
      const [x, z] = at(u), [ax, az] = at(u + du);
      run += Math.hypot(x - px, z - pz); px = x; pz = z; if (line.length === 0 || Math.hypot(x - line[line.length - 1][0], z - line[line.length - 1][1]) > 0.5) line.push([x, z]);
      if (run < SD) continue;
      run -= SD;
      const h = Math.atan2(ax - x, az - z), bend = Number.isNaN(last) ? 0 : Math.atan2(Math.sin(h - last), Math.cos(h - last)) / SD; last = h; // the turn since the last course, the short way round
      const cells = row++ % 2 ? [w / 2, ...Array(n - 1).fill(w), w / 2] : Array(n).fill(w);
      let o = -half;
      for (const c of cells) {
        const m = o + c / 2, sx = x + Math.cos(h) * m, sz = z - Math.sin(h) * m; o += c;
        if (inCourt(sx, sz) || inHall(sx, sz, 0.4)) continue;
        lay(sx, sz, h, c, SD * (1 + bend * -m), 0.006, rounds.some((l) => Math.hypot(sx - l.x, sz - l.z) < l.r - 0.1), [...before, ...others]); // courses fan out around a bend
      }
      before.unshift(courseEdge(x, z, h, SD, bend)); before.length = Math.min(before.length, 3); // where a sharp bend would lay the next course over the last ones, it is cut back to them
      end = { x, z, h };
    }
    // where it stops just short of a round, more courses, cut to the curve, until none of the ground shows
    const l = end && rounds.find((c) => { const d = Math.hypot(end!.x - c.x, end!.z - c.z) - c.r; return d > -0.6 && d < 2.6; });
    if (end && l) for (let k = 1; k < 7; k++) {
      const x = end.x + Math.sin(end.h) * SD * k, z = end.z + Math.cos(end.h) * SD * k, cells = row++ % 2 ? [w / 2, ...Array(n - 1).fill(w), w / 2] : Array(n).fill(w); let o = -half;
      for (const c of cells) { const m = o + c / 2; o += c; const sx = x + Math.cos(end.h) * m, sz = z - Math.sin(end.h) * m; if (Math.hypot(sx - l.x, sz - l.z) > l.r - 0.7 && !inCourt(sx, sz) && !inHall(sx, sz, 0.4)) lay(sx, sz, end.h, c, SD, 0.006, true, others); }
    }
    laid.push(besideEdge(line, half));
  };
  walk((u) => [0, u], HALL_Z + 12, 60, 1.9);
  walk((u) => [windX(u), u], -COL_R, -52, 1.7);
  for (const sx of [-1, 1]) walk((u) => [sx * u, walkZ(u)], COL_R, THOLOS.x - 2, 1.6);
  for (const w of HEADLAND_WALKS) walk((u) => { const i = Math.min(w.length - 2, Math.max(0, Math.floor(u * 4))), t = u * 4 - i; return [w[i][0] + (w[i + 1][0] - w[i][0]) * t, w[i][1] + (w[i + 1][1] - w[i][1]) * t]; }, 0, (w.length - 2) / 4, WALK_HALF);
  // the fountain court: laid with large limestone slabs (a photo scan), on a surface that follows the ground
  {
    const [x0, x1, z0, z1] = COURT;
    const nx = 44, nz = 56, geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-Math.PI / 2);
    const pp = geo.attributes.position as THREE.BufferAttribute, uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pp.count; i++) {
      const x = pp.getX(i) + (x0 + x1) / 2, z = pp.getZ(i) + (z0 + z1) / 2;
      pp.setXYZ(i, x, groundH(x, z) + 0.035, z);
      uv.setXY(i, x / 2.4, z / 2.4);
    }
    geo.computeVertexNormals();
    const mat = nm("slabs", new THREE.MeshStandardMaterial({ color: 0xe9e6ea, roughness: 1, map: scanTex("marble_01_col", true), normalMap: scanTex("marble_01_nrm"), roughnessMap: scanTex("marble_01_rgh"), normalScale: new THREE.Vector2(1.5, 1.5) }));
    const court = new THREE.Mesh(geo, mat);
    court.receiveShadow = true;
    court.userData.area = "court";
    scene.add(court);
  }
  scene.add(...pavingMeshes(ms, cs, cut));
}
let grainCache: THREE.Texture | null = null;
/** What a mason has laid, as meshes: cut wedges in one piece, squared stones as instances. */
function pavingMeshes(ms: THREE.Matrix4[], cs: THREE.Color[], cut: { pos: number[]; nor: number[]; uv: number[]; col: number[] }, on: Ground = HOME_GROUND) {
  const grain = grainCache ??= canvasTex(128, (g, S) => {
    const nz = tileNoise(91, 64);
    const img = g.createImageData(S, S);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const v = 215 + 40 * nz(i / S, j / S, 8, 4);
      const k = (j * S + i) * 4; img.data[k] = img.data[k + 1] = img.data[k + 2] = Math.min(255, v); img.data[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
  const flag = (vertexColors: boolean) => groundLit(surfaceDetail(new THREE.MeshStandardMaterial({ roughness: 0.9, map: grain, vertexColors }), "plaster"), on);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  const wedges = new THREE.BufferGeometry();
  for (const [name, list, size] of [["position", cut.pos, 3], ["normal", cut.nor, 3], ["uv", cut.uv, 2], ["color", cut.col, 3]] as const) wedges.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  const rounds = new THREE.Mesh(wedges, flag(true)); rounds.receiveShadow = true;
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.06, 1), flag(false), ms.length);
  ms.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, cs[i]); });
  im.receiveShadow = true;
  return [rounds, im];
}
/** Wind for real-geometry plants: tips sway, roots stay put. */
function swayMaterial(m: THREE.MeshStandardMaterial, amount: number, heightRef: number) {
  m.customProgramCacheKey = () => `sway${amount}`;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = foliageTime;
    sh.vertexShader = "uniform float uTime;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      vec3 ip = instanceMatrix[3].xyz;
      float k = clamp(position.y / ${heightRef.toFixed(2)}, 0.0, 1.0); k *= k;
      float w = sin(uTime * 1.6 + ip.x * 0.35 + ip.z * 0.27) + 0.4 * sin(uTime * 3.1 + ip.x * 1.3 - ip.z * 0.9);
      transformed.xz += w * ${amount.toFixed(3)} * k * vec2(1.0, 0.55);`);
    sh.fragmentShader = sh.fragmentShader.replace("float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;", "float faceDirection = 1.0;");
  };
  return m;
}
/** A clump of individual curved blades, dark at the root and sunlit at the tip. */
function grassClump(blades: number, SEG = 4) {
  const rr = mulberry32(21);
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
  const C = (r: number, g: number, b: number) => new THREE.Color().setRGB(r, g, b);
  for (let b = 0; b < blades; b++) {
    const a = rr() * Math.PI * 2, d = Math.sqrt(rr()) * 0.32;
    const bx = Math.cos(a) * d, bz = Math.sin(a) * d;
    const kind = rr();
    const seed = kind > 0.93, dry = !seed && kind > 0.8;
    // fresh blades vary from blue-green to yellow-green; some are dry straw; a few are seed stalks
    const tip = seed ? C(0.62, 0.55, 0.32) : dry ? C(0.66, 0.6, 0.36).multiplyScalar(0.85 + rr() * 0.3)
      : C(0.3 + rr() * 0.16, 0.46 + rr() * 0.12, 0.14 + rr() * 0.06).multiplyScalar(0.8 + rr() * 0.4);
    const root = dry ? C(0.3, 0.28, 0.14) : C(0.06, 0.12, 0.03);
    const h = seed ? 0.5 + rr() * 0.25 : 0.1 + rr() ** 1.6 * 0.46, w = seed ? 0.004 : 0.006 + rr() * 0.008;
    const face = a + Math.PI / 2 + (rr() - 0.5) * 0.8, fx = Math.cos(face), fz = Math.sin(face); // width across the lean
    const lean = seed ? 0.1 + rr() * 0.15 : 0.12 + rr() * 0.5, lx = Math.cos(a), lz = Math.sin(a); // bends outward
    const droop = seed ? 0 : h > 0.38 ? 0.5 + rr() * 0.6 : 0.1; // long blades arch over
    const nx = Math.cos(a) * 0.6, nz = Math.sin(a) * 0.6;
    const base = pos.length / 3;
    const P = (t: number) => {
      const off = lean * h * t * t;
      return [bx + lx * off, h * t * (1 - droop * 0.35 * t * t), bz + lz * off];
    };
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG, [cx, y, cz] = P(t), ww = w * (1 - t * 0.8) * (seed ? 1 : Math.min(1, 0.6 + t * 2));
      for (const sgn of [-1, 1]) {
        pos.push(cx + fx * ww * sgn, y, cz + fz * ww * sgn);
        nor.push(nx * (0.3 + t), 1, nz * (0.3 + t));
        const c = root.clone().lerp(tip, Math.min(1, t * 1.3));
        col.push(c.r, c.g, c.b);
      }
      if (i < SEG) { const k = base + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    // pointed tip (or a little seed head)
    const k = base + SEG * 2, [tx, ty, tz] = P(1.08);
    if (seed) {
      const hb = pos.length / 3;
      for (const [u, v] of [[-1, 0], [1, 0], [0, 1]] as const) {
        pos.push(tx + fx * u * 0.012, ty + v * 0.07, tz + fz * u * 0.012); nor.push(nx, 1, nz); col.push(0.7, 0.62, 0.38);
      }
      idx.push(k, k + 1, hb, hb, hb + 1, hb + 2);
    } else {
      pos.push(tx, ty, tz); nor.push(nx, 1, nz);
      col.push(tip.r * 1.05, tip.g * 1.05, tip.b * 1.05);
      idx.push(k, k + 1, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.normalizeNormals();
  return g;
}
/**
 * Meadow grass in 8 m tiles. Each tile's clumps are shuffled, so drawing only the first part of the list
 * thins it evenly: full density close by, a sparse scatter far away.
 */
type Field = {
  on: Ground; rnd: () => number; reach: number; edge: Height; height: Height;
  /** No grass here: paving, floors, crags. */
  bare: (x: number, z: number) => boolean;
  /** How tall, as a share of the usual. */
  tall: Height;
  /** Beyond this many metres none of it is drawn. */
  gone: number;
  tint?: (x: number, z: number, c: THREE.Color) => void;
};
const HOME_FIELD: Field = {
  on: HOME_GROUND, rnd: rand, reach: REACH, edge, height: groundH, gone: PHONE ? 45 : Infinity, // a phone leaves out the blades far off; the turf's colour carries the meadow
  bare: (x, z) => Math.hypot(x, z) < COL_R + 2 || isPath(x, z) || linkEdge(x, z) < 0.05 || underBridge(x, z) || underEnd(x, z) || inHall(x, z, -1) || circs.some((cc) => cc.r > 2 && Math.hypot(cc.x - x, cc.z - z) < cc.r * 0.9),
  // cropped short around the lookouts, so nothing stands in front of the view
  tall: (x, z) => LOOKOUTS.reduce((k, l) => Math.min(k, 0.22 + 0.78 * smooth(8, 15, Math.hypot(x - l.x, z - l.z))), 1),
};
const G = { q: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3(), sc: new THREE.Vector3() };
/** One clump's place, size and colour. */
function dressGrass(field: Field, x: number, z: number, rnd: () => number, m: THREE.Matrix4, c: THREE.Color) {
  const s = 0.7 + rnd() * 0.7, y = field.height(x, z);
  m.compose(G.v.set(x, y - 0.02, z), G.q.setFromEuler(G.e.set(0, rnd() * 6.28, 0)), G.sc.set(s, s * (0.75 + rnd() * 0.5) * field.tall(x, z), s));
  const patch = 0.5 + 0.5 * Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2) * Math.cos(z * 0.13 - x * 0.05);
  const dry = Math.max(0, Math.min(1, y * 0.08 + patch * 0.5 - 0.15 + (rnd() - 0.5) * 0.12)), lush = 0.9 + rnd() * 0.15;
  c.setRGB((0.92 + dry * 0.38) * lush, (1.0 - dry * 0.06) * lush, (0.8 - dry * 0.3) * lush); field.tint?.(x, z, c);
}
/** Sown a tile at a time, so that a second field can grow while the visitor walks about. */
function* sowGrass(scene: THREE.Scene, perM2: number, blades: number, near: number, field = HOME_FIELD): Generator<void, (cam: THREE.Vector3) => void> {
  const { on, rnd, edge, height } = field;
  const geo = grassClump(blades, PHONE ? 2 : 4); // a phone: two joints to a blade, not four
  const mat = groundLit(swayMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }), 0.09, 0.6), on);
  const TILE = 10, R = field.reach;
  const tiles: { im: THREE.InstancedMesh; x: number; z: number; n: number }[] = [];
  const m = new THREE.Matrix4(), c = new THREE.Color();
  for (let tx = on.x - R; tx < on.x + R; tx += TILE) for (let tz = on.z - R; tz < on.z + R; tz += TILE) {
    const want = Math.round(TILE * TILE * perM2);
    if (edge(tx + TILE / 2, tz + TILE / 2) < -TILE) continue;
    const pts: [number, number][] = [];
    for (let i = 0; i < want; i++) {
      const x = tx + rnd() * TILE, z = tz + rnd() * TILE;
      if (edge(x, z) < 0.15 || field.bare(x, z)) continue;
      pts.push([x, z]);
    }
    if (!pts.length) continue;
    const im = new THREE.InstancedMesh(geo, mat, pts.length);
    pts.forEach(([x, z], i) => {
      dressGrass(field, x, z, rnd, m, c);
      im.setMatrixAt(i, m);
      im.setColorAt(i, c);
    });
    im.computeBoundingSphere();
    im.receiveShadow = true;
    scene.add(im);
    tiles.push({ im, x: tx + TILE / 2, z: tz + TILE / 2, n: pts.length });
    yield;
  }
  // and thick turf round the visitor's feet
  const under = sowUnderfoot(scene, {
    geo: grassClump(PHONE ? 10 : 16, PHONE ? 2 : 3), reach: PHONE ? 11 : 17, perM2: PHONE ? 6 : 9, dice: mulberry32,
    mat: groundLit(swayMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }), 0.09, 0.6), on),
    grows: (x, z) => edge(x, z) > 0.15 && !field.bare(x, z),
    dress: (x, z, r, m, c) => { dressGrass(field, x, z, r, m, c); m.scale(G.sc.set(1, 0.5 + r() * 0.3, 1)); },
  });
  return (cam: THREE.Vector3) => {
    under(cam, edge(cam.x, cam.z) > -12 && cam.y - height(cam.x, cam.z) < 14, SHOT);
    const gone = on === HOME_GROUND && edge(cam.x, cam.z) < 0 ? 120 : field.gone;
    for (const t of tiles) {
      const d = Math.max(0, Math.hypot(t.x - cam.x, t.z - cam.z) - TILE * 0.7);
      const f = d < near ? 1 : Math.max(0.1, 1 - (d - near) / (near * 0.9) * 0.9);
      t.im.count = Math.ceil(t.n * f * detail.grass);
      t.im.visible = d < gone * (0.5 + 0.5 * detail.grass);
    }
  };
}
type Meadow = { on: Ground; rnd: () => number; spot: () => readonly [number, number]; height: Height; /** Room for the middle of a drift. */ drift: (x: number, z: number) => boolean; /** Room for one flower. */ one: (x: number, z: number) => boolean };
/** On a bridge's deck, or on the stones that lead to it. */
const atBridge = (x: number, z: number) => linkEdge(x, z) < 0.12 || bridgeEdge(x, z) > -0.5;
const HOME_MEADOW: Meadow = {
  on: HOME_GROUND, rnd: rand, spot: () => somewhere(), height: groundH,
  drift: (x, z) => !(Math.hypot(x, z) < COL_R + 4 || edge(x, z) < 3 || isPath(x, z) || inHall(x, z, 2) || atBridge(x, z)),
  one: (x, z) => !(edge(x, z) < 0.6 || underEnd(x, z) || isPath(x, z) || inHall(x, z, 1) || atBridge(x, z) || circs.some((c) => Math.hypot(c.x - x, c.z - z) < c.r)),
};
/** Wild flowers: a stem and a five-petalled head, gathered in drifts of one kind. */
function makeFlowers(scene: THREE.Scene, count: number, meadow = HOME_MEADOW) {
  const { rnd } = meadow;
  const petal = new THREE.Shape();
  petal.moveTo(0, 0); petal.quadraticCurveTo(0.03, 0.03, 0, 0.07); petal.quadraticCurveTo(-0.03, 0.03, 0, 0);
  const parts: THREE.BufferGeometry[] = [];
  const paint = (g: THREE.BufferGeometry, c: [number, number, number]) => {
    const n = g.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) arr.set(c, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    g.deleteAttribute("uv");
    return g;
  };
  for (let i = 0; i < 5; i++) {
    const pg = new THREE.ShapeGeometry(petal, 3).rotateX(-Math.PI / 2 + 0.35).rotateY((i / 5) * Math.PI * 2).translate(0, 0.4, 0);
    parts.push(paint(pg, [1, 1, 1]));
  }
  parts.push(paint(new THREE.SphereGeometry(0.016, 6, 4).translate(0, 0.405, 0), [0.25, 0.2, 0.05]));
  parts.push(paint(new THREE.CylinderGeometry(0.004, 0.006, 0.4, 3, 1, true).translate(0, 0.2, 0), [0.12, 0.25, 0.08]));
  const ng = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  for (const g of ng) g.computeVertexNormals();
  const geo = mergeGeometries(ng)!;
  const nn = geo.attributes.normal as THREE.BufferAttribute;
  for (let k = 0; k < nn.count; k++) nn.setXYZ(k, 0, 1, 0);
  const mat = groundLit(swayMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), 0.05, 0.45), meadow.on);
  const kinds = [0xc8402e, 0xf4f0e4, 0x6a84cc, 0xe8c23a, 0xa48ac8, 0xe9a0b4];
  const ms: THREE.Matrix4[] = [], cs: THREE.Color[] = [], patches: [number, number][] = [];
  for (let tries = 0; tries < 6000 && ms.length < count; tries++) {
    const [cx, cz] = meadow.spot();
    if (!meadow.drift(cx, cz)) continue;
    const kind = new THREE.Color(kinds[Math.floor(rnd() * kinds.length)]);
    patches.push([cx, cz]);
    const n = 15 + Math.floor(rnd() * 40), spread = 1.5 + rnd() * 2.5;
    for (let i = 0; i < n && ms.length < count; i++) {
      const d = spread * Math.sqrt(rnd()), b = rnd() * Math.PI * 2;
      const x = cx + Math.cos(b) * d, z = cz + Math.sin(b) * d;
      if (!meadow.one(x, z)) continue;
      const s = 1.1 + rnd() * 0.6;
      ms.push(new THREE.Matrix4().compose(new THREE.Vector3(x, meadow.height(x, z) - 0.02, z), new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.3, rnd() * 6.28, (rnd() - 0.5) * 0.3)), new THREE.Vector3(s, s * (0.8 + rnd() * 0.5), s)));
      cs.push(kind.clone().multiplyScalar(0.85 + rnd() * 0.2));
    }
  }
  const im = new THREE.InstancedMesh(geo, mat, ms.length);
  ms.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, cs[i]); });
  im.receiveShadow = true;
  im.name = "flowers"; const o = inSquares(im, 20, () => 90); scene.add(o); small.push({ o, on: meadow.on });
  return patches;
}

let plantUpdate: (cam: THREE.PerspectiveCamera, all?: boolean) => void = () => {};
let growTrees: Kit["grow"] = () => {};
let growViolet: Kit["blossom"] = async () => {}, growWillow: Kit["willow"] = async () => {}, growCedar: Kit["cedar"] = async () => {};
/** Where everything grows, for the Blender light bake. */
const PLANTED: Record<string, THREE.Matrix4[]> = {};
function makePlants(scene: THREE.Scene, fancy: boolean, home = true) {
  const spots: [number, number][] = [];
  const clear = (x: number, z: number, pad: number) => {
    const r = Math.hypot(x, z);
    if (r < 24 || edge(x, z) < 4) return false;
    if (inHall(x, z, 3) || Math.hypot(x - CHAPEL.x, z - CHAPEL.z) < 10) return false;
    if (circs.some((c) => c.r > 2 && Math.hypot(c.x - x, c.z - z) < c.r + 2)) return false; // crags
    for (const dx of [-pad, 0, pad]) for (const dz of [-pad, 0, pad]) if (isPath(x + dx, z + dz)) return false;
    return spots.every(([sx, sz]) => Math.hypot(sx - x, sz - z) > 6.5);
  };
  const round: THREE.Matrix4[] = [];
  for (let tries = 0; tries < 16000 && spots.length < 92; tries++) {
    const [x, z] = somewhere();
    if (!clear(x, z, 2.2)) continue;
    spots.push([x, z]);
    const s = 0.8 + rand() * 0.6;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, groundH(x, z) - 0.1, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand() * 6, 0)), new THREE.Vector3(s, s * (0.9 + rand() * 0.4), s));
    round.push(m);
    circs.push({ x, z, r: 0.6 * s });
  }
  // an avenue of old olive trees along the approach
  const olive: THREE.Matrix4[] = [], fig: THREE.Matrix4[] = [], pine: THREE.Matrix4[] = [], laurel: THREE.Matrix4[] = [];
  /** The lowest ground around a trunk, so that its foot never stands clear of a slope. */
  const footing = (x: number, z: number, r: number) => Math.min(...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => groundH(x + Math.sin(k * 0.785) * r, z + Math.cos(k * 0.785) * r)));
  const plant = (list: THREE.Matrix4[], x: number, z: number, s: number, y = footing(x, z, 0.32 * s) - 0.06) =>
    list.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand() * 6.28, 0)), new THREE.Vector3(s, s * (0.95 + rand() * 0.15), s)));
  for (const [i, z] of [HALL_Z + 16, HALL_Z + 22.5, HALL_Z + 29].entries()) for (const side of [-1, 1]) {
    const x = side * (6.2 + rand() * 0.6);
    plant((i + side) % 2 ? olive : fig, x, z + rand(), 2 + rand() * 0.3);
    circs.push({ x, z, r: 0.75 });
  }
  round.forEach((m, i) => {
    const q = new THREE.Vector3().setFromMatrixPosition(m);
    // every so often an umbrella pine stands above the olives and figs, as in Ari's paintings
    if (i % 6 === 1) plant(pine, q.x, q.z, 0.95 + rand() * 0.35);
    else plant(i % 2 ? olive : fig, q.x, q.z, 1.6 + rand() * 1.1);
  });
  // a planted border of laurel shrubs along the outside of each hall
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let lz = 4; lz < HALL_L; lz += 4) {
    const x = sx * (HALL_X + lz + (rand() - 0.5) * 0.6), z = HALL_Z + sz * (HALL_W / 2 + 1.75);
    if (isPath(x, z)) continue;
    const s = 0.62 + rand() * 0.2;
    plant(laurel, x, z, s);
    circs.push({ x, z, r: 0.6 });
    blobAt(laurel[laurel.length - 1], 2);
  }
  // one old tree stood where a bridge now lands
  for (const l of [olive, fig, pine]) for (let i = l.length - 1; i >= 0; i--) { const [x, z] = [l[i].elements[12], l[i].elements[14]]; if (linkEdge(x, z) < 0.6) { l.splice(i, 1); const k = circs.findIndex((c) => Math.hypot(c.x - x, c.z - z) < 0.01); if (k >= 0) circs.splice(k, 1); } }
  // laurels in the court's terracotta pots
  for (const [x, z] of POTS) { plant(laurel, x, z, 0.85, 0.5); }
  const leafMat = (n: string, k: [number, number, number]) => { const m = foliageMaterial(scanTex(n, true), 0.003); m.alphaTest = 0; m.vertexColors = true; m.roughness = 0.5; m.color.setRGB(...k); return m; };
  const scanMat = (n: string, nrm = true) => new THREE.MeshStandardMaterial({ map: scanTex(n + "_col", true), normalMap: nrm ? scanTex(n + "_nrm") : null, roughness: 0.95, vertexColors: true, color: new THREE.Color(2.3, 2.2, 2.1) });
  const twigs = scanMat("scan-olive-twigs", false), oliveLeaf = leafMat("scan-olive-leaves_col", [1.7, 1.8, 4.5]), laurelMat = scanMat("scan-laurel", false);
  // the pine is modelled needle by needle (blender/stone_pine.py), so its leaf picture is plain white
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.needsUpdate = true;
  const needleMat = foliageMaterial(white, 0.0015);
  needleMat.alphaTest = 0; needleMat.vertexColors = true; needleMat.roughness = 0.6; needleMat.color.setRGB(0.12, 0.17, 0.065);
  const pineBark = new THREE.MeshStandardMaterial({ map: scanTex("pine_bark_col", true), normalMap: scanTex("pine_bark_nrm"), normalScale: new THREE.Vector2(1.6, 1.6), roughness: 0.95, vertexColors: true, color: new THREE.Color(1.75, 1.7, 1.65) });
  if (!home) for (const l of [olive, fig, pine, laurel]) l.length = 0; // a phone on the second land: the kinds are made, for its trees, but none planted here
  const near = fancy ? [24, 60] : [9, 34];
  const scans = Promise.all([
    plantScanned(scene, { model: "scan-olive", ms: olive, leaf: oliveLeaf, bark: scanMat("scan-olive-bark"), twigs, radius: 2.6 }, near[0], near[1]),
    plantScanned(scene, { model: "scan-fig", ms: fig, leaf: oliveLeaf, bark: scanMat("scan-fig-bark"), twigs, radius: 3 }, near[0], near[1]),
    plantScanned(scene, { model: "scan-pine", ms: pine, leaf: needleMat, bark: pineBark, radius: 6.5, finest: 2 }, fancy ? 26 : 8, fancy ? 70 : 24),
    plantScanned(scene, { model: "scan-laurel", ms: laurel, leaf: leafMat("scan-laurel_col", [0.75, 1.0, 0.7]), bark: laurelMat, radius: 1.3 }, fancy ? 22 : 8, fancy ? 45 : 26),
  ]).then((trees) => {
    plantUpdate = (cam, all) => trees.forEach((t) => t.update(cam, all));
    growViolet = async (ms) => {
// a truss of little violet bells on every card
      const truss = canvasTex(256, (g, D) => {
        const r = mulberry32(33);
        for (let i = 0; i < 74; i++) {
          const u = 0.06 + 0.88 * r(), half = 0.44 * Math.sin(Math.PI * Math.min(1, u * 1.04)) ** 0.6, x = u * D, y = (0.5 + (r() * 2 - 1) * half) * D, s = (0.05 + r() * 0.028) * D, turn = r() * 6.28, l = 68 + (i / 74) * 14 + r() * 6;
          for (let k = 0; k < 5; k++) { const a = turn + k * 1.257; g.fillStyle = `hsl(${264 + r() * 14}, ${64 + r() * 20}%, ${l + r() * 7 - 3}%)`; g.beginPath(); g.ellipse(x + Math.cos(a) * s * 0.55, y + Math.sin(a) * s * 0.55, s * 0.52, s * 0.36, a, 0, 7); g.fill(); }
          g.fillStyle = "hsla(268, 45%, 40%, 0.6)"; g.beginPath(); g.arc(x, y, s * 0.2, 0, 7); g.fill();
        }
      });
      truss.flipY = false; truss.anisotropy = 4;
      const petals = foliageMaterial(truss, 0.002); petals.alphaTest = 0.35; petals.vertexColors = true; petals.roughness = 0.75;
      const bark = scanMat("scan-blossom-bark"), t = await plantScanned(scene, { model: "scan-blossom", ms, leaf: petals, bark, radius: 13, finest: 2 }, fancy ? 14 : 6, fancy ? 60 : 30);
      trees.push(t); if (fancy) void t.refine().catch((e) => console.warn("Ouranos: finer blossom missing", e));
    };
    growWillow = async (ms) => { trees.push(await plantWillow(scene, ms, { fancy, foliage: foliageMaterial, white, bark: pineBark })); };
    growCedar = async (ms) => {
      const needles = foliageMaterial(white, 0.0012); needles.alphaTest = 0; needles.vertexColors = true; needles.roughness = 0.62; needles.color.setRGB(0.085, 0.145, 0.095);
      const t = await plantScanned(scene, { model: "scan-cedar", ms, leaf: needles, bark: pineBark, radius: 6, finest: 2 }, fancy ? 24 : 8, fancy ? 75 : 26); trees.push(t); if (fancy) void t.refine().catch((e) => console.warn("Ouranos: finer cedars missing", e));
    };
    growTrees = (more) => (["olive", "fig", "pine", "laurel"] as const).forEach((k, i) => trees[i].grow(more[k] ?? []));
    // the finest leaves, one kind after another, once everything else is in
    return async (first: number = trees.length) => { for (const t of trees.slice(0, first)) await t.refine().catch((e) => console.warn("Ouranos: finer trees missing", e)); };
  });
  const planted = { olive, fig, laurel, pine };
  Object.assign(PLANTED, planted);
  // soft contact shadows under every tree
  for (const m of [...olive, ...fig, ...pine]) blobAt(m, 5);
  return scans;
}

/** Bark: long vertical fissures over a rough grain. */
let barkCache: THREE.Texture | null = null;
function barkTexture() {
  if (barkCache) return barkCache;
  const t = canvasTex(256, (g, S) => {
    const nz = tileNoise(61, 64);
    const img = g.createImageData(S, S);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const u = i / S, v = j / S;
      const fiss = Math.abs(Math.sin((u * 7 + nz(u, v * 0.25, 4, 3) * 1.5) * Math.PI));
      const l = 0.55 + 0.35 * Math.pow(fiss, 0.4) + 0.15 * (nz(u, v, 16, 3) - 0.5);
      const k = (j * S + i) * 4; img.data[k] = 255 * l; img.data[k + 1] = 238 * l; img.data[k + 2] = 220 * l; img.data[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  barkCache = t;
  return t;
}

function makeRocks(scene: THREE.Scene) {
  const rocks: { m: THREE.Mesh; y: number; p: number }[] = [];
  let seed = 500;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rand() * 0.5, r = 170 + rand() * 170;
    const big = i % 3 === 0;
    const h = big ? 34 + rand() * 26 : 14 + rand() * 12, rb = big ? 20 + rand() * 9 : 7 + rand() * 5;
    const m = new THREE.Mesh(tower(h, rb, seed++, 0.8, h * 1.3, true), rockMat);
    const y = -60 + rand() * 50;
    m.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
    // north is where the second land lies: rocks that would stand in it hang beyond it instead
    if (m.position.z < 20 && Math.abs(m.position.x + 42) < 215 && m.position.z > -300) m.position.multiply(new THREE.Vector3(1.25, 1, 1)).add(new THREE.Vector3(m.position.x < -42 ? -110 : 110, 0, m.position.z < -120 ? -130 : 0));
    m.rotation.y = rand() * 6;
    scene.add(m);
    rocks.push({ m, y, p: rand() * 6 });
  }
  return (t: number) => rocks.forEach((r) => { r.m.position.y = r.y + Math.sin(t * 0.12 + r.p) * 2.5; });
}

/* ---------- clouds the creature glides through ---------- */
/**
 * Cumulus grown and lit by blender/cumulus.py. Each picture holds light rather than colour (red: sun, green: open sky,
 * blue: a lamp in front, for the creature) and is lit for one bearing of the sun: 0 behind the cloud, 180 behind the viewer.
 */
const CUMULUS = { tower: [["a1", 18], ["b2", 54], ["c1", 90], ["d2", 126], ["e1", 162]], low: [["a2", 18], ["b1", 54], ["c2", 90], ["d1", 126], ["e2", 162]] } as const;
const CLOUD_ASPECT = 1024 / 704, CLOUD_BASE = 0.09; // how far up the picture the cloud's level base lies
let cloudsReady: Promise<unknown> = Promise.resolve();
/**
 * Screen-space ambient occlusion from the depth buffer: soft darkening in corners, under ledges and
 * where things meet the ground, the contact shading that makes a game-engine image feel solid.
 */
function makeAOPass(camera: THREE.PerspectiveCamera) {
  class AOPass extends ShaderPass {
    render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget, dt: number, mask: boolean) {
      this.uniforms.tDepth.value = readBuffer.depthTexture;
      this.uniforms.uProj.value.copy(camera.projectionMatrix);
      this.uniforms.uInvProj.value.copy(camera.projectionMatrixInverse);
      this.uniforms.uRes.value.set(readBuffer.width, readBuffer.height);
      super.render(renderer, writeBuffer, readBuffer, dt, mask);
    }
  }
  return new AOPass({
    uniforms: {
      tDiffuse: { value: null }, tDepth: { value: null },
      uProj: { value: new THREE.Matrix4() }, uInvProj: { value: new THREE.Matrix4() }, uRes: { value: new THREE.Vector2() },
    },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: `uniform sampler2D tDiffuse; uniform sampler2D tDepth; uniform mat4 uProj; uniform mat4 uInvProj; uniform vec2 uRes; varying vec2 vUv;
      vec3 viewPos(vec2 uv) {
        float d = texture2D(tDepth, uv).r;
        vec4 p = uInvProj * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
        return p.xyz / p.w;
      }
      void main() {
        vec4 col = texture2D(tDiffuse, vUv);
        float d0 = texture2D(tDepth, vUv).r;
        if (d0 >= 0.9999) { gl_FragColor = col; return; }
        vec3 P = viewPos(vUv);
        vec3 N = normalize(cross(dFdx(P), dFdy(P)));
        if (dot(N, P) > 0.0) N = -N;
        float R = 1.6;                                   // world radius, metres
        float rUv = R * uProj[1][1] / -P.z * 0.5;
        float noise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        float ao = 0.0;
        const int S = 16;
        for (int i = 0; i < S; i++) {
          float f = (float(i) + 0.5) / float(S);
          float a = float(i) * 2.399963 + noise * 6.2831853;
          vec2 o = vec2(cos(a), sin(a) * uRes.x / uRes.y) * rUv * mix(0.15, 1.0, f * f);
          vec3 v = viewPos(vUv + o) - P;
          float dd = dot(v, v);
          float h = max(0.0, dot(v, N) - 0.012 * -P.z) / (dd + 0.02);
          ao += h * (1.0 - smoothstep(R * R, R * R * 4.0, dd));
        }
        ao = clamp(1.0 - ao / float(S) * 1.6, 0.0, 1.0);
        ao = mix(1.0, ao, 1.0 - smoothstep(30.0, 90.0, length(P)));   // fade with distance
        col.rgb *= mix(0.35, 1.0, ao);
        gl_FragColor = col;
      }`,
  });
}
/** The creature's round through the sky: angle to place. */
function wormPath(a: number, out: THREE.Vector3) {
  const r = 150 + 28 * Math.sin(a * 3 + 0.5);
  return out.set(Math.cos(a) * r, 62 + 30 * Math.sin(a * 2 + 1) + 8 * Math.sin(a * 7), Math.sin(a) * r);
}
const cloudTime = { value: 0 };
/** Points along the creature, each with its strength: the light it throws on the clouds around it. */
const GLOWS = 14, wormGlow = { value: Array.from({ length: GLOWS }, () => new THREE.Vector4(0, -1e4, 0, 0)) };
function makeClouds(scene: THREE.Scene) {
  const cards: THREE.Mesh[] = [];
  const tl = new THREE.TextureLoader(), rnd = mulberry32(23);
  const waits: Promise<unknown>[] = [], texes = new Map<string, THREE.Texture>();
  const picture = (name: string) => {
    let t = texes.get(name);
    if (!t) {
      let done: (v: unknown) => void = () => {};
      waits.push(new Promise((res) => { done = res; }));
      t = PACKED ? loadPacked(`/models/cumulus-${name}`, done, done) : tl.load(asset(`/models/cumulus-${name}.webp`), done, undefined, done);
      t.anisotropy = 4;
      texes.set(name, t);
    }
    return t;
  };
  const quad = new THREE.PlaneGeometry(1, 1, 14, 10), out = new THREE.Vector3(), aim = new THREE.Vector3();
  /**
   * A fixed card in the sky facing the island (not the camera), so clouds keep their place as you look around.
   * `at` is the middle of its level base. The picture is chosen by where the sun stands from there, and mirrored when the sun is on the left.
   * `lean` shifts only its depth, in metres: the creature then passes wholly behind or in front of it and is never sliced.
   */
  const card = (kind: keyof typeof CUMULUS, at: THREE.Vector3, width: number, lean: number) => {
    out.set(at.x, 0, at.z).normalize();
    const right = SUN_DIR.x * -out.z + SUN_DIR.z * out.x, away = SUN_DIR.x * out.x + SUN_DIR.z * out.z;
    const bearing = THREE.MathUtils.radToDeg(Math.atan2(Math.abs(right), away));
    const [name] = CUMULUS[kind].reduce((a, b) => (Math.abs(b[1] - bearing) < Math.abs(a[1] - bearing) ? b : a));
    const mat = new THREE.MeshBasicMaterial({ map: picture(name), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uSkyT: cloudTime, uGlow: wormGlow, uLean: { value: lean } });
      sh.vertexShader = `varying vec3 vSky; varying float vGlow; uniform float uLean; uniform vec4 uGlow[${GLOWS}];\n` + sh.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
      {
        vec4 leant = projectionMatrix * vec4(mvPosition.xyz * max(0.2, 1.0 - uLean / length(mvPosition.xyz)), 1.0);
        gl_Position.z = leant.z / leant.w * gl_Position.w;
        vSky = (modelMatrix * vec4(transformed, 1.0)).xyz;
        // the creature's light: strong on cloud close by, gone a few body lengths away
        float g = 0.0;
        for (int i = 0; i < ${GLOWS}; i++) { vec3 to = uGlow[i].xyz - vSky; g += uGlow[i].w / (1.0 + dot(to, to) / 480.0); }
        vGlow = g * g / (0.35 + g);
      }`);
      sh.uniforms.uEve = DUSK;
      sh.fragmentShader = "varying vec3 vSky; varying float vGlow; uniform float uSkyT, uEve;\n" + sh.fragmentShader.replace("#include <map_fragment>", `
      {
        vec4 px = texture2D(map, vMapUv);
        vec3 l = px.rgb * px.rgb * 1.25;
        // the light on the clouds wanders: slow, faint patches of shade
        vec3 k = vSky * 0.017 + vec3(uSkyT * 0.012, 0.0, uSkyT * 0.009);
        float wander = 0.5 + 0.5 * sin(k.x + 1.7 * sin(k.z * 0.8)) * sin(k.z + 1.3 * sin(k.x * 0.7) + k.y * 1.6);
        // milky and low in contrast: sunlight wanders through the cloud, so shade is lavender and pale blue, never grey
        float lit = mix(l.r * mix(0.84, 1.05, smoothstep(0.1, 0.8, wander)), 0.55, 0.08);
        vec3 c = vec3(1.24, 1.19, 1.09) * lit + mix(vec3(0.32, 0.31, 0.72), vec3(0.18, 0.42, 0.70), wander) * l.g;
        // the air between: distant and low cloud pales into the haze
        float far = length(vSky - cameraPosition);
        c = mix(c, ${HAZE}, 0.62 * smoothstep(170.0, 760.0, far) );
        c = mix(c, ${GLOW}, 0.62 * smoothstep(60.0, -60.0, vSky.y) * smoothstep(150.0, 320.0, far));
        c = mix(c, vec3(1.12, 0.6, 0.42) * lit * 1.05 + vec3(0.3, 0.22, 0.46) * l.g * 0.8, uEve * 0.85); // rose where the low sun still reaches them, violet in their shade
        // the creature's light falls on the billows facing it, and glows through thin edges
        float g = 1.0 - exp(-vGlow * (1.0 - 0.4 * smoothstep(0.35, 1.0, px.a)) * 2.7);
        c = mix(c, mix(vec3(1.15, 0.46, 0.09), vec3(2.7, 1.42, 0.38), smoothstep(0.32, 0.8, l.b) * (0.4 + 0.6 * g)), g * 0.9);
        vec2 rim = smoothstep(vec2(0.0), vec2(0.04, 0.1), min(vMapUv, 1.0 - vMapUv)); // no straight edge where the mist meets the picture's border
        diffuseColor = vec4(c, px.a * rim.x * (vMapUv.y > 0.5 ? smoothstep(0.0, 0.03, 1.0 - vMapUv.y) : rim.y));
      }`);
    };
    mat.customProgramCacheKey = () => "cumulus";
    const s = new THREE.Mesh(quad, mat), h = width / CLOUD_ASPECT;
    s.userData.cloud = true;
    s.renderOrder = -Math.hypot(at.x, at.z) / 2000; // farthest first, whichever way you look: a far cloud is never drawn over a near one
    s.position.copy(at); s.position.y += h * (0.5 - CLOUD_BASE);
    s.scale.set(width * (right < 0 ? -1 : 1), h, 1);
    s.lookAt(aim.set(0, s.position.y * 0.6, 0)); // nearly upright, so every base lies level
    scene.add(s); cards.push(s);
  };
  const c = new THREE.Vector3(), off = (k: number) => (rnd() - 0.5) * k;
  const ring = (n: number, turn: number, place: (k: number, a: number) => void) => { for (let k = 0; k < n; k++) place(k, ((k + turn + off(0.5)) / n) * Math.PI * 2); };
  const stand = (kind: keyof typeof CUMULUS, a: number, r: number, base: number, width: number) => card(kind, c.set(Math.sin(a) * r, base, Math.cos(a) * r), width, -140);
  // clouds lying across the creature's path: it glides in between a near and a far card and comes out the other side
  // (only where it flies high: a lower cloud would come down in front of the crags)
  for (const [k, a] of [-0.35, 0.3, 0.95, 2.85, 3.85].entries()) {
    const w = 84 + rnd() * 22, far = new THREE.Vector3(), side = (rnd() < 0.5 ? -1 : 1) * w * (0.3 + 0.2 * rnd());
    wormPath(a + off(0.16), c);
    c.y -= w * 0.27; far.set(c.x * 1.14 - (c.z / 150) * side, c.y - w * 0.2, c.z * 1.14 + (c.x / 150) * side); // set to one side, so their bases don't line up
    card(k % 2 ? "low" : "tower", far, w * 1.45, -140);
    card("low", c, w, 45);
  }
  // far towers along the horizon, great cumulus before them, a few small ones high up, and the tops of others below
  ring(13, 0.2, (k, a) => stand(k % 3 ? "tower" : "low", a, 520 + off(70), -70 + off(20), 270 + rnd() * 130));
  ring(9, 0.7, (k, a) => stand(k % 2 ? "low" : "tower", a, 345 + off(70), -46 + off(26), 210 + rnd() * 110));
  ring(7, 0.4, (k, a) => stand("low", a, 330 + off(120), 120 + off(90), 90 + rnd() * 80));
  ring(8, 0.1, (k, a) => stand("low", a, 235 + off(60), -120 + off(30), 150 + rnd() * 70));
  cloudsReady = Promise.all(waits);
  /**
   * The cards face the middle of the first island. Someone who walks away over a bridge would come to see them from the side, so
   * from there on they turn to follow where that person stands (never where they look), too slowly to notice.
   */
  let lx = 0, lz = 0;
  return (at: THREE.Vector3) => {
    const k = THREE.MathUtils.smoothstep(Math.hypot(at.x, at.z), 75, 135), x = at.x * k, z = at.z * k;
    if (Math.hypot(x - lx, z - lz) < 0.4) return;
    lx = x; lz = z;
    for (const s of cards) { s.lookAt(aim.set(x, s.position.y * 0.6, z)); s.renderOrder = -Math.hypot(s.position.x - x, s.position.z - z) / 2000; }
  };
}

/* ---------- swifts wheeling over the island ---------- */
function makeBirds(scene: THREE.Scene) {
  // a body and two swept wings; the wings beat in the vertex shader, each bird in its own time
  const v = new Float32Array([
    0, 0, 0.35, -0.05, 0, -0.3, 0.05, 0, -0.3, // body
    0, 0, 0.1, -0.75, 0, -0.25, 0, 0, -0.15, // left wing
    0, 0, 0.1, 0, 0, -0.15, 0.75, 0, -0.25, // right wing
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(v, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshBasicMaterial({ color: 0x2c2a30, side: THREE.DoubleSide, fog: true });
  const uT = { value: 0 };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = uT;
    sh.vertexShader = "uniform float uT;\n" + sh.vertexShader.replace("#include <begin_vertex>", `
      vec3 transformed = vec3(position);
      float ph = float(gl_InstanceID) * 1.7;
      float beat = sin(uT * 9.0 + ph) * step(0.0, sin(uT * 0.8 + ph)); // flap, then glide
      transformed.y += beat * abs(position.x) * 0.7;`);
  };
  const flocks = [
    { r: 38, y: 26, sp: 0.09, n: 7, ph: 0 },
    { r: 55, y: 34, sp: -0.06, n: 9, ph: 2 },
    { r: 28, y: 20, sp: 0.12, n: 5, ph: 4 },
  ];
  const total = flocks.reduce((a, f) => a + f.n, 0);
  const im = new THREE.InstancedMesh(geo, mat, total); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  im.frustumCulled = false;
  scene.add(im);
  const offs = flocks.flatMap((f) => Array.from({ length: f.n }, () => new THREE.Vector3((rand() - 0.5) * 8, (rand() - 0.5) * 3, (rand() - 0.5) * 6)));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(1.4, 1.4, 1.4);
  return (t: number) => {
    uT.value = t;
    let k = 0;
    for (const f of flocks) {
      for (let i = 0; i < f.n; i++, k++) {
        const o = offs[k];
        const a = t * f.sp + f.ph + o.x * 0.01;
        const r = f.r + o.z + 6 * Math.sin(t * 0.05 + f.ph);
        p.set(Math.cos(a) * r, f.y + o.y + 3 * Math.sin(t * 0.3 + i), Math.sin(a) * r);
        // face along the circle, banking into the turn
        e.set(0, -a + (f.sp > 0 ? Math.PI : 0), (f.sp > 0 ? -1 : 1) * 0.35, "YXZ");
        q.setFromEuler(e);
        m.compose(p, q, sc);
        im.setMatrixAt(k, m);
      }
    }
    im.instanceMatrix.needsUpdate = true;
  };
}

/* ---------- the great glowing worm ---------- */
/** A hand-built mouth: a flared glowing lip, rings of inward-pointing teeth, and a throat that glows from deep inside. Local +z faces forward. */
function makeMouth(bodyR: number, bodyMat: THREE.Material) {
  const g = new THREE.Group();
  const R = bodyR * 1.07;
  const axisToZ = (geo: THREE.BufferGeometry) => geo.rotateX(Math.PI / 2); // lathe axis (y) to z
  const withAlong = (geo: THREE.BufferGeometry, ahead = 0) => { // where each point lies along the body, so that the hide runs on without a break
    geo.setAttribute("along", new THREE.BufferAttribute(Float32Array.from({ length: geo.attributes.position.count }, (_, i) => -(geo.attributes.position.getZ(i) + ahead) / 268), 1));
    const p = geo.attributes.position, a = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { const l = Math.hypot(p.getX(i), p.getY(i)) || 1; a.set([p.getX(i) / l, p.getY(i) / l], i * 2); }
    geo.setAttribute("round", new THREE.BufferAttribute(a, 2));
    return geo;
  };
  // a gentle flare out to a rounded lip, in the body's own skin
  const bell = withAlong(axisToZ(new THREE.LatheGeometry([
    new THREE.Vector2(bodyR * 0.99, -3), new THREE.Vector2(bodyR * 1.0, -1.5), new THREE.Vector2(R * 0.99, -0.3), new THREE.Vector2(R, 0.25),
  ], 48)));
  const rim = new THREE.Mesh(withAlong(new THREE.TorusGeometry(R * 0.97, R * 0.06, 10, 64)), bodyMat);
  rim.position.z = 0.25;
  // throat: the skin darkening inward, warming to a soft glow far inside
  const prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10; prof.push(new THREE.Vector2(R * (0.95 - 0.8 * t ** 0.8) + 0.05, 0.15 - t * 12)); }
  prof.push(new THREE.Vector2(0.01, -12.6));
  const throat = axisToZ(new THREE.LatheGeometry(prof, 40));
  const tp = throat.attributes.position as THREE.BufferAttribute;
  const tc = new Float32Array(tp.count * 3);
  for (let i = 0; i < tp.count; i++) {
    const d = Math.min(1, Math.max(0, -tp.getZ(i) / 12));
    const c = new THREE.Color(0.9, 0.6, 0.33).lerp(new THREE.Color(0.78, 0.5, 0.27), smooth(0, 0.5, d)).lerp(new THREE.Color(0.98, 0.7, 0.4), smooth(0.6, 1, d));
    c.multiplyScalar(1.25); c.g *= 0.76; c.b *= 0.45; tc.set([c.r, c.g, c.b], i * 3);
  }
  throat.setAttribute("color", new THREE.BufferAttribute(tc, 3));
  const throatMesh = new THREE.Mesh(throat, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }));
  // two quiet rings of small teeth, the colour of the skin
  const toothGeo = new THREE.ConeGeometry(0.3, 1.1, 6).translate(0, 0.55, 0);
  const rings = [{ n: 26, r: R * 0.9, z: -0.2, s: 1 }, { n: 20, r: R * 0.74, z: -1.8, s: 0.8 }];
  const total = rings.reduce((a, b) => a + b.n, 0);
  const teeth = new THREE.InstancedMesh(toothGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.95, 0.62, 0.32), fog: false }), total);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  let k = 0;
  rings.forEach((ring, ri) => {
    for (let i = 0; i < ring.n; i++) {
      const a = ((i + (ri % 2) * 0.5) / ring.n) * Math.PI * 2;
      e.set(-0.9, 0, a + Math.PI / 2, "ZXY");
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(Math.cos(a) * ring.r, Math.sin(a) * ring.r, ring.z), q, new THREE.Vector3(ring.s, ring.s, ring.s));
      teeth.setMatrixAt(k++, m);
    }
  });
  g.add(new THREE.Mesh(bell, bodyMat), rim, throatMesh, teeth);
  g.traverse((o) => (o.frustumCulled = false));
  return g;
}

function makeWorm(scene: THREE.Scene, M: number) {
  const plain = M < 40; // phones draw without the film-like finish, so the same light needs to be deeper in colour and gentler round the edges
  const N = 160; // rings along the body, vertices around each ring
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array((N * M + 2) * 3);
  const nor = new Float32Array((N * M + 2) * 3);
  const along = new Float32Array(N * M + 2), round = new Float32Array((N * M + 2) * 2);
  const idx: number[] = [];
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < M; j++) {
    const a = i * M + j, b = i * M + ((j + 1) % M), c = (i + 1) * M + j, d = (i + 1) * M + ((j + 1) % M);
    idx.push(a, b, c, b, d, c);
  }
  const HEAD = N * M, TAIL = N * M + 1;
  for (let j = 0; j < M; j++) { idx.push(TAIL, (N - 1) * M + j, (N - 1) * M + ((j + 1) % M)); }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { along[i * M + j] = i / (N - 1); const th = (j / M) * Math.PI * 2; round.set([Math.cos(th), Math.sin(th)], (i * M + j) * 2); }
  along[HEAD] = 0; along[TAIL] = 1;
  geo.setIndex(idx);
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  for (const a of [geo.attributes.position, geo.attributes.normal]) (a as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage); // it never keeps still
  geo.setAttribute("along", new THREE.BufferAttribute(along, 1));
  geo.setAttribute("round", new THREE.BufferAttribute(round, 2));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      attribute float along; attribute vec2 round; varying float vAlong; varying vec3 vSkin; varying vec3 vWN; varying vec3 vWP;
      void main(){ vAlong = along; vWN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz;
        float r = 1.3 + 7.2 * pow(max(1.0 - along, 0.0), 0.75);
        vSkin = vec3(along * 268.0, round * r); // a place on the hide that moves with the body
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      varying float vAlong; varying vec3 vSkin; varying vec3 vWN; varying vec3 vWP; uniform float uTime;
      float h3(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){
        vec3 n = normalize(vWN), v = normalize(cameraPosition - vWP);
        float px = length(fwidth(vSkin)); // how much hide one pixel covers: fine marks fade before they shimmer
        // overlapping rings: each rises to a rounded edge and tucks under the next
        float wob = n3(vSkin * 0.22) * 1.4, x = (vSkin.x + wob) / 6.7, seg = fract(x);
        float ring = smoothstep(0.0, 0.62, seg) * (1.0 - smoothstep(0.86, 1.0, seg));
        // wrinkles running round the body, broken up along their length, and a pebbled grain
        float w1 = 1.0 - abs(2.0 * n3(vec3(vSkin.x * 1.5, vSkin.yz * 0.28)) - 1.0), w2 = 1.0 - abs(2.0 * n3(vec3(vSkin.x * 3.6 + 9.0, vSkin.yz * 0.8)) - 1.0);
        float f1 = 1.0 - smoothstep(0.15, 0.7, px), f2 = 1.0 - smoothstep(0.06, 0.28, px), f3 = 1.0 - smoothstep(0.03, 0.14, px);
        float grain = n3(vSkin * 5.5);
        float hgt = 0.62 * ring + (0.16 * w1 * w1 * f1 + 0.07 * w2 * w2 * f2) * (1.0 - 0.45 * ring) + 0.035 * grain * f3;
        // tilt the surface by the slope of that height
        vec3 dpx = dFdx(vWP), dpy = dFdy(vWP), r1 = cross(dpy, n), r2 = cross(n, dpx); float det = dot(dpx, r1);
        vec3 b = normalize(abs(det) * n - sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2) * 1.15);
        if (dot(b, v) < -0.2) b = n;
        float back = smoothstep(-0.45, 0.6, n.y + 0.25 * (n3(vSkin * 0.35) - 0.5));
        float mott = n3(vSkin * vec3(0.16, 0.3, 0.3)) * 0.65 + n3(vSkin * vec3(0.5, 0.9, 0.9)) * 0.35;
        vec3 hide = mix(vec3(0.60, 0.37, 0.205), vec3(0.42, 0.235, 0.125), smoothstep(0.3, 0.75, mott)), belly = vec3(0.86, 0.62, 0.40);
        vec3 col = mix(belly, hide, back);
        col = mix(col, col * vec3(0.55, 0.44, 0.38), (1.0 - ring) * 0.75); // darker in the folds
        col *= 0.9 + 0.2 * mix(0.5, grain, f3);
        // the fixed sun, the sky above and white cloud below
        vec3 sun = SUN; float d = dot(b, sun), lit = smoothstep(-0.18, 0.95, d);
        vec3 light = vec3(1.0, 0.86, 0.66) * lit + mix(vec3(0.42, 0.40, 0.40), vec3(0.30, 0.38, 0.50), 0.5 + 0.5 * b.y) * (0.55 + 0.45 * ring);
        float rim = pow(1.0 - clamp(dot(b, v), 0.0, 1.0), 3.0);
        vec3 c = col * light + vec3(1.0, 0.48, 0.22) * smoothstep(-0.5, 0.15, d) * (1.0 - smoothstep(0.1, 0.55, d)) * 0.10 * (1.2 - back); // light seeping through where it turns away
        // its own light, welling up between the rings and through the belly, with slow waves running down the body
        float wave = 0.78 + 0.22 * sin(vSkin.x * 0.085 + uTime * 0.7), deep = (1.0 - ring) * 1.15 + 0.17 + 0.35 * (1.0 - back);
        c = c * 0.62 + GLOWING * deep * wave * (0.75 + 0.5 * mott) + vec3(1.0, 0.42, 0.10) * rim * 0.5;
        vec3 hv = normalize(sun + v); c += vec3(1.0, 0.93, 0.82) * pow(max(dot(b, hv), 0.0), 22.0) * 0.10 * ring * lit; c += vec3(0.75, 0.86, 1.0) * rim * 0.13;
        // the air between
        c = mix(c, vec3(0.60, 0.69, 0.80), 0.30 * smoothstep(60.0, 320.0, distance(cameraPosition, vWP)) + 0.18 * smoothstep(0.6, 1.0, vAlong));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`.replace("GLOWING", plain ? "vec3(1.25, 0.33, 0.02)" : "vec3(1.25, 0.40, 0.075)").replace("SUN", `vec3(${SUN_DIR.clone().normalize().toArray().map((q) => q.toFixed(4)).join(", ")})`),
  });
  const body = new THREE.Mesh(geo, mat);
  body.frustumCulled = false;
  scene.add(body);
  const glow = glowTex();
  const halos: THREE.Sprite[] = [];
  for (let i = 16; i < N; i += 8) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: plain ? 0xff7a1c : 0xff9a3c, transparent: true, opacity: plain ? 0.085 : 0.3, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    s.userData.i = i;
    scene.add(s);
    s.renderOrder = -0.5; // before the clouds, which veil it
    halos.push(s);
  }
  const PERIOD = 600; // seconds per orbit
  const SPACING = 0.0105;
  // widest just behind the mouth, tapering to a fine tail
  const radius = (t: number) => 1.3 + 7.2 * Math.pow(1 - t, 0.75) * (0.9 + 0.1 * Math.min(1, t * 20));
  const P = Array.from({ length: N }, () => new THREE.Vector3());
  const T = new THREE.Vector3(), Nn = new THREE.Vector3(), B = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3();
  const head = new THREE.Vector3(), mid = new THREE.Vector3(), tail = new THREE.Vector3(), headDir = new THREE.Vector3(), sunPath = new THREE.Vector3();
  const Z = new THREE.Vector3(0, 0, 1);
  const mouthMat = mat.clone();
  mouthMat.side = THREE.DoubleSide;
  mouthMat.uniforms = mat.uniforms; // share time and glow with the body
  const mouth = makeMouth(radius(0), mouthMat);
  scene.add(mouth);
  return (time: number) => {
    const a0 = (time / PERIOD) * Math.PI * 2 + 0.6;
    for (let i = 0; i < N; i++) wormPath(a0 - i * SPACING, P[i]);
    for (let i = 0; i < N; i++) {
      T.subVectors(P[Math.max(0, i - 1)], P[Math.min(N - 1, i + 1)]).normalize();
      Nn.crossVectors(T, up).normalize();
      B.crossVectors(Nn, T).normalize();
      const t = i / (N - 1);
      const ridge = Math.pow(0.5 + 0.5 * Math.cos(((i + 2) / 4) * Math.PI * 2), 4);
      const r = radius(t) * (1 + 0.06 * Math.sin(time * 1.0 - i * 0.3)) * (1 + 0.045 * ridge);
      for (let j = 0; j < M; j++) {
        const th = (j / M) * Math.PI * 2;
        tmp.copy(Nn).multiplyScalar(Math.cos(th)).addScaledVector(B, Math.sin(th));
        const k = (i * M + j) * 3;
        nor[k] = tmp.x; nor[k + 1] = tmp.y; nor[k + 2] = tmp.z;
        pos[k] = P[i].x + tmp.x * r; pos[k + 1] = P[i].y + tmp.y * r; pos[k + 2] = P[i].z + tmp.z * r;
      }
    }
    // rounded nose and tail tip
    T.subVectors(P[0], P[1]).normalize();
    pos.set([P[0].x - T.x * 9, P[0].y - T.y * 9, P[0].z - T.z * 9], HEAD * 3); nor.set([T.x, T.y, T.z], HEAD * 3);
    headDir.copy(T);
    T.subVectors(P[N - 1], P[N - 2]).normalize();
    pos.set([P[N - 1].x + T.x * 1.2, P[N - 1].y + T.y * 1.2, P[N - 1].z + T.z * 1.2], TAIL * 3); nor.set([T.x, T.y, T.z], TAIL * 3);
    geo.attributes.position.needsUpdate = true;
    geo.attributes.normal.needsUpdate = true;
    mat.uniforms.uTime.value = time;
    for (const s of halos) {
      const i = s.userData.i as number;
      s.position.copy(P[i]);
      const r = radius(i / (N - 1)) * 11;
      s.scale.set(r, r, 1);
    }
    wormGlow.value.forEach((g, k) => { const i = Math.round((k / (GLOWS - 1)) * (N - 1)); g.set(P[i].x, P[i].y, P[i].z, 0.25 + 0.75 * (1 - i / (N - 1))); });
    head.copy(P[0]); mid.copy(P[Math.floor(N / 3)]); tail.copy(P[N - 1]);
    // the mouth rides on the head, opening and closing slowly, its teeth turning
    mouth.position.copy(P[0]);
    mouth.quaternion.setFromUnitVectors(Z, headDir);
    mouth.rotateZ(time * 0.05);
    const open = 1 + 0.05 * Math.sin(time * 0.35);
    mouth.scale.set(open, open, 1);
    // light path for the sun: the same orbit without the wiggles, so shadows move smoothly
    const am = a0 - Math.floor(N / 3) * SPACING;
    sunPath.set(Math.cos(am) * 150, 78 + 20 * Math.sin(am * 2 + 1), Math.sin(am) * 150);
    return { head, mid, tail, headDir, sunPath };
  };
}

/* ---------- paintings ---------- */
function makePainting(w: Work, when: Promise<void>, loader: THREE.TextureLoader, maxAniso: number, onLoad: () => void, shadowT: THREE.Texture, hung: Hung[]) {
  const g = new THREE.Group();
  const edge = new THREE.Mesh(new THREE.BoxGeometry(w.w, w.h, 0.045), new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.8 }));
  edge.position.z = 0.03; // canvas edge: z 0.0075 to 0.0525
  const mat = new THREE.MeshStandardMaterial({ color: 0x8a8070, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  mat.userData.keep = true; // its picture comes later, and changes as the visitor comes near
  mat.onBeforeCompile = (sh) => {
    // Show the painting in its own colours. The scene's film-like tone curve deepens and saturates everything it
    // touches, so the canvas is passed through that curve backwards first and comes out as Ari painted it.
    sh.fragmentShader = `
      vec3 unfilm(vec3 c) {
        const mat3 A = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
        const mat3 B = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
        vec3 y = clamp(inverse(B) * c, 0.0, 0.86);
        vec3 a = 1.0 - 0.983729 * y, b = 0.0245786 - 0.4329510 * y, k = -(0.000090537 + 0.238081 * y);
        return max(inverse(A) * ((-b + sqrt(b * b - 4.0 * a * k)) / (2.0 * a)), 0.0) * 0.6 / ${EXPOSURE.toFixed(3)};
      }
      ` + sh.fragmentShader.replace("#include <opaque_fragment>", `#include <opaque_fragment>
      #ifdef USE_MAP
        gl_FragColor.rgb = unfilm(texture2D(map, vMapUv).rgb * 0.84);
      #endif`);
  };
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w.w, w.h), mat);
  face.position.z = 0.062;
  face.userData.work = w;
  const h: Hung = { face, url: w.img[PHONE ? 0 : 1], glance: null }; hung.push(h);
  when.then(() => NO_PAINTINGS ? onLoad() : loader.load(w.glance[PHONE ? 0 : 1], (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso; h.glance = t;
    mat.map = t; mat.color.set(0xffffff);
    mat.needsUpdate = true;
    onLoad();
  }, undefined, () => onLoad()));
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(w.w * 1.6 + 0.5, w.h * 1.6 + 0.5), new THREE.MeshBasicMaterial({ map: shadowT, transparent: true, opacity: 0.26, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  sh.position.set(0, -0.05 - w.h * 0.02, 0.006);
  g.add(sh, edge, face);
  edge.castShadow = true;
  return { group: g, face };
}

/* ---------- controls ---------- */
type Input = { fwd: number; side: number; run: boolean };

export function start(data: Shown<Work>) {
  const canvas = document.getElementById("scene") as HTMLCanvasElement;
  const params = new URLSearchParams(location.search);
  const shotMode = params.has("shot");
  const touch = matchMedia("(pointer: coarse)").matches;
  if (touch) document.body.classList.add("touch");

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: shotMode });
  } catch {
    document.getElementById("nowebgl")!.classList.add("show");
    return;
  }
  const settings = loadSettings();
  const fancy = settings.quality === "auto" ? !touch : settings.quality === "best";
  // the last visit ended without a goodbye: the phone closed the page, most likely for want of memory, so this time it gets a smaller one
  const cut = touch && lastPage() === "cut short", lean = touch && !fancy, tight = lean && isTight(cut);
  /* A phone holds one land at a time: the one the visitor stands on, with the other as bare ground across the gap. Walking over a
     bridge, or choosing a place over there on the map, loads the page afresh on the other side. */
  let gauge: ReturnType<typeof makeGauge> | null = null; // ?stats
  const crossed = (() => { try { const v = sessionStorage.getItem(CROSSING); sessionStorage.removeItem(CROSSING); return v; } catch { return null; } })();
  const sideAsked = params.get("side") ?? (params.has("onlyhome") ? "home" : null), oneSide = (lean && !shotMode) || !!sideAsked;
  // sent to a painting, by a link or back from its page: begin on the land where it hangs
  const sentTo = [page.history.state?.work, decodeURIComponent(page.location.hash.slice(1))].filter(Boolean), isSent = (w?: Work | null) => !!w && sentTo.includes(w.id);
  const sentFar = [...data.library.flatMap((l) => l?.set ?? []), ...data.house, ...data.open].some(isSent);
  const sentHome = !sentFar && [...data.rotunda, data.chapel, ...data.halls.flatMap((h) => [...h.ahead, ...h.behind, ...h.walls.flatMap((l) => l.set)])].some(isSent);
  const newHere = !savedSpot();
  if (oneSide && !sideAsked && (sentFar || sentHome)) {
    const at = savedSpot(), b = BRIDGES[0];
    if (sentFar !== (!!at && edge(at.x, at.z) < 0)) saveSpot(sentFar ? { x: b.a[0] + b.dx * 4, z: b.a[1] + b.dz * 4, yaw: Math.atan2(-b.dx, -b.dz), pitch: 0.02 } : { x: 0, z: 56, yaw: 0, pitch: 0.02 });
  }
  const startSpot = savedSpot(), farSide = oneSide && (sideAsked ? sideAsked === "far" : !!startSpot && edge(startSpot.x, startSpot.z) < 0), home = !farSide;
  if (farSide && !(startSpot && edge(startSpot.x, startSpot.z) < 0)) { const b = BRIDGES[0]; saveSpot({ x: b.a[0] + b.dx * 4, z: b.a[1] + b.dz * 4, yaw: Math.atan2(-b.dx, -b.dz), pitch: 0.02 }); } // asked for the far side: begin on its first bridge
  if (touch) watch(); // from the first moment, since a phone that is short of memory may close the page before anybody has walked
  if (lean) watchUploads();
  const sharpest = params.has("lowres") ? 1 : Math.min(devicePixelRatio, lean ? (tight ? 1.15 : 1.35) : touch ? 1.6 : 2); // ?lowres: a test for phones that crash
  const pace = makePace({ from: shotMode ? +(params.get("pace") ?? 0) : tight || settings.quality === "light" ? 2 : lean ? 1 : 0, fixed: shotMode || settings.quality !== "auto", show: (px) => reshow(px), easy: () => easyGoing() });
  renderer.setPixelRatio(sharpest * pace.px);
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = EXPOSURE;
  // a phone draws with a small shared set of simple materials, so that it makes a few dozen shaders rather than well over a hundred (?fine: the full ones)
  if (params.has("plain") || (lean && !params.has("fine"))) usePlain(renderer);
  renderer.shadowMap.enabled = true; // a phone too: a small map, but without it the sun would shine into the caverns and the halls
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // the sun is fixed: draw the shadow map only when something changes

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xb4c2da, 150, 720);
  const camera = new THREE.PerspectiveCamera(innerWidth < innerHeight ? 82 : 70, innerWidth / innerHeight, 0.25, 1500);

  const sky = makeSky(), skyLight = makeSkyLight();
  scene.add(sky);
  const hemi = new THREE.HemisphereLight(0xa9c4f5, 0x9a7a50, 0.36); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffdcb0, 3.4);
  sun.castShadow = true;
  { const s = Math.min(renderer.capabilities.maxTextureSize / 1.6, params.has("lowres") ? 1024 : fancy ? 6144 : tight ? 1536 : lean ? 2048 : 3072); sun.shadow.mapSize.set(Math.floor(s), Math.floor(s)); }
  sun.shadow.radius = fancy ? 2.6 : 2;
  {
    // frame the shadow map tightly around the island as the sun sees it, with a strip of its own for the second land
    const view = new THREE.Matrix4().lookAt(SUN_DIR, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)).invert(), p = new THREE.Vector3(), box = new THREE.Box3();
    for (const q of RIM) for (const y of [-4, Math.hypot(q.x, q.z) < 85 ? 24 : 12]) box.expandByPoint(p.set(q.x, y, q.z).applyMatrix4(view));
    Object.assign(sun.shadow.camera, { near: 10, far: 460 });
    splitShadow(sun, { left: box.min.x, right: box.max.x, top: box.max.y, bottom: box.min.y }, { left: -237, right: -8, top: 171, bottom: -84 });
  }
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.1;
  lightShadow(sun, sun.shadow.mapSize.x, sun.shadow.mapSize.y * 1.6);
  scene.add(sun, sun.target);

  const island = new THREE.Group();
  island.add(makeGround(fancy ? 0.9 : 1.2), makeUnderside(fancy ? 1 : 0.7));
  scene.add(island);
  let fountain: (t: number) => void = () => {};
  if (home) {
    makeRotunda(scene); fountain = makeFountain(scene); makeCourt(scene);
    for (const sx of [-1, 1] as const) makeTholos(scene, sx * THOLOS.x, THOLOS.z);
    makeLookouts(scene); makeCrags(scene, fancy ? 1 : 0.62); makeBoulders(scene); makePaving(scene);
  }
  const treesReady = makePlants(scene, fancy, home);
  treesReady.then(() => { renderer.shadowMap.needsUpdate = true; });
  const sown = [fancy ? 7 : lean ? 1 : 3, fancy ? 30 : lean ? 8 : 13, fancy ? 24 : lean ? 8 : 15] as const, grass = home ? atOnce(sowGrass(scene, ...sown)) : () => {};
  const patches = home ? makeFlowers(scene, fancy ? 3500 : lean ? 700 : 1800) : [];
  let farLife: typeof life | null = null, inRing = false;
  const life = makeLife(scene, { homes: patches.filter(([x, z]) => Math.hypot(x, z) < 62 || onHeadlandWalk(x, z, 5)).flatMap((p) => [p, p, p]).slice(0, fancy ? 180 : 80), ground: groundH, petals: fancy ? 34 : 18, indoors: (x, z) => Math.hypot(x, z) < COL_R + 1 || inHall(x, z) });
  const rocks = makeRocks(scene);
  const clouds = makeClouds(scene);
  const before = scene.children.length;
  const birds = makeBirds(scene);
  const worm = makeWorm(scene, fancy ? 48 : 28);
  const flyers = scene.children.slice(before); // what moves through the sky is left out of the water's reflections

  // paintings
  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin("anonymous");
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const shadowT = shadowTex();
  const faces: THREE.Mesh[] = [], hung: Hung[] = [];
  let loaded = 0;
  const dawn = document.getElementById("dawn")!;
  const enter = document.getElementById("enter") as HTMLButtonElement;
  /** The entry screen while the other island loads, so that a crossing never looks like the page starting over. */
  const sayCrossing = (to: string) => {
    const where = to === "far" ? "the second island" : "the first island";
    enter.textContent = `Loading ${where}…`; dawn.setAttribute("aria-label", `Loading ${where}`);
    const kick = document.querySelector(".intro-kicker"), h1 = document.querySelector(".intro h1");
    if (kick) kick.textContent = "Over the bridge"; if (h1) h1.textContent = to === "far" ? "The second island" : "The first island";
    for (const el of document.querySelectorAll<HTMLElement>(".intro .island, .intro .drift-words, .intro .keys, .intro .showing")) el.style.display = "none";
  };
  if (crossed) sayCrossing(crossed);
  let readyResolve: () => void;
  const ready = new Promise<void>((r) => (readyResolve = r));
  const onLoad = () => {
    loaded++;
    if (loaded === faces.length) { readyResolve(); renderer.shadowMap.needsUpdate = true; }
  };
  // What the visitor sees first (trees, buildings, ground, sky) loads first; the paintings, all indoors, follow; the finest leaves come last.
  let begin: () => void;
  const islandUp = new Promise<void>((r) => (begin = r));
  setTimeout(() => begin(), 12000); // on a slow connection, do not keep anyone waiting longer than this
  islandUp.then(async () => {
    if (saved && edge(saved.x, saved.z) < 0) { await farUp; if (far && far.edge(saved.x, saved.z) > 0) pos.y = walkH(pos.x, pos.z) + EYE; else pos.set(0, groundH(0, 56) + EYE, 56); } // last seen on a bridge or beyond: that must be there first
    if (order.some((o) => !standing(o) && [page.history.state?.work, decodeURIComponent(page.location.hash.slice(1))].includes((o.f.userData.work as Work).id))) await farUp; // sent to a painting that hangs beyond
    if (farSide && !shotMode) await Promise.race([belowUp, new Promise((r) => setTimeout(r, 45000))]); // on a phone every building is there before anyone walks, or walls would seem to be missing
    // everything has been drawn once and the second copies are gone: only now is it safe to walk
    if (lean) { for (let i = 0; i < 3; i++) await nextFrame(); await rest(250); }
    enter.disabled = false; enter.textContent = saved && !newHere ? "Return to Ouranos" : "Enter Ouranos";
    // over a bridge, or by the map: straight on, but a phone gives no sound until the page has been touched, and this is a new page
    if (crossed) { if (touch && settings.sound && !sound.heard) enter.textContent = crossed === "far" ? "Step onto the second island" : "Step onto the first island"; else enter.click(); }
  });
  const treesFine = Promise.all([treesReady, ready]).then(([refine]) => (lean ? undefined : refine())); // a phone gets the finest leaves once it has shown that it can take them

  const half = Math.PI / ROT_SIDES;
  data.rotunda.forEach((w, i) => {
    if (!w || !home) return;
    const k = i + 1;
    const a = k * 2 * half;
    const [sx, sz] = dirOf(a);
    const p = makePainting(w, islandUp, loader, maxAniso, onLoad, shadowT, hung);
    p.group.position.set(sx * (ROT_R - 0.02), Math.max(1.65, w.h / 2 + 0.55), sz * (ROT_R - 0.02));
    p.group.rotation.y = a + Math.PI;
    scene.add(p.group);
    faces.push(p.face);
  });
  const hang: Hang = (w, parent, x, y, z, rotY) => {
    const p = makePainting(w, islandUp, loader, maxAniso, onLoad, shadowT, hung);
    p.group.position.set(x, y, z);
    p.group.rotation.y = rotY;
    parent.add(p.group);
    faces.push(p.face);
  };
  if (home) { makeChapel(scene, data.chapel, hang); makeHall(scene, 1, data.halls[0], hang, fancy); makeHall(scene, -1, data.halls[1], hang, fancy); }
  const there = !oneSide || farSide; // the paintings of the second land are hung only where it is built
  // four walls of Vatel's library, under its windows; they show once the library stands
  const inLibrary = new THREE.Group(); inLibrary.visible = false; inLibrary.position.set(LIBRARY.x, LIBRARY.y + LIBRARY.floor, LIBRARY.z); scene.add(inLibrary);
  LIBRARY_WALLS.forEach((k, i) => {
    const a = (k * Math.PI) / 4, n = Math.sin(a), c = Math.cos(a), r = LIBRARY.in - 0.03;
    for (const { w, x, y } of there && data.library[i] ? hangWall(data.library[i].set, data.library[i].group, ROOM.library.w).spots : []) hang(w, inLibrary, n * r - c * x, y, c * r + n * x, a + Math.PI);
  });

  // the great room of the house on the hill, one large painting to a side; they show while the room is there
  const inHouse = new THREE.Group(); inHouse.visible = false; inHouse.position.set(HOUSE.x, HOUSE.y + GREAT.floor, HOUSE.z); inHouse.rotation.y = HOUSE.turn; scene.add(inHouse);
  data.house.forEach((w, i) => { if (w && there) { const p = onSide(HOUSE_SIDES[i], 0, 0.02); hang(w, inHouse, p.x, Math.max(mid(w.h) + 0.3, w.h / 2 + 0.95), p.z, p.turn); } });

  // out in the open on the second land: the shelters by the paths and the pavilion on the headland
  const outdoors = new THREE.Group(); outdoors.visible = false; scene.add(outdoors);
  data.open.forEach((w, i) => { const o = OUTSIDE[i]; if (w && there) hang(w, outdoors, o.x, o.y + mid(w.h), o.z, o.turn); });

  if (home) makeBlobs(scene);

  // light calculated in Blender: `raw` shows the scene without it (and is what gets sent to be baked)
  const baked = params.has("raw") ? Promise.resolve() : Promise.all([
    applyBake(scene, !fancy, chapelIndoors()),
    loadLight(lean ? "ground-s" : "ground").then((t) => { HOME_GROUND.light.value = t; }),
  ]).then(() => { renderer.shadowMap.needsUpdate = true; }).catch((e) => console.warn("Ouranos: baked light missing", e));

  {
    const first: Promise<unknown>[] = [treesReady, baked, cloudsReady, ...texWaits];
    let done = 0, risen = 0;
    const rise = (up: number) => { risen = Math.max(risen, up); document.getElementById("intro")!.style.setProperty("--up", risen.toFixed(3)); dawn.setAttribute("aria-valuenow", String(Math.round(risen * 100))); };
    if (farSide) queueMicrotask(() => [farUp, placesUp, belowUp].forEach((p, i) => p.then(() => rise([0.75, 0.9, 1][i])))); // over there the buildings are still to come
    for (const p of first) p.catch(() => {}).then(() => { done++; rise((done / first.length) * (farSide ? 0.5 : 1)); if (done === first.length) begin(); });
  }

  /* light from the sky itself: the cloud cocoon becomes an environment map */
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), skyLight));
  let envRT: THREE.WebGLRenderTarget | null = null;
  const bakeEnv = () => {
    const next = pmrem.fromScene(envScene, 0.04, 1, 1000);
    scene.environment = next.texture;
    envRT?.dispose();
    envRT = next;
  };
  scene.environmentIntensity = 0.3;

  /* desktop: render through bloom and a gentle grade */
  let composer: EffectComposer | null = null;
  /** The device draws all this with time to spare: bring the finest leaves of the trees that visitors pass closest. */
  const easyGoing = () => { if (!lean && touch) void Promise.all([treesReady, farUp]).then(([refine]) => refine(2)).then(() => settleDown(2000)); };
  /** Once things have been drawn, a phone needs no second copy of them. */
  const shed = (last: boolean) => { slim(scene); letGo(scene); if (last || PACKED) forgetAll(scene, (t) => renderer.initTexture(t)); }; // unpacked pictures may be wanted again until all is built
  if (lean) scene.onBeforeRender = () => slim(scene); // until all is built, so that nothing reaches the graphics chip in full
  const settleDown = (ms: number) => { if (lean) setTimeout(() => shed(true), ms); };
  /** Between two large pieces of work: draw what has come and let go of the copies, so that a phone never holds everything twice at once. The pause is for the phone to take the memory back, so it is short when there was little. */
  const rest = async (ms = 0) => { await nextFrame(); if (!lean) return; await nextFrame(); shed(false); await new Promise((r) => setTimeout(r, ms * Math.min(1, givenBack() / 6e6))); };
  /** One large piece of work after another on a phone, each let go of before the next. */
  let turn: Promise<unknown> = Promise.resolve();
  const alone = <T,>(job: () => Promise<T>): Promise<T> => { if (!lean) return job(); const mine = turn.then(job); turn = mine.catch(() => {}).then(() => { renderer.shadowMap.needsUpdate = true; return rest(started ? 600 : 250); }); return mine; }; // drawing the shadows sends what lies behind the visitor to the graphics chip too, so that our copy can go
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (crossing) return; gauge?.note(`then the graphics chip gave up${lean ? ", and the page reloaded itself" : ""}`); savePos(); if (!lean) return; isTight(true); if (mayRetry()) location.reload(); else { renderer.setAnimationLoop(null); const w = (started ? near.face?.userData.work : undefined) as Work | undefined, a = document.querySelector<HTMLAnchorElement>("#nowebgl a")!; if (w) { a.href = `/artworks/${w.id}`; a.textContent = `See “${w.title}” there`; } document.getElementById("nowebgl")!.classList.add("show"); } }); // a phone has given up its own copies of the shapes and pictures, so they cannot be drawn again: also before anyone has entered, or the screen would stay dark
  const reshow = (px: number) => { renderer.setPixelRatio(sharpest * px); composer?.setPixelRatio(sharpest * px); };
  if (fancy) {
    const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 });
    rt.depthTexture = new THREE.DepthTexture(innerWidth, innerHeight);
    rt.depthTexture.type = THREE.FloatType;
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(makeAOPass(camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.28, 0.5, 2.1));
    composer.addPass(new ShaderPass({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
        void main(){ vec4 c = texture2D(tDiffuse, vUv);
          float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
          c.rgb = mix(vec3(l), c.rgb, 1.14);
          c.rgb = (c.rgb - 0.18) * 1.1 + 0.18;            // a little contrast               // a touch more colour
          c.rgb *= mix(vec3(0.97, 0.98, 1.05), vec3(1.03, 1.0, 0.965), smoothstep(0.0, 0.8, l)); // cool shadows, warm lights
          float v = smoothstep(1.15, 0.35, length(vUv - 0.5) * 1.6);
          c.rgb *= mix(0.78, 1.0, v);
          gl_FragColor = c; }`,
    }));
    composer.addPass(new OutputPass());
  }
  let mirrors = false; // the water's reflections are due for a new picture
  for (const p of [islandUp, Promise.all([treesFine, baked])]) p.then(() => { mirrors = true; }).catch(() => {});
  /** Whether the sun's shadow map is to be drawn afresh this frame; never on a phone, which has none, though `needsUpdate` stays raised there. */
  const shadowDue = () => renderer.shadowMap.enabled && renderer.shadowMap.needsUpdate;
  const draw = () => {
    for (const o of shadowOnly) o.visible = shadowDue();
    showSquares(camera.position, shadowDue());
    if (composer) composer.render(); else renderer.render(scene, camera);
    if (!mirrors) return;
    mirrors = false;
    for (const o of shadowOnly) o.visible = false;
    if (home) for (const w of [courtWater, domeWater, eastWater]) w.reflect(renderer, scene, fancy ? 512 : 256, flyers);
  };

  const around: Kit["around"] = (centre, size) => {
    const target = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(0.1, 900, target);
    const off = flyers.filter((f) => f.visible), dark = shadowOnly.filter((o) => !o.visible);
    for (const f of off) f.visible = false; for (const o of dark) o.visible = true;
    const stand = new THREE.PerspectiveCamera(); stand.position.copy(centre); plantUpdate(stand, true); // the trees on every side of it, not only those that the visitor sees
    cam.position.copy(centre); scene.add(cam); cam.updateMatrixWorld(true);
    renderer.shadowMap.needsUpdate = true; cam.update(renderer, scene); renderer.shadowMap.needsUpdate = true;
    scene.remove(cam); plantUpdate(camera); for (const f of off) f.visible = true; for (const o of dark) o.visible = false;
    return target.texture;
  };

  /* player */
  const saved = savedSpot();
  const pos = new THREE.Vector3(saved?.x ?? 0, EYE, saved?.z ?? 56);
  pos.y = groundH(pos.x, pos.z) + EYE;
  let yaw = saved?.yaw ?? 0, pitch = saved?.pitch ?? 0.02;
  const input: Input = { fwd: 0, side: 0, run: false };
  const keys = new Set<string>();
  addEventListener("keydown", (e) => {
    if ((e.target as HTMLElement).closest?.("input, textarea, select")) { if (e.code === "Escape") { ask.shut(); reader.shut(); post.shut(); join.shut(); } return; } // typing, not walking
    keys.add(e.code);
    if (spy?.on) { if (!e.repeat && /Escape|KeyE|Key[WASD]|Arrow/.test(e.code)) spy.shut(); return; }
    if (e.code === "KeyE" && !e.repeat) { if (near.on) near.close(); else if (hover && started) openWork(hover); else if (started && reader.near && !busy()) reader.open(); }
    if (!started || e.repeat) return;
    if (e.code === "Escape") { hud.shut(); reader.shut(); post.shut(); join.shut(); mix.shut(); }
    if (reader.shown) return; // only reading
    if (e.code === "KeyM") { if (hud.shown) hud.shut(); else openMap(); }
    if (e.code === "KeyT") startTour();
    if (near.on && e.code === "ArrowRight") onward(1);
    if (near.on && e.code === "ArrowLeft") onward(-1);
  });
  addEventListener("keyup", (e) => keys.delete(e.code));
  addEventListener("blur", () => keys.clear());

  let locked = false, spy = null as ReturnType<typeof makeSpyglass> | null; // the telescope, once the second land is there
  document.addEventListener("pointerlockchange", () => {
    locked = document.pointerLockElement === canvas;
    document.body.classList.toggle("locked", locked);
    if (!locked) spy?.shut();
  });
  const look = (dx: number, dy: number, k: number) => {
    if (spy?.on) { spy.look(-dx, -dy); return; }
    yaw -= dx * k * settings.speed;
    pitch = Math.max(-1.35, Math.min(1.35, pitch - dy * k * settings.speed));
    turnTo = null;
    if (stroll) stroll.steer = false; // the visitor is looking around for themselves
  };
  addEventListener("mousemove", (e) => { if (locked) look(e.movementX, e.movementY, 0.0022); });
  let drag: { id: number; x: number; y: number; moved: number } | null = null;
  let joy: { id: number; cx: number; cy: number } | null = null;
  const joyEl = document.getElementById("joy")!;
  const knob = joyEl.firstElementChild as HTMLElement;
  const lock = () => { if (!touch) Promise.resolve(canvas.requestPointerLock?.() as unknown).catch(() => {}); }; // refused after Esc: a click then takes hold again
  canvas.addEventListener("pointerdown", (e) => {
    if (spy?.on) { if (locked) spy.shut(); else drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 9 }; return; }
    if (near.away || busy()) return;
    if (e.pointerType === "mouse" && !touch) {
      if (!locked) {
        const w = started ? pick((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2) : null;
        if (w) openWork(w); else lock();
        return;
      }
      if (locked && hover) { openWork(hover); return; }
      if (locked && reader.near) { reader.open(); return; }
    }
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
  });
  addEventListener("pointermove", (e) => {
    if (drag && e.pointerId === drag.id) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      look(dx, dy, touch ? 0.005 : 0.003);
      drag.x = e.clientX; drag.y = e.clientY;
    }
    if (joy && e.pointerId === joy.id) {
      let dx = e.clientX - joy.cx, dy = e.clientY - joy.cy;
      const l = Math.hypot(dx, dy), max = 44;
      if (l > max) { dx *= max / l; dy *= max / l; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      input.fwd = -dy / max; input.side = dx / max; input.run = l > max * 0.95;
    }
  });
  const endPointer = (e: PointerEvent) => {
    if (drag && e.pointerId === drag.id) {
      if (drag.moved < 8 && touch) tapAt(e.clientX, e.clientY);
      drag = null;
    }
    if (joy && e.pointerId === joy.id) {
      joy = null; knob.style.transform = ""; input.fwd = input.side = 0; input.run = false;
    }
  };
  addEventListener("pointerup", endPointer);
  addEventListener("pointercancel", endPointer);
  joyEl.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    const r = joyEl.getBoundingClientRect();
    joy = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
    joyEl.setPointerCapture(e.pointerId);
  });

  /* label + picking */
  const label = document.getElementById("label")!;
  const lTitle = document.getElementById("lTitle")!, lMeta = document.getElementById("lMeta")!;
  const lPrice = document.getElementById("lPrice")!, lLink = document.getElementById("lLink") as HTMLAnchorElement;
  const lHint = document.getElementById("lHint")!;
  const hints = touch
    ? ["", "Tap or pinch to zoom · tap the wall to step back"]
    : ["Click or press E to look closer", "Click or scroll to zoom · Esc or click the wall to step back"];
  lHint.textContent = hints[0];
  let hover: Work | null = null;
  const ray = new THREE.Raycaster();
  ray.far = 11;
  const showLabel = (w: Work | null) => {
    if (w === hover) return;
    hover = w;
    if (!w) { label.classList.remove("show"); return; }
    lTitle.textContent = w.title;
    lMeta.textContent = [w.year, w.dims, w.medium].filter(Boolean).join(" · ");
    lPrice.className = "price" + (w.status === "available" ? "" : " sold");
    lPrice.innerHTML = "";
    const dot = document.createElement("span"); dot.className = "dot";
    lPrice.append(dot, document.createTextNode(w.status === "available" ? (w.price ? `${w.price} · Available` : "Available") : w.status === "sold" ? "Sold" : "Private collection"));
    lLink.href = `/artworks/${w.id}`;
    label.classList.add("show");
  };
  const pick = (ndcX: number, ndcY: number) => {
    ray.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
    const hit = ray.intersectObjects(faces, false)[0];
    if (!hit) return null;
    const w = hit.object.userData.work as Work;
    return w === hover || !hidden(hit.distance) ? w : null;
  };
  /** Does a wall or column stand between the visitor and a painting this far along the ray? */
  const hidden = (far: number) => {
    const solid: THREE.Object3D[] = [];
    scene.traverseVisible((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.receiveShadow && !(m.material as THREE.Material).transparent && !(o as THREE.InstancedMesh).isInstancedMesh) solid.push(o); });
    const reach = ray.far; ray.far = far - 0.2;
    const hit = ray.intersectObjects(solid, false).length > 0;
    ray.far = reach;
    return hit;
  };
  const tapAt = (x: number, y: number) => {
    const w = pick((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    if (w) openWork(w);
    else walkTo(x, y);
  };
  const savePos = () => { if (started && !crossing) saveSpot({ x: pos.x, z: pos.z, yaw, pitch }); }; // once crossing, the spot over there stands
  /** On a phone, over to the other land: the page loads afresh there, so that a phone never holds both. */
  let crossing = false;
  function cross(x: number, z: number, facing: number) {
    if (crossing) return; crossing = true; halt(); sound.close(); saveSpot({ x, z, yaw: facing, pitch: 0.02 });
    try { sessionStorage.setItem(CROSSING, home ? "far" : "home"); } catch { /* private window */ }
    enter.disabled = true; sayCrossing(home ? "far" : "home");
    intro.classList.remove("hidden"); document.body.classList.remove("inside");
    const u = new URL(location.href);
    if (u.searchParams.has("side") || u.searchParams.has("onlyhome")) { u.searchParams.delete("onlyhome"); u.searchParams.set("side", home ? "far" : "home"); }
    // give the graphics chip back before the page goes, so that the next one starts with all of it
    setTimeout(() => { try { renderer.setAnimationLoop(null); renderer.dispose(); renderer.forceContextLoss(); } catch { /* going anyway */ }
      if (!shell) { location.replace(u.href); return; }
      // the page around us stays, and the sound with it: hand back what is held here now, rather than when the phone next sweeps up
      const held = new Set<ArrayBufferLike>(); scene.traverse((o) => { const m = o as THREE.InstancedMesh; for (const a of [...Object.values(m.geometry?.attributes ?? {}), m.geometry?.index, m.instanceMatrix, m.instanceColor]) { const b = ((a as THREE.InterleavedBufferAttribute | undefined)?.data ?? a as THREE.BufferAttribute | undefined)?.array?.buffer; if (b) held.add(b); } });
      spent(...held); shell.cross(home ? "far" : "home", u.search);
    }, 120);
  }
  /** At the foot of a bridge, on the land the visitor is on, the crossing begins. */
  const atCrossing = () => {
    if (!oneSide || crossing || !started) return;
    if (home && BRIDGES.some((b) => Math.hypot(pos.x - b.a[0], pos.z - b.a[1]) < 45)) fetchAhead(); // a short walk ahead of time
    if (busy()) return;
    for (const b of BRIDGES) {
      const [s, o] = onBridge(b, pos.x, pos.z); if (Math.abs(o) > b.half + 0.5) continue;
      if (home && s > -2 && s < 3) return cross(b.a[0] + b.dx * 2.6, b.a[1] + b.dz * 2.6, Math.atan2(-b.dx, -b.dz));
      if (!home && s > -1.5 && s < 1.2) return cross(b.a[0] - b.dx * 3.2, b.a[1] - b.dz * 3.2, Math.atan2(b.dx, b.dz));
    }
  };
  // the painting is looked at right here; its own page is one link away
  const voice = makeVoice(document.getElementById("lVoice") as HTMLButtonElement, { playing: (on) => { speaking = on; } });
  let speaking = false; // the island goes quiet, and the tour waits, while Ari talks
  const near = makeCloseLook({
    canvas, camera, renderer, loader, touch,
    calm: () => settings.calm,
    address: (f) => `#${(f.userData.work as Work).id}`,
    eye: (x, z) => walkH(x, z) + EYE,
    way: (a, b) => { const s = nav.stand(b.x, b.z), p = nav.route([a.x, a.z], s); return p && [...p.slice(0, -1), [b.x, b.z] as P2]; },
    leaveAt(at, facing, landed) {
      const e = new THREE.Euler().setFromQuaternion(facing, "YXZ"), back = landed ? 0.7 : 0;
      const [x, z] = nav.stand(at.x + Math.sin(e.y) * back, at.z + Math.cos(e.y) * back);
      pos.set(x, walkH(x, z) + EYE, z); yaw = e.y; pitch = 0;
    },
    sharp: (f) => (f.userData.work as Work).full[touch ? 0 : 1],
    margins: () => [touch ? 70 : 64, label.offsetHeight + (touch ? 44 : 52)],
    onOpen(f) {
      showLabel(f.userData.work as Work);
      document.body.classList.add("close");
      lHint.textContent = tour ? `Tour · ${tour.at + 1} of ${tour.stops.length} · zoom in to stay longer` : hints[1]; lLink.textContent = "Details";
      if (!shotMode) voice.at((f.userData.work as Work).id);
      input.fwd = input.side = 0; joy = null; drag = null; knob.style.transform = "";
      document.exitPointerLock?.();
    },
    onClose() {
      document.body.classList.remove("close");
      tour = null; ask.shut(); voice.at(null);
      if (!guided) opening?.own();
      lHint.textContent = hints[0]; lLink.textContent = "View painting";
      showLabel(null);
      lock();
    },
  });
  const walls = makeWalls(NO_PAINTINGS ? [] : hung, loader, { most: !lean ? 36 : tight ? 4 : 6, reach: !lean ? 34 : tight ? 8 : 10, lean, held: () => near.held, init: (t) => renderer.initTexture(t) });
  const openWork = (w: Work, record = true) => { const f = faceOf(w); stroll = null; if (record) opening?.own(); if (f) near.open(f, record); };
  const byId = (id?: string) => faces.find((f) => (f.userData.work as Work).id === id)?.userData.work as Work | undefined;
  document.getElementById("back")!.addEventListener("click", () => near.close());
  addEventListener("popstate", () => {
    const w = byId(page.history.state?.work);
    if (!w) near.close(false);
    else if (started) { const f = faceOf(w)!; if (near.on) near.go(f, false); else near.open(f, false); }
  });

  /* finding the way: doorways, bends and rooms joined up into routes */
  const ring = (cx: number, cz: number, r: number, n: number, a0 = 0): P2[] => Array.from({ length: n }, (_, i) => [cx + Math.sin(a0 + (i / n) * 6.2832) * r, cz + Math.cos(a0 + (i / n) * 6.2832) * r]);
  const line = (n: number, f: (t: number) => P2) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
  const nav = makeNav([
    ...line(5, (t) => [0, 59 - t * 17]), ...ring(0, HALL_Z, 5.6, 12), ...ring(0, HALL_Z, 8.2, 12), [0, 15], [0, 12], [0, 9.4], [0, 6.8],
    ...ring(0, 0, 5.4, 16), ...ring(0, 0, COL_R + 1.7, 24),
    ...[-1, 1].flatMap((sx) => [9.5, 12.4, 14.75, 16.2, 19.25, 22.6, 23.4, 26.9, 30.2, 31.1, 34.5, 37.9].map((x) => [sx * x, HALL_Z] as P2)), ...endPlaces(1), ...endPlaces(-1), ...[-1, 1].flatMap((sx) => [[47.6, -5.4], [47.5, -8.5], [41, -10], [34, -10.5], [27, -11], [20, -11], [14, -12]].map(([x, z]) => [sx * x, HALL_Z + z] as P2)), // from the foot of the far steps back to the rotunda
    ...line(14, (t) => { const z = -COL_R - 1 - t * (39.5 - 1); return [windX(z), z]; }), [0, -52.6], [0, -54.4], [0, -57], ...[-1, 1].flatMap((sx) => [[4, -50.6], [6.7, -53], [7, -57], [6.8, -60.5], [2.6, -64.2]].map(([x, z]) => [sx * x, z] as P2)), // and round the chapel to the bridge behind it
    ...[-1, 1].flatMap((sx) => line(10, (t) => { const x = COL_R + 1 + t * (THOLOS.x - COL_R - 6); return [sx * x, walkZ(x)] as P2; })), ...[-1, 1].map((sx) => [sx * THOLOS.x, THOLOS.z] as P2),
    ...HEADLAND_WALKS.flatMap((w) => w.flatMap(([x, z], i) => { // the middle of the path and both its sides, to pass a boulder that leans in
      if (i % 8 || i + 1 >= w.length) return [];
      const dx = w[i + 1][0] - x, dz = w[i + 1][1] - z, l = Math.hypot(dx, dz) / 1.2;
      return [[x, z], [x - dz / l, z + dx / l], [x + dz / l, z - dx / l]] as P2[];
    })), ...LOOKOUTS.flatMap((l) => ring(l.x, l.z, 3, 8)),
    ...[-1, 1].flatMap((sx) => [...ring(sx * THOLOS.x, THOLOS.z, 3.75, 16), ...ring(sx * THOLOS.x, THOLOS.z, 1.7, 8, Math.PI / 8), ...ring(sx * THOLOS.x, THOLOS.z, 4.9, 16)]),
  ], segs, circs, walkH, brink);

  /* moving from painting to painting, in the order they hang: Next and Previous pass every one, the tour stops at a few */
  const faceOf = (w: Work) => faces.find((f) => f.userData.work === w);
  scene.updateMatrixWorld(true);
  const HALLS = { x: HALL_X, z: HALL_Z, w: HALL_W, library: LIBRARY, house: HOUSE, open: OUTSIDE };
  const order = walkOrder(faces.map((f) => ({ f, at: f.getWorldPosition(new THREE.Vector3()), facing: f.getWorldDirection(new THREE.Vector3()) })), HALLS);
  const forSale = (o: (typeof order)[number]) => +((o.f.userData.work as Work).status === "available"), size = (o: (typeof order)[number]) => { const w = o.f.userData.work as Work; return w.w * w.h; };
  const highlights = tourStops(order, HALLS, (a, b) => forSale(b) - forSale(a) || size(b) - size(a));
  /** The library and the house come with the second land. */
  const standing = (o: (typeof order)[number]) => !!far || !acrossAt(o.at);
  /** The great room is fetched when it is needed: also for somebody who gets there from painting to painting. */
  const nearHouse = (at: number, stops: THREE.Mesh[]) => { if (stops.slice(at, at + 3).some((f) => inHouseAt(f.getWorldPosition(new THREE.Vector3())))) far?.expect(); };
  let tour: { stops: THREE.Mesh[]; at: number } | null = null;
  const DWELL = 9;
  function onward(by: number) {
    const now = near.face; if (!now) return;
    if (!tour) opening?.own();
    if (tour) {
      if (by > 0 && tour.at === tour.stops.length - 1) { near.close(); return; } // the tour ends where it stands
      tour.at = Math.max(0, tour.at + by); nearHouse(tour.at, tour.stops); if (tour.stops[tour.at] !== now) near.go(tour.stops[tour.at]);
      return;
    }
    const open = order.filter(standing), i = open.findIndex((o) => o.f === now);
    const next = (i + by + open.length) % open.length; nearHouse(by < 0 ? Math.max(0, next - 2) : next, open.map((o) => o.f));
    near.go(open[next].f);
  }
  function startTour() {
    if (tour || !started) return;
    hud.shut(); reader.shut(); post.shut(); join.shut(); mix.shut(); seat = null;
    opening?.own();
    const stops = highlights.filter(standing).map((o) => o.f);
    count.add("tours");
    // from a painting, the tour begins there or at its next stop further along
    const here = order.findIndex((o) => o.f === near.face);
    tour = { stops, at: Math.max(0, highlights.findIndex((o) => order.indexOf(o) >= here)) };
    nearHouse(tour.at, stops); near.go(stops[tour.at]);
  }

  if (!shotMode) countPage();
  const count = makeCount(!shotMode && location.hostname !== "localhost" && !uncounted());
  const ask = makeAsk({ onSent: () => count.add("enquiries") });
  document.getElementById("lAsk")!.addEventListener("click", () => { const w = near.face?.userData.work as Work | undefined; if (w) ask.open(w); });

  /* a live opening, when the visitor came by its link */
  const code = params.get("opening") ?? "", liveAt = (shotMode && params.get("live")) || LIVE_URL;
  let guided = false; // the host is moving this visitor, not the visitor
  const opening = liveAt && /^[a-z0-9]{10}$/.test(code) ? makeOpening({
    url: liveAt, code, scene, eye: (x, z) => walkH(x, z) + EYE,
    me: () => { const p = near.away ? camera.position : pos; return { x: p.x, z: p.z, yaw: Math.atan2(Math.sin(yaw), Math.cos(yaw)) }; },
    look(id) {
      if (busy() || ask.shown) return;
      const w = byId(id ?? undefined); stroll = null; tour = null; guided = true;
      if (w) near.go(faceOf(w)!, false); else if (near.on) near.close(false);
      guided = false;
    },
    walkBeside([x, z], facing, by) {
      if (near.away || busy()) return;
      // a loose half circle behind the host, looking the same way
      const a = facing + ((by % 5) - 2) * 0.5, d = 1.9 + (Math.floor(by / 5) % 3) * 0.7, to = nav.stand(x + Math.sin(a) * d, z + Math.cos(a) * d), path = nav.route([pos.x, pos.z], to);
      if (path) stroll = { path, i: 1, steer: true, idle: 0, quiet: true, facing };
    },
    stop: () => { stroll = null; },
    face: (id) => { const w = byId(id); return w && faceOf(w); }, looking: () => (near.on ? (near.face!.userData.work as Work).id : null),
  }) : null;
  canvas.addEventListener("pointermove", (e) => {
    if (!opening?.hosting || !near.on || near.travelling) return;
    ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
    const h = ray.intersectObject(near.face!, false)[0];
    if (h?.uv) opening.pointing(h.uv.x - 0.5, h.uv.y - 0.5); else opening.pointing();
  });

  /* the map */
  const places: Place[] = [
    { name: "Fountain", x: 0, z: 37, look: [0, 0], at: [0, 44.5] }, { name: "Rotunda", x: 0, z: 6, look: [0, -9], at: [0, -22] },
    { name: "East gallery", x: 16.5, z: HALL_Z, look: [40, HALL_Z], at: [63, 13] }, { name: "West gallery", x: -16.5, z: HALL_Z, look: [-40, HALL_Z], at: [-63, 13] },
    { name: "Chapel", x: 0, z: -48.5, look: [0, -57], at: [0, -64] }, { name: "West lookout", x: LOOKOUTS[0].x + 2.5, z: LOOKOUTS[0].z - 1, look: [0, 0], at: [-129.5, 58.5] },
    { name: "East lookout", x: LOOKOUTS[1].x - 2.5, z: LOOKOUTS[1].z + 0.5, look: [0, -40], at: [80.5, -66] }, { name: "Arrival", x: 0, z: 56, look: [0, 0], at: [59.5, 67] },
  ];
  const openMap = () => { if (!started || near.away) return; document.exitPointerLock?.(); hud.open(); if (oneSide && home) fetchAhead(); };
  /** A jump from the map: on a phone, a place on the other land means crossing there. */
  const goTo = (p: Place) => { if (oneSide && (edge(p.x, p.z) < 0) === home) return cross(p.x, p.z, Math.atan2(p.x - p.look[0], p.z - p.look[1])); stroll = null; seat = null; opening?.own(); pos.set(p.x, walkH(p.x, p.z) + EYE, p.z); yaw = Math.atan2(p.x - p.look[0], p.z - p.look[1]); pitch = 0.02; savePos(); };
  const hud = makeHud({
    settings, places, where: () => ({ x: pos.x, z: pos.z, yaw }),
    goTo,
    onOpen() { keys.clear(); input.fwd = input.side = 0; showLabel(null); }, onClose: () => lock(), changed: () => sound.start(),
  });
  /** Ideas from the Philosophy page that this visitor has come upon: each lights a point of the star in Vatel's library. */
  const found = new Set<string>(); try { (localStorage.getItem("ouranos-found") ?? "").split(" ").filter(Boolean).forEach((k) => found.add(k)); } catch { /* private window */ }
  const reader = makeReader({ onOpen() { document.exitPointerLock?.(); keys.clear(); input.fwd = input.side = 0; stroll = null; showLabel(null); }, onClose: () => lock(), calm: () => settings.calm, rustle: () => sound.paper(), found(idea) { if (found.has(idea)) return; found.add(idea); far?.shine(idea); try { localStorage.setItem("ouranos-found", [...found].join(" ")); } catch { /* private window */ } } });
  const busy = () => hud.shown || reader.shown || post.shown || join.shown || mix.shown || !!spy?.on;
  const ourSound = { on: () => settings.sound, hush: () => speaking, fountains: [{ x: 0, z: HALL_Z, gain: 0.5 }, { x: 0, z: 0, gain: 0.1 }] }, sound = shell ? borrowed(shell.sound, ourSound) : makeSound(ourSound);
  const halt = () => { document.exitPointerLock?.(); keys.clear(); input.fwd = input.side = 0; stroll = null; showLabel(null); };
  let made: Places | null = null, seat: Seat | null = null, below: Below | null = null;
  const post = makePost({ onClose: () => lock(), onSent() { letterbox?.posted(); sound.paper(); } }), join = makeJoin({ onClose: () => lock(), onSent: () => sound.paper() }), mix = makeMix({ onClose: () => lock(), stirred: (dabs) => made?.stirred(dabs), dab: () => sound.click() });
  /** Get up from a bench, a step in front of it. */
  const rise = () => { if (!seat) return; pos.x += Math.sin(seat.look) * 0.75; pos.z += Math.cos(seat.look) * 0.75; seat = null; };
  /** Things that can be done rather than read. */
  const deeds: Readable[] = [];
  let frame: ReturnType<typeof makeFrame> | null = null, tools!: Kit, letterbox: ReturnType<typeof makeLetterbox> | null = null, mirror: ReturnType<typeof makeMirrorOfLight> | null = null;
  /* the second land, once this one is up: built a little in each frame, while the visitor looks around */
  const farUp = (async () => {
    await (shotMode ? treesReady : islandUp.then(() => treesReady)); await rest(400);
    const { makeFar, makeFarView } = await import("./ouranos/far");
    const kit: Kit = tools = {
      scene, fancy, sun: SUN_DIR, segs, circs, gates, mats: { marble, stone, gold, whitewash, wall: wallMat, rock: rockMat }, dice: mulberry32, nm, surface: surfaceDetail, scan: scanTex, picture: canvasTex,
      shadowed, pierced, arched, wallWith, mason: makeMason, paving: pavingMeshes, homeGround: groundH, around, reshade: () => { renderer.shadowMap.needsUpdate = true; },
      grass: (field) => spread(sowGrass(scene, ...sown, field)), flowers: (n, meadow) => makeFlowers(scene, n, meadow), grow: growTrees, blossom: async (ms) => { await growViolet(ms); renderer.shadowMap.needsUpdate = true; }, willow: async (ms) => { await growWillow(ms); renderer.shadowMap.needsUpdate = true; }, cedar: async (ms) => { await growCedar(ms); renderer.shadowMap.needsUpdate = true; }, sway: swayMaterial, calm: () => settings.calm, rest, alone, pictures: () => Promise.race([Promise.all(texWaits), new Promise((r) => setTimeout(r, 8000))]), boulders: (ms, cs) => setBoulders(scene, ms, cs, FAR_GROUND), planted: PLANTED,
    };
    if (home) { const l = LOOKOUTS[0], x = l.x + 1.3, z = l.z + 3.55; letterbox = makeLetterbox(kit, { x, z, turn: Math.atan2(l.x - x, l.z - z) }); deeds.push({ kind: "deed", say: "Write a letter to Ari", act() { halt(); post.open(); }, x, z, y: letterbox.y, near: 1.8 }); }
    if (home) mirror = makeMirrorOfLight(kit, new THREE.Vector3(CHAPEL.x + 3.15 - 0.012, CHAPEL.h + 1.94, CHAPEL.z), -Math.PI / 2, CHAPEL.h + 0.3);
    const views = document.getElementById("views")!.dataset, picture = home ? makeFrame(scene, kit, views.frame!) : null;
    if (oneSide && home) { frame = picture; farView = await makeFarView(kit); onFar(); renderer.shadowMap.needsUpdate = true; return; } // the other land as bare ground, with its bridges and the outline of the house
    const land = await makeFar(kit, { baked: !params.has("raw"), whole: shotMode && !params.has("asneeded"), settled: () => settleDown(2500) });
    if (!shotMode) await rest(400); // the land's shapes are on the graphics chip now: let go of ours before the paths are worked out
    const castle = makeCastle(scene, land.scope.lens, asset("/models/floating-castle.webp"), views.castle!); frame = picture;
    spy = makeSpyglass({ camera, lens: land.scope.lens, castle, aim: land.scope.aim, calm: () => settings.calm, found: () => {}, onOpen() { land.scope.hide(true); keys.clear(); input.fwd = input.side = 0; stroll = null; showLabel(null); }, onClose() { land.scope.hide(false); lock(); } });
    deeds.push({ kind: "deed", say: "Look through the telescope", act: () => spy?.open(), x: TELESCOPE.x, z: TELESCOPE.z, y: land.scope.lens.y, near: 1.9 });
    const lamp = land.readables.find((r) => r.kind === "deed"); if (lamp) lamp.act = () => { land.lamp(); sound.click(); };
    sound.add([{ ...land.falls.rim, gain: 0.55 }, { ...land.falls.drips, gain: 0.05 }, ...land.falls.notes.map((n) => ({ ...n, gain: 0.3 }))]);
    // the sign over the star, once the ending has brought it
    if (!UNSEEN.picture) deeds.push({ kind: "deed", say: "Subscribe", act() { halt(); join.open(); }, x: LIBRARY.x, z: LIBRARY.z - 0.2, y: LIBRARY.y + LIBRARY.floor + 2.15, get near() { return land.ending > 0.7 ? 5 : 0; } });
    far = land; found.forEach((idea) => land.shine(idea));
    const usual = new THREE.Color(0xfbe3df), violet = new THREE.Color(0xa987dc);
    farLife = makeLife(scene, { homes: land.homes.slice(0, fancy ? 90 : 40), ground: (x, z) => land.floor(x, z) ?? 0, petals: fancy ? 60 : 30, indoors: land.indoors, tint: (x, z, c) => { c.copy(usual).lerp(violet, land.blossoming(x, z)); } });
    nav.add(land.walks);
    land.room.attach(inLibrary); land.dims(inLibrary, 0.24); inLibrary.visible = outdoors.visible = true;
    renderer.shadowMap.needsUpdate = true;
    onFar();
  })().finally(() => { settleDown(4000); settleDown(15000); }).catch((e) => console.error("Ouranos: the second land is missing", e));
  /* the other pages of the website as places, once everybody is well inside: they are small, and can wait */
  const placesUp = farUp.then(async () => {
    if (!far) return; if (!shotMode) await rest(started ? 1200 : 150); const { makePlaces } = await import("./ouranos/places");
    made = await makePlaces(scene, tools, JSON.parse(document.getElementById("places")!.textContent!), { sit(s) { stroll = null; seat = s; turnTo = s.look + Math.PI; }, seated: () => !!seat, mix() { halt(); mix.open(); }, play(what) { sound.play(what); sound.click(); } }, { baked: !params.has("raw") });
    nav.add(made.walks);
    mirror?.look(fancy ? 256 : 96); settleDown(2500);
  }).catch((e) => console.error("Ouranos: the places are missing", e));
  /* round four, under and behind: the caverns, the glasshouse and the courtyard. A phone builds each only on the way there */
  const belowUp = placesUp.then(async () => {
    if (!far) return; const { makeBelow } = await import("./ouranos/below");
    below = makeBelow(scene, tools, { baked: !params.has("raw"), whole: shotMode && !params.has("asneeded"), settled: () => settleDown(2500), from: pos });
    hud.add(below.places); await below.ready;
  }).catch((e) => console.error("Ouranos: round four is missing", e));
  void Promise.all([placesUp, belowUp]).finally(() => { scene.onBeforeRender = () => {}; });
  /** The second land has arrived: put it on the map. */
  function onFar() {
    hud.add([
      { name: "House on the hill", x: -31.5, z: -180.5, look: [-50, -200], at: [-50, -200] }, { name: "Vatel’s library", x: 80, z: -173.5, look: [80, -190], at: [82, -184] },
      { name: "West meadows", x: -166, z: -52, look: [-172, -50], at: [-150, -76] }, { name: "Lily pond", x: 27.6, z: -196.4, look: [46, -194], at: [40, -213] },
      { name: "Leaf maze", x: ARCH.x + Math.sin(ARCH.turn) * 5, z: ARCH.z + Math.cos(ARCH.turn) * 5, look: [MAZE.x, MAZE.z], at: [MAZE.x, MAZE.z], find: MAZE.r + 1.5 }, { name: "Pavilion", x: PAVILION.x + 5, z: PAVILION.z + 5, look: [PAVILION.x, PAVILION.z], at: [PAVILION.x, PAVILION.z], find: 5, dot: true },
      { name: "Five ponds", x: POND_STEPS[6][0], z: POND_STEPS[6][1], look: [PONDS[3].x, PONDS[3].z], at: [PONDS[2].x, PONDS[2].z], find: 9 }, { name: "Telescope", x: TELESCOPE.x - 0.4, z: TELESCOPE.z + 1.3, look: [TELESCOPE.x, TELESCOPE.z], find: 3, dot: true },
      { name: "Statue", x: STATUE.x + 2.6, z: STATUE.z + 1.4, look: [STATUE.x, STATUE.z], find: 3.5, dot: true }, { name: "Stream over the edge", x: 31.6, z: -177.4, look: [35, -172], at: [34.4, -175.4], find: 5, dot: true }, { name: "Cloister of years", x: 88.2, z: -146.4, look: [CLOISTER.x, CLOISTER.z], at: [CLOISTER.x, CLOISTER.z], find: 11 }, { name: "Studio", x: -137.6, z: -141.8, look: [STUDIO.x, STUDIO.z], at: [STUDIO.x, STUDIO.z], find: 5 }, { name: "Sky theatre", x: THEATRE.x - 9.4, z: THEATRE.z - 1, look: [THEATRE.x, THEATRE.z], at: [THEATRE.x + 4, THEATRE.z - 34], find: 9 }, { name: "Letterbox", x: LOOKOUTS[0].x + 0.9, z: LOOKOUTS[0].z + 1.9, look: [LOOKOUTS[0].x + 1.3, LOOKOUTS[0].z + 3.55], find: 2.6, dot: true },
      { name: "Empty frame", x: FRAME.x, z: FRAME.z, look: [FRAME.at.x, FRAME.at.z], at: [24, -64], find: 2.2, dot: true },
      ...["Shelter by the maze", "Shelter on the dry ridge", "Shelter by the long bridge", "Shelter under the pines", "Shelter by the pond"].map((name, i): Place => { const o = OUTSIDE[i]; return { name, x: o.x + Math.sin(o.turn) * 2.6, z: o.z + Math.cos(o.turn) * 2.6, look: [o.x, o.z], at: [o.x, o.z], find: 4.5, dot: true }; }),
    ]);
  }
  document.getElementById("mapBtn")!.addEventListener("click", openMap);
  document.getElementById("tourBtn")!.addEventListener("click", startTour);
  document.getElementById("lNext")!.addEventListener("click", () => onward(1));
  document.getElementById("lPrev")!.addEventListener("click", () => onward(-1));
  const share = document.getElementById("lShare")!;
  share.addEventListener("click", async () => {
    const w = near.face?.userData.work as Work | undefined; if (!w) return;
    const url = `${location.origin}/gallery#${w.id}`; count.add("shares");
    if (touch && navigator.share) { navigator.share({ title: `${w.title} · Ari Zed`, url }).catch(() => {}); return; }
    try { await navigator.clipboard.writeText(url); share.textContent = "Link copied"; } catch { share.textContent = "Copy failed"; }
    setTimeout(() => { share.textContent = "Share"; }, 1800);
  });

  /* on a phone, tap the ground to walk there */
  let stroll: { path: P2[]; i: number; steer: boolean; idle: number; quiet?: boolean; facing?: number } | null = null;
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.3, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }));
  marker.visible = false; marker.renderOrder = 3; scene.add(marker);
  function walkTo(x: number, y: number) {
    ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
    const p = new THREE.Vector3();
    for (let d = 1; d < 45; d += 0.15) {
      ray.ray.at(d, p);
      if (p.y > walkH(p.x, p.z)) continue;
      if (brink(p.x, p.z) < 1.2 || hidden(d - 0.3)) return;
      const to = nav.stand(p.x, p.z), path = nav.route([pos.x, pos.z], to);
      if (!path) return;
      opening?.own();
      stroll = { path, i: 1, steer: true, idle: 0 };
      marker.position.set(to[0], walkH(to[0], to[1]) + 0.06, to[1]); marker.visible = true;
      return;
    }
  }
  lLink.addEventListener("click", savePos);
  addEventListener("pagehide", savePos);

  /* intro */
  const intro = document.getElementById("intro")!;
  let started = false;
  enter.addEventListener("click", () => {
    started = true;
    // zoomed in by a stray double tap on the entry screen: back to the whole screen before walking
    if ((page.visualViewport?.scale ?? 1) > 1.01) { const v = page.document.querySelector<HTMLMetaElement>('meta[name="viewport"]'); if (v) { const was = v.content; v.content = "width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1"; setTimeout(() => { v.content = was; }, 300); } }
    intro.classList.add("hidden");
    document.body.classList.add("inside");
    count.visit(touch);
    setTimeout(() => opening?.begin(), 600);
    const back = byId(page.history.state?.work); // coming back from a painting's page: carry on looking at it
    const sent = byId(decodeURIComponent(page.location.hash.slice(1))); // or following a link to a painting: start in front of it
    if (sent && !back) page.history.replaceState(null, "", page.location.pathname + page.location.search);
    const w = back ?? sent;
    if (w) {
      const f = faceOf(w)!, q = f.getWorldQuaternion(new THREE.Quaternion()), p = new THREE.Vector3(0, 0, 3.2).applyQuaternion(q).add(f.getWorldPosition(new THREE.Vector3())), [x, z] = nav.stand(p.x, p.z);
      pos.set(x, walkH(x, z) + EYE, z); yaw = new THREE.Euler().setFromQuaternion(q, "YXZ").y; pitch = 0;
      place(t0); openWork(w, !back);
    } else lock();
    const from = { x: pos.x, z: pos.z, yaw }, moved = () => Math.hypot(pos.x - from.x, pos.z - from.z) > 2.5;
    if (!w && !saved) hud.hints(touch
      ? [{ text: "Drag anywhere to look around", done: () => Math.abs(yaw - from.yaw) > 0.35 || moved() }, { text: "Tap the ground to walk there, or use the pad", done: moved }]
      : [{ text: "Move the mouse to look around", done: () => Math.abs(yaw - from.yaw) > 0.35 || moved() }, { text: "Walk with W A S D or the arrow keys", done: moved }]);
  });
  if (touch) document.getElementById("keys")!.textContent = "Move with the pad · drag to look · tap a painting to look closer";

  /* movement + collisions */
  const collide = () => {
    for (let it = 0; it < 2; it++) {
      for (const s of gates.some((k) => k.shut) ? [...segs, ...gates.filter((k) => k.shut)] : segs) {
        const vx = s.bx - s.ax, vz = s.bz - s.az;
        const t = Math.max(0, Math.min(1, ((pos.x - s.ax) * vx + (pos.z - s.az) * vz) / (vx * vx + vz * vz)));
        const cx = s.ax + vx * t, cz = s.az + vz * t;
        const dx = pos.x - cx, dz = pos.z - cz, d = Math.hypot(dx, dz), min = s.r + 0.3;
        if (d < min && d > 1e-6) { pos.x = cx + (dx / d) * min; pos.z = cz + (dz / d) * min; }
      }
      for (const c of circs) {
        const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz), min = c.r + 0.35;
        if (d < min && d > 1e-6) { pos.x = c.x + (dx / d) * min; pos.z = c.z + (dz / d) * min; }
      }
      const d = brink(pos.x, pos.z);
      if (d < 1.1) { const [a, b] = safe(pos.x, pos.z); pos.x += a * (1.1 - d); pos.z += b * (1.1 - d); }
    }
  };
  const t0 = 40;
  let turnTo: number | null = null; // a way to end up facing after a walk
  const fwdV = new THREE.Vector3(), sideV = new THREE.Vector3();
  let bob = 0;
  const step = (dt: number) => {
    let f = input.fwd, s = input.side, run = input.run;
    if (keys.has("KeyW") || keys.has("ArrowUp")) f += 1;
    if (keys.has("KeyS") || keys.has("ArrowDown")) f -= 1;
    if (keys.has("KeyA")) s -= 1;
    if (keys.has("KeyD")) s += 1;
    if (keys.has("ArrowLeft")) yaw += dt * 1.8;
    if (keys.has("ArrowRight")) yaw -= dt * 1.8;
    if (keys.has("ShiftLeft") || keys.has("ShiftRight")) run = true;
    if (f || s) { stroll = null; opening?.own(); } // taking over by hand
    if (stroll) {
      let [x, z] = stroll.path[stroll.i];
      if (Math.hypot(x - pos.x, z - pos.z) < (stroll.i < stroll.path.length - 1 ? 0.6 : 0.2) || stroll.idle > 0.7) {
        if (++stroll.i >= stroll.path.length || stroll.idle > 0.7) { turnTo = stroll.steer ? stroll.facing ?? null : null; stroll = null; } else [x, z] = stroll.path[stroll.i];
      }
      if (stroll) {
        const dir = Math.atan2(pos.x - x, pos.z - z), turn = Math.atan2(Math.sin(dir - yaw), Math.cos(dir - yaw));
        if (stroll.steer) yaw += turn * (1 - Math.exp(-dt * 3));
        const go = stroll.steer ? Math.max(0.25, Math.cos(turn)) : 1;
        f = Math.cos(turn) * go; s = -Math.sin(turn) * go;
      }
    }
    if (seat && (f || s || stroll)) rise();
    if (turnTo !== null) { const d = Math.atan2(Math.sin(turnTo - yaw), Math.cos(turnTo - yaw)); yaw += d * (1 - Math.exp(-dt * 2.5)); if (Math.abs(d) < 0.02 || stroll || f || s) turnTo = null; }
    marker.visible = !!stroll && !stroll.quiet;
    if (seat) { const k = 1 - Math.exp(-dt * 4); pos.x += (seat.x - pos.x) * k; pos.z += (seat.z - pos.z) * k; pos.y += (seat.y - pos.y) * k; return; }
    const l = Math.hypot(f, s);
    if (l > 1) { f /= l; s /= l; }
    const speed = run ? 8 : 4;
    fwdV.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    sideV.set(Math.cos(yaw), 0, -Math.sin(yaw));
    const ox = pos.x, oz = pos.z, oh = walkH(ox, oz);
    pos.addScaledVector(fwdV, f * speed * dt).addScaledVector(sideV, s * speed * dt);
    collide(); atCrossing();
    // too steep to climb: stay put
    const moved = Math.hypot(pos.x - ox, pos.z - oz);
    if (stroll) stroll.idle = moved < dt * 0.4 ? stroll.idle + dt : 0; // stuck: give up
    if (moved > 1e-4 && (walkH(pos.x, pos.z) - oh) / moved > 0.75) { pos.x = ox; pos.z = oz; }
    bob += Math.hypot(f, s) * dt * (run ? 11 : 7);
    pos.y = walkH(pos.x, pos.z) + EYE + Math.sin(bob) * 0.035 * Math.min(1, Math.hypot(f, s));
  };

  const sunDir = new THREE.Vector3();
  let sunInit = false;
  const ahead = new THREE.Vector3(0, 0, -1); // the way the visitor looks
  /* the evening, for those who choose it: the sun low and golden, less of the sky's light, warm windows, a fire, frogs and crickets */
  const DAY = { sun: sun.color.clone(), sky: hemi.color.clone(), ground: hemi.groundColor.clone() }, EVE = { sun: new THREE.Color(1.0, 0.55, 0.3), sky: new THREE.Color(0.48, 0.42, 0.72), ground: new THREE.Color(0.42, 0.28, 0.22) };
  let dusked = -1;
  const evening = (dt: number) => {
    const goal = settings.evening ? 1 : 0; DUSK.value = THREE.MathUtils.clamp(DUSK.value + Math.sign(goal - DUSK.value) * dt / (settings.calm ? 2 : 5), Math.min(goal, DUSK.value), Math.max(goal, DUSK.value));
    const d = DUSK.value, e = d * d * (3 - 2 * d); if (e === dusked) return; dusked = e;
    sun.intensity = 3.4 - 2.0 * e; sun.color.lerpColors(DAY.sun, EVE.sun, e); hemi.intensity = 0.36 - 0.17 * e; hemi.color.lerpColors(DAY.sky, EVE.sky, e); hemi.groundColor.lerpColors(DAY.ground, EVE.ground, e);
    scene.environmentIntensity = 0.3 - 0.15 * e; renderer.toneMappingExposure = EXPOSURE * (1 - 0.06 * e); if (below) below.evening = e;
    if (e === 0 || e === 1) { far?.remirror(e); mirrors = true; } // the water mirrors the light as it now is
  };
  const place = (t: number, dt = 0) => {
    evening(dt);
    camera.position.copy(pos);
    camera.rotation.set(pitch, yaw, 0, "YXZ");
    if (far && !settings.calm) { const [x, y, z, lean] = far.sway(pos.x, pos.z); camera.position.x += x * 0.8; camera.position.y += y; camera.position.z += z * 0.8; camera.rotation.z = lean * 0.4; } // the rope bridge carries the visitor along
    near.update(dt); frame?.update(dt, camera.position); spy?.update(t, dt);
    sky.position.set(camera.position.x, 0, camera.position.z);
    const w = worm(t);
    // a fixed afternoon sun from the south-west: steady, believable shadows (the creature no longer drives the light)
    if (!sunInit) {
      sunDir.copy(SUN_DIR); sunInit = true;
      sun.position.copy(sunDir).multiplyScalar(200);
      skyLight.uniforms.uWorm.value.copy(sunDir);
      renderer.shadowMap.needsUpdate = true;
    }
    skyLight.uniforms.uTime.value = t;
    fountain(t);
    grass(camera.position);
    plantUpdate(camera);
    rocks(t);
    birds(t);
    { const away = !!far && edge(camera.position.x, camera.position.z) < -6; life(t, camera.position, !away); farLife?.(t, camera.position, away); }
    made?.update(t, dt, camera.position); below?.update(t, dt, camera.position); letterbox?.update(dt); mirror?.update(t, camera.position);
    far?.update(t, dt, camera.position, camera.getWorldDirection(ahead)); farView?.update(t, camera.position); inHouse.visible = !!far?.great;
    for (const s of small) s.o.visible = s.on === HOME_GROUND ? edge(camera.position.x, camera.position.z) > -40 : !!far && far.edge(camera.position.x, camera.position.z) > -40;
    cloudTime.value = t; clouds(camera.position);
  };

  const resize = () => {
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 1 ? 82 : 70;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight, false);
    composer?.setSize(innerWidth, innerHeight);
  };
  addEventListener("resize", resize);

  for (const kind of ["pointerup", "touchend", "keydown", "click"]) addEventListener(kind, () => { if ((started || crossed) && !crossing) sound.start(); }); // also a tap while the other island loads
  /** What can be heard from where the visitor is. */
  const ears = (): Ears => {
    const { x, z } = camera.position, d = Math.hypot(x, z), away = far && (edge(x, z) < 0 || far.edge(x, z) > 0) ? far : null, lz = Math.abs(x) - HALL_X, s = THREE.MathUtils.smoothstep;
    const hall = Math.abs(z - HALL_Z) < HALL_W / 2 ? s(lz, -1, 4) * (1 - s(lz, HALL_IN - 1, HALL_IN + 1)) : 0, chapel = Math.abs(x) < 3.2 && Math.abs(z - CHAPEL.z) < 3.2 ? 0.8 : 0, dome = 0.62 * (1 - s(d, ROT_R - 2, ROT_R + 0.5));
    return { x, z, yaw: new THREE.Euler().setFromQuaternion(camera.quaternion, "YXZ").y, indoors: Math.max(hall * 0.92, chapel, dome, away?.indoors(x, z) || made?.indoors(x, z) ? 0.85 : 0), height: s(d, 55, 95), ground: away ? (away.planks(x, z) ? "wood" : away.paved(x, z) ? "stone" : "grass") : hall > 0 && lz > 0 ? "wood" : inCourt(x, z) || inHall(x, z) || d < COL_R + 2.3 || chapel || isPath(x, z) ? "stone" : "grass", birds: away?.birds, still: made?.still, radio: made?.near(x, z), evening: DUSK.value, frogs: away ? Math.max(1 / (1 + (Math.hypot(x - 44, z + 194.5) / 16) ** 2), ...PONDS.map((p) => 0.6 / (1 + (Math.hypot(x - p.x, z - p.z) / 7) ** 2))) : 0.25 / (1 + (Math.hypot(x, z - HALL_Z) / 14) ** 2), clock: away && away.room.visible ? Math.hypot(x - away.clock.x, z - away.clock.z) : undefined };
  };
  const heard = new THREE.Vector3();
  /** What the visitor does, or has done for them, in this moment. */
  const live = (dt: number) => {
    if (started && !near.away && !busy()) step(dt); // otherwise standing still, looking closely or reading the map
    if (tour && near.rested > DWELL && !ask.shown && !speaking) onward(1);
    if (started && (far || oneSide) && !near.away) hud.visit(camera.position.x, camera.position.z);
    hud.tick(!started || near.away || busy());
    // the book on its lectern, or the letter, when the visitor stands before it and looks its way
    const from = (b: Readable) => Math.cos(Math.atan2(camera.position.x - b.x, camera.position.z - b.z) - yaw) - 0.12 * Math.hypot(b.x - camera.position.x, b.z - camera.position.z); // of several, the one looked at
    const read = seat ? null : [...deeds, ...(far?.readables ?? []), ...(made?.readables ?? [])].sort((a, b) => from(b) - from(a)).find((b) => Math.abs(b.y - camera.position.y) < 2.5 && Math.hypot(b.x - camera.position.x, b.z - camera.position.z) < b.near && Math.cos(Math.atan2(camera.position.x - b.x, camera.position.z - b.z) - yaw) > 0.75);
    reader.offer(read ?? null, !started || near.away || busy());
    count.looking(near.on && !near.travelling ? (near.face!.userData.work as Work).id : null, dt);
    const gone = Math.hypot(camera.position.x - heard.x, camera.position.z - heard.z); heard.copy(camera.position);
    opening?.update(performance.now() / 1000, dt);
    if (started && far) { const here = Math.hypot(camera.position.x - far.glade.x, camera.position.z - far.glade.z) < far.glade.r; if (here && !inRing) sound.bells(); inRing = here; }
    if (started) sound.update(dt, ears(), gone < 0.8 && (!near.away || near.travelling) ? gone : 0);
  };
  gauge = params.has("stats") ? makeGauge(renderer, scene, () => `${oneSide ? (home ? "home island" : "second island") : "both islands"} at ${pos.x.toFixed(0)}, ${pos.z.toFixed(0)}${tight ? " · lighter mode" : ""} · sound: ${sound.said()}`) : null;
  if (shotMode) {
    intro.classList.add("hidden");
    (window as any).__ouranos = {
      get far() { return far; }, get spy() { return spy; }, get frame() { return frame; },
      get made() { return made; }, get seat() { return seat; }, get mirror() { return mirror; }, post, mix, sit(s: Seat | null) { seat = s; if (s) pos.set(s.x, s.y, s.z); }, reader,
      ready: Promise.all([ready, baked, treesFine, cloudsReady, farUp, placesUp, belowUp, ...texWaits]),
      h: walkH,
      // walk in a straight line for a while with real collisions, and say where that ends
      walk(x: number, z: number, tx: number, tz: number, secs = 60) {
        pos.set(x, 0, z); input.fwd = 1;
        for (let i = 0; i < secs * 30 && Math.hypot(tx - pos.x, tz - pos.z) > 0.2; i++) { yaw = Math.atan2(pos.x - tx, pos.z - tz); step(1 / 30); }
        input.fwd = 0;
        return [pos.x, pos.z, Math.hypot(tx - pos.x, tz - pos.z)].map((v) => +v.toFixed(1));
      },
      // stagger about for a while, as a thumb on the pad does, and say where the floor gave way
      wander(x: number, z: number, secs: number, seed: number, dt = 0.05, run = true) {
        const r = mulberry32(seed), falls: number[][] = []; pos.set(x, walkH(x, z) + EYE, z); input.run = run; let turn = 0, go = r() * 6.28;
        for (let i = 0; i < secs / dt; i++) {
          if (i % Math.ceil(0.4 / dt) === 0) { turn = (r() - 0.5) * 5; if (r() < 0.15) go = r() * 6.28; }
          yaw = go += turn * dt; input.fwd = 1; const y = pos.y, ox = pos.x, oz = pos.z; step(dt);
          if (pos.y < y - 1.2 || !Number.isFinite(pos.y)) { falls.push([ox, oz, pos.x, pos.z, y, pos.y].map((v) => +v.toFixed(2))); pos.set(x, walkH(x, z) + EYE, z); }
        }
        input.fwd = 0; input.run = false; return falls;
      },
      // look closely at a painting, zoomed by a factor about a point of the screen
      close(id: string) { started = true; openWork(byId(id)!, false); for (let i = 0; i < 60; i++) place(40, 0.05); return near.state; },
      look: () => ({ ...near.state, travelling: near.travelling, yaw: new THREE.Euler().setFromQuaternion(camera.quaternion, "YXZ").y, work: (near.face?.userData.work as Work | undefined)?.id, pos: [pos.x, pos.z].map((v) => +v.toFixed(2)) }),
      route: (a: P2, b: P2) => nav.route(a, b),
      islands: () => nav.islands(), near: (x: number, z: number, r = 4) => circs.filter((c) => Math.hypot(c.x - x, c.z - z) < r + c.r), free: (x: number, z: number) => [nav.free(x, z), +walkH(x, z).toFixed(2)],
      patch: () => patches.slice(0, 8),
      stops: () => ({ all: order.map((o) => (o.f.userData.work as Work).id), at: order.map((o) => o.at.toArray().map((v) => +v.toFixed(2))), tour: highlights.map((o) => (o.f.userData.work as Work).id) }),
      visit: (id: string) => { started = true; near.go(faceOf(byId(id)!)!, false); },
      tour: () => { started = true; startTour(); }, onward,
      begin: () => { started = true; }, gauge: () => gauge?.update(Infinity), tris: (n = 20) => { const by = new Map<string, number>(); scene.traverse((ob) => { const m = ob as THREE.InstancedMesh; if (!m.isMesh || !m.visible) return; let v = true; for (let q: THREE.Object3D | null = m; q; q = q.parent) v &&= q.visible; if (!v) return; const g = m.geometry, tri = (g.index ? g.index.count : g.attributes.position.count) / 3 * (m.isInstancedMesh ? m.count : 1); let area = ""; for (let q: THREE.Object3D | null = m; q; q = q.parent) area ||= q.userData.area || q.name; const k = `${area} ${m.name} ${(m.material as THREE.Material).name ?? ""}`; by.set(k, (by.get(k) ?? 0) + tri); }); return [...by].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${Math.round(v / 1000)}k ${k}`); }, jump: (name: string) => { const p = hud.all().find((q) => q.name === name); if (p) goTo(p); return !!p; }, get side() { return oneSide ? (home ? "home" : "far") : "both"; }, get spot() { return [+pos.x.toFixed(1), +pos.z.toFixed(1), +yaw.toFixed(2)]; }, places: () => places.length,
      // the picture for the map, straight down from far above
      stand(x: number, z: number, facing: number) { pos.set(x, walkH(x, z) + EYE, z); yaw = facing; },
      get below() { return below; },
      /** Choose the evening, or the day, at once. */
      /** Light the whole star, for checks; nothing is kept. */
      seven() { for (const idea of IDEAS) if (!found.has(idea)) { found.add(idea); far?.shine(idea); } },
      get ending() { return far?.ending ?? 0; },
      /** Show the ending at once, for pictures. */
      end() { this.seven(); if (far) far.ending = 1; },
      evening(on: boolean) { settings.evening = on; DUSK.value = on ? 1 : 0; dusked = -1; evening(0); },
      great: () => !!far?.great, lit: () => { let n = 0; scene.traverse((o) => { if (o.name === "shine") n++; }); return n; },
      turn: (by: number) => { yaw += by; }, counted: () => count.peek(), opening: () => opening?.state(),
      sound: { start: () => sound.start(), at: (x: number, z: number, moved = 0) => { camera.position.set(x, 1.7, z); return sound.measure(ears(), moved); } },
      map() {
        const c = new THREE.PerspectiveCamera(2 * THREE.MathUtils.radToDeg(Math.atan(MAP.span / 2 / 1400)), 1, 100, 1700), fog = scene.fog;
        c.up.set(0, 0, -1); c.position.set(MAP.x, 1400, MAP.z); c.lookAt(MAP.x, 0, MAP.z); c.updateMatrixWorld();
        place(40); bakeEnv(); scene.fog = null; sky.visible = false; scene.background = new THREE.Color(0xc9d6ea);
        scene.traverse((ob) => { if (ob.userData.cloud || ob.userData.sky) ob.visible = false; });
        far?.update(40, 0, new THREE.Vector3(-42, 0, -130), ahead); for (const f of flyers) f.visible = false;
        plantUpdate(c); renderer.shadowMap.needsUpdate = true; for (const s of shadowOnly) s.visible = true;
        renderer.render(scene, c); scene.fog = fog;
      },
      tick(dt: number, show = true) { live(dt); place(40, dt); walls.update(camera.position, performance.now() / 1000); if (show) draw(); },
      info: () => ({ ...renderer.info.render }),
      // what the last frame spent its triangles on, heaviest first
      heavy(n = 14) {
        const view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)), out: [string, number][] = [];
        scene.traverseVisible((ob) => {
          const m = ob as THREE.InstancedMesh; if (!m.isMesh || (m.frustumCulled && !view.intersectsObject(m))) return;
          let area = ""; for (let q: THREE.Object3D | null = m; q; q = q.parent) area ||= q.userData.area ?? "";
          const g = m.geometry, k = Math.min(g.drawRange.count, (g.index ?? g.attributes.position).count) / 3 * (m.isInstancedMesh ? m.count : 1);
          out.push([`${area} ${(m.material as THREE.Material).name ?? ""} ${m.name || g.type + (m.isInstancedMesh ? " " + m.parent?.name + " " + (m.instanceMatrix.array as Float32Array).slice(12, 15).map(Math.round).join() : "")} x${m.isInstancedMesh ? m.count : 1} @${Math.round(m.position.x)},${Math.round(m.position.z)}`, Math.round(k)]);
        });
        const sum = new Map<string, number>(); for (const [k, v] of out) { const key = k.replace(/ x\d+ @.*/, (t) => (v > 3e4 ? t : "")); sum.set(key, (sum.get(key) ?? 0) + v); }
        return [...sum].sort((a, b) => b[1] - a[1]).slice(0, n);
      },
      /** What fills the memory: every picture and shape in the scene, in megabytes, heaviest first. */
      weigh(n = 30) {
        const seen = new Set<object>(), out: [string, number][] = [];
        scene.traverse((ob) => {
          const m = ob as THREE.InstancedMesh; if (!m.isMesh) return; let area = ""; for (let q: THREE.Object3D | null = m; q; q = q.parent) area ||= q.userData.area || q.name;
          let b = 0; for (const a of [...Object.values(m.geometry.attributes), m.geometry.index, m.isInstancedMesh ? m.instanceMatrix : null, m.isInstancedMesh ? m.instanceColor : null]) { const d = a && ((a as THREE.InterleavedBufferAttribute).data ?? a) as unknown as THREE.BufferAttribute; if (d && !seen.has(d)) { seen.add(d); b += d.count * ((d as unknown as THREE.InterleavedBuffer).stride ?? d.itemSize) * (d.array as Uint8Array).BYTES_PER_ELEMENT; // what the graphics chip holds, also when our own copy is gone
            } }
          out.push([`shape ${area} ${m.name} ${(m.material as THREE.Material).name ?? ""}`, b / 1048576]);
          for (const mat of [m.material].flat()) for (const t of [...Object.values(mat), ...Object.values((mat as THREE.ShaderMaterial).uniforms ?? {}).map((u) => u.value)]) if (t?.isTexture && !seen.has(t.source)) { seen.add(t.source); const i = t.image ?? {}; out.push([`picture ${String(i.src ?? "drawn here").split("/").pop()} ${i.width}x${i.height}`, ((i.width ?? 0) * (i.height ?? 0) * 4 * 1.33) / 1048576]); }
        });
        const sum = new Map<string, number>(); for (const [k, v] of out) sum.set(k, (sum.get(k) ?? 0) + v);
        return [...sum].sort((x, y) => y[1] - x[1]).slice(0, n).map(([k, v]) => `${v.toFixed(1)} ${k}`);
      },
      bake: () => exportForBake(scene, PLANTED),
      render(o: { x?: number; z?: number; y?: number; yaw?: number; pitch?: number; t?: number; lookWorm?: boolean; lookHead?: boolean; fov?: number; near?: number[]; noClouds?: boolean; keepShadow?: boolean; at?: [number, number, number]; to?: [number, number, number] }) {
        pos.set(o.x ?? pos.x, 0, o.z ?? pos.z); pos.y = walkH(pos.x, pos.z) + (o.y ?? EYE);
        yaw = o.yaw ?? yaw; pitch = o.pitch ?? pitch;
        if (o.fov) { camera.fov = o.fov; camera.updateProjectionMatrix(); }
        place(o.t ?? 40);
        bakeEnv();
        renderer.shadowMap.needsUpdate = !o.keepShadow;
        scene.traverse((ob) => { if (ob.userData.cloud) ob.visible = !o.noClouds; });
        if (o.near) {
          // test view: hover beside the creature's head, looking back at the mouth
          const wv = worm(o.t ?? 40);
          const off = new THREE.Vector3(...(o.near as [number, number, number]));
          pos.copy(wv.head).addScaledVector(wv.headDir, off.z).add(new THREE.Vector3(off.x, off.y, 0));
          const d = wv.head.clone().sub(pos); yaw = Math.atan2(-d.x, -d.z); pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
          place(o.t ?? 40); camera.position.copy(pos);
        }
        if (o.lookWorm) { const h = (o.lookHead ? worm(o.t ?? 40).head : worm(o.t ?? 40).mid).clone(); const d = h.clone().sub(pos); yaw = Math.atan2(-d.x, -d.z); pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); place(o.t ?? 40); }
        if (o.at && o.to) { camera.position.set(...o.at); camera.lookAt(...o.to); camera.updateMatrixWorld(); sky.position.set(camera.position.x, 0, camera.position.z); clouds(camera.position); plantUpdate(camera); grass(camera.position); far?.update(o.t ?? 40, 0, camera.position, camera.getWorldDirection(ahead)); below?.update(o.t ?? 40, 0, camera.position); made?.update(o.t ?? 40, 0, camera.position); for (const s of small) s.o.visible = s.on === HOME_GROUND ? edge(camera.position.x, camera.position.z) > -40 : !!far && far.edge(camera.position.x, camera.position.z) > -40; } // from anywhere, not only where one can stand
        if (mirrors) draw(); // the first picture is what the water mirrors
        draw();
      },
    };
    return;
  }

  const clock = new THREE.Clock();
  let t = 40;
  let lastPick = 0;
  let lastEnv = -100, saveAt = 0, still = 0, steady = 0;
  renderer.setAnimationLoop(() => {
    gauge?.update(performance.now());
    const gone = clock.getDelta(), dt = Math.min(0.05, gone), now = performance.now();
    t += dt;
    if (started && steady < 60 && (steady += Math.min(gone, 0.5)) >= 60) settled();
    live(dt);
    pace.frame(gone * 1000, now, started && !!(far ?? farView) && !near.away && !busy() && !document.hidden);
    if (now > saveAt) { saveAt = now + 2000; savePos(); } // a phone that closes the page gives no warning
    walls.update(camera.position, now / 1000);
    // while a phone's screen is covered by the book or the map, the island behind it keeps still, and the phone is free for the pages
    if (!busy()) still = 0; else if (lean && (still += dt) > 0.6 && !shadowDue()) return;
    if (!started) yaw += dt * 0.03; // slow turn behind the intro
    place(t, dt);
    foliageTime.value = t;
    // re-light from the sky as the creature moves (rarely on phones)
    if (t - lastEnv > 60) { lastEnv = t; bakeEnv(); }
    if (started && !touch && !near.away && !busy() && t - lastPick > 0.1) { lastPick = t; showLabel(pick(0, 0)); }
    draw();
  });
}
