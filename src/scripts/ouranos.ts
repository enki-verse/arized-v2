/*
 * Ouranos: a walkable gallery on a floating island inside a cocoon of cloud,
 * lit by a vast glowing creature that drifts through the sky eating clouds.
 * Plain three.js, no physics engine: collisions are circles and segments.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";

type Work = {
  id: string; title: string; year: string; dims: string; medium: string;
  w: number; h: number; img: string; status: string; price: string | null;
};

const ISLAND_R = 70;
const WALK_R = 67.2;
const EYE = 1.7;
const ROT_R = 9; // rotunda inner apothem
const ROT_H = 5.6;
const COL_R = ROT_R + 3.2; // outer colonnade
const ROT_SIDES = 16;
const RING_R = 38; // garden stelae

const rand = mulberry32(7);
function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- small canvas textures ---------- */
function canvasTex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d")!, size);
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
const puffTex = () => canvasTex(256, (g, s) => {
  const rr = mulberry32(3);
  for (let i = 0; i < 26; i++) {
    const x = s * (0.25 + rr() * 0.5), y = s * (0.3 + rr() * 0.4), rad = s * (0.12 + rr() * 0.2);
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, "rgba(255,255,255,0.32)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  }
});
// Soft drop shadow behind each painting, after Ari's lightbox shadow.
const shadowTex = () => canvasTex(256, (g, s) => {
  g.filter = "blur(18px)";
  g.fillStyle = "rgba(0,0,0,0.85)";
  g.fillRect(s * 0.17, s * 0.15, s * 0.66, s * 0.7);
});

/* ---------- sky: a cocoon of moving cloud ---------- */
function makeSky() {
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
        float n = fbm(d*2.6 + vec3(t*0.008, 0.0, t*0.005));
        float m = fbm(d*6.0 + vec3(0.0, -t*0.012, 0.0) + n*1.6);
        float c = smoothstep(0.3, 0.78, n*0.55 + m*0.55);
        float glow = pow(max(dot(d, normalize(uWorm)), 0.0), 5.0);
        float halo = pow(max(dot(d, normalize(uWorm)), 0.0), 40.0);
        vec3 deep = vec3(0.07, 0.07, 0.20);
        vec3 mid = vec3(0.50, 0.50, 0.72);
        vec3 lit = vec3(0.95, 0.72, 0.50);
        vec3 col = mix(deep, mid, c);
        col = mix(col, lit, clamp(c*glow*0.8 + glow*0.15, 0.0, 0.85));
        col += vec3(1.0, 0.9, 0.7) * halo * 0.35;
        col *= 0.7 + 0.4*smoothstep(-0.7, 0.4, d.y);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 32), mat);
  mesh.renderOrder = -1;
  return { mesh, mat };
}

/* ---------- the island ---------- */
function isPath(x: number, z: number) {
  const r = Math.hypot(x, z);
  if (r < COL_R + 2.2) return true; // plaza around the rotunda
  if (r > 32 && r < 35.6) return true; // ring walk past the stelae
  if (Math.hypot(x, z - 22) < 5.4) return true; // fountain court
  if (Math.abs(x) < 1.9 || Math.abs(z) < 1.9) return r < 60; // four radial walks
  return Math.hypot(x, z + 56) < 9; // temple court
}
function makeGround() {
  const geo = new THREE.RingGeometry(0.01, ISLAND_R, 160, 90);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x, z);
    const n = Math.sin(x * 0.37) * Math.cos(z * 0.29) * 0.5 + Math.sin(x * 1.3 + z * 0.8) * 0.25;
    if (r < ROT_R) c.setRGB(0.93, 0.89, 0.82); // marble floor
    else if (isPath(x, z)) c.setRGB(0.80 + n * 0.03, 0.74 + n * 0.03, 0.64 + n * 0.02);
    else c.setRGB(0.22 + n * 0.04, 0.34 + n * 0.05, 0.16 + n * 0.03);
    if (r > ISLAND_R - 3) pos.setY(i, -(r - (ISLAND_R - 3)) * 0.4);
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const speck = canvasTex(256, (g2, sz) => {
    g2.fillStyle = "#fff"; g2.fillRect(0, 0, sz, sz);
    const rr = mulberry32(11);
    for (let i = 0; i < 5000; i++) {
      const v = 200 + Math.floor(rr() * 55);
      g2.fillStyle = `rgb(${v},${v},${v})`;
      g2.fillRect(rr() * sz, rr() * sz, 1 + rr() * 2, 1 + rr() * 2);
    }
  });
  speck.wrapS = speck.wrapT = THREE.RepeatWrapping;
  // RingGeometry UVs span the disc once; tile the speckle across it.
  speck.repeat.set(70, 70);
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, map: speck }));
  mesh.receiveShadow = true;
  return mesh;
}
function makeUnderside() {
  const pts: THREE.Vector2[] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = ISLAND_R * (1 - Math.pow(t, 0.75)) + 0.01;
    pts.push(new THREE.Vector2(r, -1.2 - t * 78));
  }
  const geo = new THREE.LatheGeometry(pts, 72);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const depth = Math.min(1, (-y - 1.2) / 12);
    const k = 1 + depth * (0.12 * Math.sin(a * 7 + y * 0.2) + 0.08 * Math.sin(a * 19 - y * 0.5) + (rand() - 0.5) * 0.06);
    pos.setX(i, x * k); pos.setZ(i, z * k);
    const s = 0.32 + 0.1 * Math.sin(y * 0.6 + a * 3);
    if (y > -3) col.set([0.32, 0.42, 0.24], i * 3); else col.set([s * 1.05, s * 0.9, s * 0.8], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
}

/* ---------- architecture ---------- */
const marble = new THREE.MeshStandardMaterial({ color: 0xefe7d8, roughness: 0.55 });
const stone = new THREE.MeshStandardMaterial({ color: 0xcdbba0, roughness: 0.85 });
const gold = new THREE.MeshStandardMaterial({ color: 0xd8a640, roughness: 0.35, metalness: 0.7, emissive: 0x3a2508 });
const wallMat = new THREE.MeshStandardMaterial({ color: 0xefe3cf, roughness: 0.9 });

function shadowed<T extends THREE.Object3D>(o: T) {
  o.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  return o;
}
function column(h = 6.4, r = 0.42) {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r, h, 20), marble);
  shaft.position.y = h / 2 + 0.3;
  const base = new THREE.Mesh(new THREE.BoxGeometry(r * 2.6, 0.3, r * 2.6), marble);
  base.position.y = 0.15;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(r * 2.5, 0.32, r * 2.5), marble);
  cap.position.y = h + 0.46;
  const echinus = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.2, r * 0.88, 0.25, 20), marble);
  echinus.position.y = h + 0.18;
  g.add(shaft, base, cap, echinus);
  return shadowed(g);
}

type Seg = { ax: number; az: number; bx: number; bz: number; r: number };
type Circ = { x: number; z: number; r: number };
const segs: Seg[] = [];
const circs: Circ[] = [];
const dirOf = (a: number) => [Math.sin(a), Math.cos(a)] as const;

function makeRotunda(scene: THREE.Scene) {
  const g = new THREE.Group();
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
    g.add(wall, skirting);
    const [ax, az] = dirOf(a - half), [bx, bz] = dirOf(a + half);
    const rr = ROT_R / Math.cos(half) + 0.3;
    segs.push({ ax: ax * rr, az: az * rr, bx: bx * rr, bz: bz * rr, r: 0.45 });
  }
  // outer colonnade
  for (let k = 0; k < ROT_SIDES; k++) {
    const a = (k + 0.5) * 2 * half;
    const [sx, sz] = dirOf(a);
    const c = column(H - 0.8, 0.36);
    c.position.set(sx * COL_R, 0, sz * COL_R);
    blobAt(c.position, 1.8);
    g.add(c);
    circs.push({ x: sx * COL_R, z: sz * COL_R, r: 0.45 });
  }
  const step = new THREE.Mesh(new THREE.CylinderGeometry(COL_R + 0.9, COL_R + 1.1, 0.14, 64), marble);
  step.position.y = 0.02;
  const entab = new THREE.Mesh(new THREE.CylinderGeometry(COL_R + 0.55, COL_R + 0.55, 0.8, 64, 1, true), marble);
  entab.position.y = H + 0.4;
  const roof = new THREE.Mesh(new THREE.RingGeometry(ROT_R + 0.3, COL_R + 0.6, 64), marble);
  roof.rotation.x = -Math.PI / 2; roof.position.y = H + 0.8;
  const roofUnder = new THREE.Mesh(new THREE.RingGeometry(ROT_R + 0.3, COL_R + 0.6, 64), marble);
  roofUnder.rotation.x = Math.PI / 2; roofUnder.position.y = H;
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(ROT_R + 0.6, ROT_R + 0.6, 1.3, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0xefe7d8, roughness: 0.6, side: THREE.DoubleSide }));
  drum.position.y = H + 0.65;
  const domeMat = new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: 0.55, side: THREE.DoubleSide });
  const R = ROT_R + 0.6, OC = 0.2;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 24, 0, Math.PI * 2, OC, Math.PI / 2 - OC), domeMat);
  dome.position.y = H + 1.3;
  const oculus = new THREE.Mesh(new THREE.TorusGeometry(R * Math.sin(OC), 0.18, 10, 48), gold);
  oculus.rotation.x = Math.PI / 2;
  oculus.position.y = H + 1.3 + R * Math.cos(OC);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.3, 0.4, 48), marble);
  rim.position.y = 0.2;
  const water = new THREE.Mesh(new THREE.CircleGeometry(2.0, 48), new THREE.MeshPhongMaterial({ color: 0x24425e, shininess: 120, specular: 0xffe9c0, emissive: 0x0b1626 }));
  water.rotation.x = -Math.PI / 2; water.position.y = 0.36;
  circs.push({ x: 0, z: 0, r: 2.4 });
  g.add(step, entab, roof, roofUnder, drum, dome, oculus, rim, water);
  scene.add(shadowed(g));
  step.castShadow = false;
  const inner = new THREE.PointLight(0xffe2b8, 55, 0, 2);
  inner.position.set(0, 4.6, 0);
  scene.add(inner);
}

function makeFountain(scene: THREE.Scene) {
  const g = new THREE.Group();
  g.position.set(0, 0, 22);
  blobAt(g.position, 9.5);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, 0.7, 48), marble);
  basin.position.y = 0.35;
  const water = new THREE.Mesh(new THREE.CircleGeometry(3.1, 48), new THREE.MeshPhongMaterial({ color: 0x2c5878, shininess: 140, specular: 0xfff0d0, emissive: 0x0c1a2a }));
  water.rotation.x = -Math.PI / 2; water.position.y = 0.66;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.45, 2.2, 20), marble);
  stem.position.y = 1.4;
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(1.2, 32, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), marble);
  bowl.position.y = 2.7;
  (bowl.material as THREE.Material).side = THREE.DoubleSide;
  g.add(basin, water, stem, bowl);
  scene.add(shadowed(g));
  circs.push({ x: 0, z: 22, r: 3.8 });
  // falling water
  const N = 700;
  const geo = new THREE.BufferGeometry();
  const p = new Float32Array(N * 3);
  geo.setAttribute("position", new THREE.BufferAttribute(p, 3));
  const seeds = Array.from({ length: N }, () => ({ a: rand() * Math.PI * 2, s: 0.8 + rand() * 0.6, o: rand() }));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xe6f4ff, size: 0.11, map: glowTex(), transparent: true, opacity: 0.85, depthWrite: false }));
  pts.position.copy(g.position);
  scene.add(pts);
  return (t: number) => {
    for (let i = 0; i < N; i++) {
      const sd = seeds[i];
      const u = (t * 0.9 * sd.s + sd.o) % 1;
      const jet = i % 3 === 0;
      if (jet) { // central jet
        const tt = u * 1.1;
        p[i * 3] = Math.cos(sd.a) * 0.12 * tt; p[i * 3 + 2] = Math.sin(sd.a) * 0.12 * tt;
        p[i * 3 + 1] = 2.8 + 4.2 * tt - 4.9 * tt * tt;
      } else { // overflow from the bowl
        const r = 1.2 + u * 0.45;
        p[i * 3] = Math.cos(sd.a) * r; p[i * 3 + 2] = Math.sin(sd.a) * r;
        p[i * 3 + 1] = 2.7 - u * u * 2.05;
      }
    }
    geo.attributes.position.needsUpdate = true;
  };
}

function makeTemple(scene: THREE.Scene) {
  const g = new THREE.Group();
  g.position.set(0, 0, -56);
  const steps = [7.4, 6.8, 6.2].map((r, i) => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.12, 48), marble);
    s.position.y = 0.06 + i * 0.12; return s;
  });
  g.add(...steps);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    const c = column(5.2, 0.36);
    c.position.set(Math.sin(a) * 5.4, 0.36, Math.cos(a) * 5.4);
    g.add(c);
    circs.push({ x: Math.sin(a) * 5.4, z: -56 + Math.cos(a) * 5.4, r: 0.45 });
  }
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 0.7, 48), marble);
  ring.position.y = 6.4;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(6, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), gold);
  dome.position.y = 6.75;
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), new THREE.MeshStandardMaterial({ color: 0xfff3d6, emissive: 0xffc870, emissiveIntensity: 1.6, roughness: 0.2 }));
  crystal.position.y = 2.2;
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 1.1, 24), marble);
  plinth.position.y = 0.9;
  const light = new THREE.PointLight(0xffd08a, 40, 18, 2);
  light.position.y = 2.4;
  g.add(ring, dome, crystal, plinth, light);
  circs.push({ x: 0, z: -56, r: 1.2 });
  scene.add(shadowed(g));
  crystal.castShadow = false;
  return (t: number) => { crystal.rotation.y = t * 0.4; crystal.position.y = 2.2 + Math.sin(t * 1.3) * 0.12; };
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
function foliageMaterial(map: THREE.Texture, sway = 0.05) {
  const m = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = foliageTime;
    sh.vertexShader = "uniform float uTime;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = instanceMatrix[3].xyz;
      #else
        vec3 ip = vec3(0.0);
      #endif
      float w = sin(uTime * 1.4 + ip.x * 0.31 + ip.z * 0.23 + position.y * 0.6) + 0.5 * sin(uTime * 2.7 + position.x * 2.0);
      transformed.xz += w * ${sway.toFixed(3)} * max(position.y, 0.0) * vec2(1.0, 0.6);`);
    sh.fragmentShader = sh.fragmentShader.replace("float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;", "float faceDirection = 1.0;");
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
  blobs.push(new THREE.Matrix4().compose(new THREE.Vector3(p.x, 0.03, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), new THREE.Vector3(size, sz ?? size, 1)));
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
function makeGrass(scene: THREE.Scene, count: number) {
  const parts = [0, 1, 2].map((k) => new THREE.PlaneGeometry(0.7, 0.5).translate(0, 0.25, 0).rotateY((k * Math.PI) / 3));
  const geo = mergeGeometries(parts)!;
  const nn = geo.attributes.normal as THREE.BufferAttribute;
  for (let k = 0; k < nn.count; k++) nn.setXYZ(k, 0, 1, 0);
  const mat = foliageMaterial(grassTexture(), 0.12);
  const ms: THREE.Matrix4[] = [];
  const cs: THREE.Color[] = [];
  for (let i = 0; i < count * 6 && ms.length < count; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * (ISLAND_R - 2.6);
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (r < COL_R + 2 || isPath(x, z)) continue;
    const s = 0.6 + rand() * 0.8;
    ms.push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand() * 6.28, 0)), new THREE.Vector3(s, s * (0.7 + rand() * 0.6), s)));
    cs.push(new THREE.Color().setHSL(0.24 + rand() * 0.05, 0.4, 0.45 + rand() * 0.15));
  }
  const im = new THREE.InstancedMesh(geo, mat, ms.length);
  ms.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, cs[i]); });
  im.receiveShadow = true;
  scene.add(im);
}

function makePlants(scene: THREE.Scene, fancy: boolean) {
  const spots: [number, number][] = [];
  const clear = (x: number, z: number, pad: number) => {
    const r = Math.hypot(x, z);
    if (r < 42 || r > ISLAND_R - 5) return false;
    if (r > RING_R - 2.5 && r < RING_R + 3) return false;
    for (const dx of [-pad, 0, pad]) for (const dz of [-pad, 0, pad]) if (isPath(x + dx, z + dz)) return false;
    return spots.every(([sx, sz]) => Math.hypot(sx - x, sz - z) > pad * 1.6);
  };
  const cyp: THREE.Matrix4[] = [], round: THREE.Matrix4[] = [];
  for (let tries = 0; tries < 4000 && spots.length < 110; tries++) {
    const a = rand() * Math.PI * 2, r = 42 + rand() * (ISLAND_R - 46);
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (!clear(x, z, 2.2)) continue;
    spots.push([x, z]);
    const s = 0.8 + rand() * 0.6;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand() * 6, 0)), new THREE.Vector3(s, s * (0.9 + rand() * 0.4), s));
    (rand() < 0.55 ? cyp : round).push(m);
    circs.push({ x, z, r: 0.6 * s });
  }
  // cypress rows along the radial walks
  for (let d = 40; d <= 58; d += 4.5) for (const side of [-1, 1]) for (const ang of [Math.PI / 2, -Math.PI / 2, Math.PI]) {
    const [sx, sz] = dirOf(ang);
    const x = sx * d + sz * side * 3.6, z = sz * d - sx * side * 3.6;
    cyp.push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion(), new THREE.Vector3(0.85, 1.05, 0.85)));
    circs.push({ x, z, r: 0.55 });
  }
  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.22, 2.2, 8).translate(0, 1.1, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4e3a2c, roughness: 1 });
  const leafTex = leafTexture();
  const leafMat = foliageMaterial(leafTex);
  const coreMat = new THREE.MeshStandardMaterial({ color: 0x3a5a2e, roughness: 1 });
  // Round trees: leaf cards scattered over a cluster of spheres, normals pointing out.
  const blobs: [number, number, number, number][] = [[0, 3.6, 0, 2.0], [1.3, 3.1, 0.4, 1.5], [-1.2, 3.2, -0.6, 1.4], [0.2, 4.7, -0.3, 1.3], [-0.4, 3.0, 1.2, 1.3]];
  const roundLeaves = cardCloud(190, () => {
    const [bx, by, bz, br] = blobs[Math.floor(rand() * blobs.length)];
    const v = randomDir().multiplyScalar(br * (0.6 + rand() * 0.45));
    return { p: v.clone().add(new THREE.Vector3(bx, by, bz)), n: v.normalize() };
  }, 1.3, 2.1);
  const roundCore = mergeGeometries(blobs.map(([x, y, z, r]) => new THREE.IcosahedronGeometry(r * 0.55, 2).translate(x, y, z)))!;
  // Cypress: cards over a slim flame-shaped volume.
  const prof = (y: number) => 0.95 * Math.sin(Math.PI * Math.min(1, Math.max(0, (y - 0.6) / 7.4))) ** 0.8 * (1 - 0.35 * (y / 8));
  const cypLeaves = cardCloud(170, () => {
    const y = 0.9 + rand() * 7.2;
    const a = rand() * Math.PI * 2, r = prof(y) * (0.6 + rand() * 0.45);
    const n = new THREE.Vector3(Math.cos(a), 0.35, Math.sin(a)).normalize();
    return { p: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), n };
  }, 0.8, 1.25);
  const cypCore = new THREE.LatheGeometry(Array.from({ length: 12 }, (_, i) => { const y = 0.7 + (i / 11) * 7.5; return new THREE.Vector2(prof(y) * 0.55, y); }), 10);
  const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, ms: THREE.Matrix4[], tint?: () => THREE.Color, cast = fancy) => {
    const im = new THREE.InstancedMesh(geo, mat, ms.length);
    ms.forEach((m, i) => { im.setMatrixAt(i, m); if (tint) im.setColorAt(i, tint()); });
    im.castShadow = cast; im.receiveShadow = true;
    scene.add(im);
    return im;
  };
  inst(trunkGeo, trunkMat, [...cyp, ...round]);
  inst(cypCore, coreMat, cyp, undefined, false);
  inst(roundCore, coreMat, round, undefined, false);
  inst(cypLeaves, leafMat, cyp, () => new THREE.Color().setHSL(0.30 + rand() * 0.04, 0.38, 0.36 + rand() * 0.06), true);
  inst(roundLeaves, leafMat, round, () => new THREE.Color().setHSL(0.22 + rand() * 0.08, 0.45, 0.5 + rand() * 0.1), true);
  // soft contact shadows under every tree
  for (const m of cyp) blobAt(m, 2.2);
  for (const m of round) blobAt(m, 4.4);
  // flowers in beds along the walks
  const fl: THREE.Matrix4[] = [];
  const flc: THREE.Color[] = [];
  const palette = [0xf2c14e, 0xfaf3ea, 0xe58fa8, 0xb48ee0, 0xf08a5d, 0xffd88a];
  for (let i = 0; i < 40000 && fl.length < 4200; i++) {
    const a = rand() * Math.PI * 2, r = COL_R + 2.5 + rand() * (ISLAND_R - COL_R - 8);
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (isPath(x, z)) continue;
    // keep to a narrow band beside a path
    if (!(isPath(x + 1.4, z) || isPath(x - 1.4, z) || isPath(x, z + 1.4) || isPath(x, z - 1.4))) continue;
    const s = 0.014 + rand() * 0.016;
    fl.push(new THREE.Matrix4().compose(new THREE.Vector3(x, 0.22 + rand() * 0.25, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s)));
    flc.push(new THREE.Color(palette[Math.floor(rand() * palette.length)]));
  }
  const fim = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.7 }), fl.length);
  fl.forEach((m, i) => { fim.setMatrixAt(i, m); fim.setColorAt(i, flc[i]); });
  scene.add(fim);
}

function makeBalustrade(scene: THREE.Scene) {
  const R = ISLAND_R - 2;
  const n = 260;
  const geo = new THREE.CylinderGeometry(0.07, 0.09, 0.75, 8).translate(0, 0.45, 0);
  const im = new THREE.InstancedMesh(geo, marble, n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    im.setMatrixAt(i, m.makeTranslation(Math.sin(a) * R, 0, Math.cos(a) * R));
  }
  im.castShadow = true;
  const rail = new THREE.Mesh(new THREE.TorusGeometry(R, 0.11, 6, 200), marble);
  rail.rotation.x = Math.PI / 2; rail.position.y = 0.88;
  rail.scale.z = 0.6;
  const base = new THREE.Mesh(new THREE.TorusGeometry(R, 0.14, 4, 200), marble);
  base.rotation.x = Math.PI / 2; base.position.y = 0.06;
  scene.add(im, rail, base);
}

function makeRocks(scene: THREE.Scene) {
  const rocks: { m: THREE.Mesh; y: number; p: number }[] = [];
  const mat = new THREE.MeshStandardMaterial({ color: 0x6d5a4e, roughness: 1, flatShading: true });
  for (let i = 0; i < 26; i++) {
    const a = rand() * Math.PI * 2, r = ISLAND_R + 25 + rand() * 80;
    const s = 1.5 + rand() * 6;
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), mat);
    m.scale.y = 0.6 + rand() * 0.8;
    const y = -70 + rand() * 50;
    m.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
    m.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    scene.add(m);
    rocks.push({ m, y, p: rand() * 6 });
  }
  return (t: number) => rocks.forEach((r) => { r.m.position.y = r.y + Math.sin(t * 0.2 + r.p) * 1.5; r.m.rotation.y += 0.0007; });
}

/* ---------- clouds the creature grazes on ---------- */
function makeClouds(scene: THREE.Scene) {
  const tex = puffTex();
  const sprites: { s: THREE.Sprite; base: number; eaten: number }[] = [];
  const place = (s: THREE.Sprite) => {
    const a = rand() * Math.PI * 2;
    const r = 95 + rand() * 260;
    const y = -140 + rand() * 260;
    s.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
  };
  for (let i = 0; i < 170; i++) {
    const tint = new THREE.Color().setHSL(0.72 + rand() * 0.18, 0.35, 0.7 + rand() * 0.2);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: tint, transparent: true, opacity: 0.85, depthWrite: false, fog: true }));
    place(s);
    const base = 50 + rand() * 110;
    s.scale.set(base, base * 0.62, 1);
    scene.add(s);
    sprites.push({ s, base, eaten: 1 });
  }
  return (head: THREE.Vector3, lightDir: THREE.Vector3) => {
    for (const c of sprites) {
      const d = c.s.position.distanceTo(head);
      if (d < 40) c.eaten = Math.max(0, c.eaten - 0.02);
      else if (c.eaten < 1) c.eaten = Math.min(1, c.eaten + 0.002);
      if (c.eaten <= 0.01) { place(c.s); c.eaten = 0.02; }
      const k = c.base * c.eaten;
      c.s.scale.set(k, k * 0.62, 1);
      // warm the side of the cloud bank nearest the creature
      const near = Math.max(0, 1 - d / 260);
      (c.s.material as THREE.SpriteMaterial).opacity = 0.55 + near * 0.35;
    }
    void lightDir;
  };
}

/* ---------- the great glowing worm ---------- */
function makeWorm(scene: THREE.Scene) {
  const N = 160, M = 20; // rings along the body, vertices around each ring
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array((N * M + 2) * 3);
  const nor = new Float32Array((N * M + 2) * 3);
  const along = new Float32Array(N * M + 2);
  const idx: number[] = [];
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < M; j++) {
    const a = i * M + j, b = i * M + ((j + 1) % M), c = (i + 1) * M + j, d = (i + 1) * M + ((j + 1) % M);
    idx.push(a, c, b, b, c, d);
  }
  const HEAD = N * M, TAIL = N * M + 1;
  for (let j = 0; j < M; j++) { idx.push(HEAD, j, (j + 1) % M); idx.push(TAIL, (N - 1) * M + ((j + 1) % M), (N - 1) * M + j); }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) along[i * M + j] = i / (N - 1);
  along[HEAD] = 0; along[TAIL] = 1;
  geo.setIndex(idx);
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  geo.setAttribute("along", new THREE.BufferAttribute(along, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      attribute float along; varying float vAlong; varying vec3 vN; varying vec3 vView;
      void main(){ vAlong = along; vec4 mv = modelViewMatrix * vec4(position,1.0);
        vN = normalize(normalMatrix * normal); vView = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      varying float vAlong; varying vec3 vN; varying vec3 vView; uniform float uTime;
      void main(){
        float facing = clamp(dot(normalize(vN), normalize(vView)), 0.0, 1.0);
        float rings = 0.5 + 0.5 * sin(vAlong * 260.0);
        float pulse = 0.5 + 0.5 * sin(vAlong * 18.0 - uTime * 1.4);
        vec3 core = vec3(1.0, 0.80, 0.52);
        vec3 body = mix(vec3(0.95, 0.55, 0.22), vec3(0.45, 0.70, 0.92), smoothstep(0.15, 1.0, vAlong));
        vec3 col = body * (0.7 + 0.3 * rings);
        col += core * pow(facing, 3.0) * (0.35 + 0.45 * pulse);
        col += vec3(1.0, 0.7, 0.4) * pow(1.0 - facing, 2.0) * 0.35;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const body = new THREE.Mesh(geo, mat);
  body.frustumCulled = false;
  scene.add(body);
  const glow = glowTex();
  const halos: THREE.Sprite[] = [];
  for (let i = 0; i < N; i += 8) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xffdcaa, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    s.userData.i = i;
    scene.add(s);
    halos.push(s);
  }
  const PERIOD = 300; // seconds per orbit
  const SPACING = 0.0105;
  const path = (a: number, out: THREE.Vector3) => {
    const r = 150 + 28 * Math.sin(a * 3 + 0.5);
    return out.set(Math.cos(a) * r, 62 + 30 * Math.sin(a * 2 + 1) + 8 * Math.sin(a * 7), Math.sin(a) * r);
  };
  const radius = (t: number) => {
    const headCap = Math.min(1, t * 14 + 0.25);
    return (1.4 + 6.8 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.04)), 0.6)) * Math.sqrt(headCap);
  };
  const P = Array.from({ length: N }, () => new THREE.Vector3());
  const T = new THREE.Vector3(), Nn = new THREE.Vector3(), B = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3();
  const head = new THREE.Vector3(), mid = new THREE.Vector3();
  return (time: number) => {
    const a0 = (time / PERIOD) * Math.PI * 2 + 0.6;
    for (let i = 0; i < N; i++) path(a0 - i * SPACING, P[i]);
    for (let i = 0; i < N; i++) {
      T.subVectors(P[Math.max(0, i - 1)], P[Math.min(N - 1, i + 1)]).normalize();
      Nn.crossVectors(T, up).normalize();
      B.crossVectors(Nn, T).normalize();
      const t = i / (N - 1);
      const r = radius(t) * (1 + 0.07 * Math.sin(time * 2 - i * 0.3));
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
    pos.set([P[0].x + T.x * 1.8, P[0].y + T.y * 1.8, P[0].z + T.z * 1.8], HEAD * 3); nor.set([T.x, T.y, T.z], HEAD * 3);
    T.subVectors(P[N - 1], P[N - 2]).normalize();
    pos.set([P[N - 1].x + T.x * 1.2, P[N - 1].y + T.y * 1.2, P[N - 1].z + T.z * 1.2], TAIL * 3); nor.set([T.x, T.y, T.z], TAIL * 3);
    geo.attributes.position.needsUpdate = true;
    geo.attributes.normal.needsUpdate = true;
    mat.uniforms.uTime.value = time;
    for (const s of halos) {
      const i = s.userData.i as number;
      s.position.copy(P[i]);
      const r = radius(i / (N - 1)) * 7;
      s.scale.set(r, r, 1);
    }
    head.copy(P[0]); mid.copy(P[Math.floor(N / 3)]);
    return { head, mid };
  };
}

/* ---------- paintings ---------- */
function makePainting(w: Work, loader: THREE.TextureLoader, maxAniso: number, onLoad: () => void, shadowT: THREE.Texture) {
  const g = new THREE.Group();
  const edge = new THREE.Mesh(new THREE.BoxGeometry(w.w, w.h, 0.045), new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.8 }));
  edge.position.z = 0.03; // canvas edge: z 0.0075 to 0.0525
  const mat = new THREE.MeshStandardMaterial({ color: 0x8a8070, roughness: 0.75, emissive: 0xffffff, emissiveIntensity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w.w, w.h), mat);
  face.position.z = 0.062;
  face.userData.work = w;
  loader.load(w.img, (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    mat.map = t; mat.emissiveMap = t; mat.color.set(0xffffff); mat.emissiveIntensity = 0.2;
    mat.needsUpdate = true;
    onLoad();
  }, undefined, () => onLoad());
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(w.w * 1.5 + 0.5, w.h * 1.45 + 0.6), new THREE.MeshBasicMaterial({ map: shadowT, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  sh.position.set(0, -0.16 - w.h * 0.04, 0.006);
  g.add(sh, edge, face);
  edge.castShadow = true;
  return { group: g, face };
}

/* ---------- controls ---------- */
type Input = { fwd: number; side: number; run: boolean };

export function start() {
  const canvas = document.getElementById("scene") as HTMLCanvasElement;
  const data = JSON.parse(document.getElementById("works")!.textContent || "{}") as { rotunda: Work[]; garden: Work[] };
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
  const fancy = !touch;
  renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.6 : 2));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x5a5a86, 110, 650);
  const camera = new THREE.PerspectiveCamera(innerWidth < innerHeight ? 82 : 70, innerWidth / innerHeight, 0.25, 1500);

  const sky = makeSky();
  scene.add(sky.mesh);
  scene.add(new THREE.HemisphereLight(0xc4c8ec, 0x8a7a60, 0.45));
  const sun = new THREE.DirectionalLight(0xffe2b8, 2.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(fancy ? 4096 : 1024, fancy ? 4096 : 1024);
  sun.shadow.radius = fancy ? 3 : 2;
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 10, far: 420 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  const island = new THREE.Group();
  island.add(makeGround(), makeUnderside());
  scene.add(island);
  makeRotunda(scene);
  const fountain = makeFountain(scene);
  const temple = makeTemple(scene);
  makePlants(scene, fancy);
  makeGrass(scene, fancy ? 16000 : 7000);
  makeBalustrade(scene);
  const rocks = makeRocks(scene);
  const clouds = makeClouds(scene);
  const worm = makeWorm(scene);

  // paintings
  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin("anonymous");
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const shadowT = shadowTex();
  const faces: THREE.Mesh[] = [];
  const total = data.rotunda.length + data.garden.length;
  let loaded = 0;
  const progress = document.getElementById("progress")!;
  const enter = document.getElementById("enter") as HTMLButtonElement;
  let readyResolve: () => void;
  const ready = new Promise<void>((r) => (readyResolve = r));
  const onLoad = () => {
    loaded++;
    progress.style.width = `${Math.round((loaded / total) * 100)}%`;
    if (loaded >= Math.ceil(total * 0.6)) { enter.disabled = false; enter.textContent = "Enter Ouranos"; }
    if (loaded === total) readyResolve();
  };
  setTimeout(() => { enter.disabled = false; enter.textContent = "Enter Ouranos"; }, 9000);

  const half = Math.PI / ROT_SIDES;
  data.rotunda.forEach((w, i) => {
    const k = i + 1;
    const a = k * 2 * half;
    const [sx, sz] = dirOf(a);
    const p = makePainting(w, loader, maxAniso, onLoad, shadowT);
    p.group.position.set(sx * ROT_R, Math.max(1.65, w.h / 2 + 0.55), sz * ROT_R);
    p.group.rotation.y = a + Math.PI;
    scene.add(p.group);
    faces.push(p.face);
  });
  data.garden.forEach((w, j) => {
    const a = ((j + 0.5) / data.garden.length) * Math.PI * 2;
    const [sx, sz] = dirOf(a);
    const sw = Math.max(1.9, w.w + 0.9), shh = Math.max(2.7, w.h + 1.5);
    const st = new THREE.Group();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(sw, shh, 0.5), stone);
    slab.position.y = shh / 2 + 0.3;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.4, 0.3, 0.9), marble);
    plinth.position.y = 0.15;
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.4, 0.28, 0.8), marble);
    cornice.position.y = shh + 0.44;
    st.add(slab, plinth, cornice);
    st.position.set(sx * RING_R, 0, sz * RING_R);
    blobs.push(new THREE.Matrix4().compose(new THREE.Vector3(st.position.x, 0.03, st.position.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, a + Math.PI, "YXZ")), new THREE.Vector3(sw + 1.6, 2.2, 1)));
    st.rotation.y = a + Math.PI;
    scene.add(shadowed(st));
    const p = makePainting(w, loader, maxAniso, onLoad, shadowT);
    p.group.position.set(0, Math.max(1.6, w.h / 2 + 0.85), 0.25);
    st.add(p.group);
    faces.push(p.face);
    // collider: the slab, as a segment across its width
    const tx = Math.cos(a), tz = -Math.sin(a);
    segs.push({ ax: sx * RING_R - tx * sw / 2, az: sz * RING_R - tz * sw / 2, bx: sx * RING_R + tx * sw / 2, bz: sz * RING_R + tz * sw / 2, r: 0.5 });
  });

  makeBlobs(scene);

  /* light from the sky itself: the cloud cocoon becomes an environment map */
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), sky.mat));
  let envRT: THREE.WebGLRenderTarget | null = null;
  const bakeEnv = () => {
    const next = pmrem.fromScene(envScene, 0.04, 1, 1000);
    scene.environment = next.texture;
    envRT?.dispose();
    envRT = next;
  };
  scene.environmentIntensity = 0.38;

  /* desktop: render through bloom and a gentle grade */
  let composer: EffectComposer | null = null;
  if (fancy) {
    const rt = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.4, 0.5, 0.95));
    composer.addPass(new ShaderPass({
      uniforms: { tDiffuse: { value: null } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
        void main(){ vec4 c = texture2D(tDiffuse, vUv);
          float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
          c.rgb = mix(vec3(l), c.rgb, 1.08);               // a touch more colour
          c.rgb *= mix(vec3(0.97, 0.98, 1.05), vec3(1.05, 1.0, 0.94), smoothstep(0.0, 0.8, l)); // cool shadows, warm lights
          float v = smoothstep(1.15, 0.35, length(vUv - 0.5) * 1.6);
          c.rgb *= mix(0.78, 1.0, v);
          gl_FragColor = c; }`,
    }));
    composer.addPass(new OutputPass());
  }
  const draw = () => (composer ? composer.render() : renderer.render(scene, camera));

  /* player */
  const saved = (() => { try { return JSON.parse(sessionStorage.getItem("ouranos-pos") || "null"); } catch { return null; } })();
  const pos = new THREE.Vector3(saved?.x ?? 0, EYE, saved?.z ?? 30);
  let yaw = saved?.yaw ?? 0, pitch = saved?.pitch ?? 0.02;
  const input: Input = { fwd: 0, side: 0, run: false };
  const keys = new Set<string>();
  addEventListener("keydown", (e) => { keys.add(e.code); if (e.code === "KeyE" && hover) openWork(hover); });
  addEventListener("keyup", (e) => keys.delete(e.code));
  addEventListener("blur", () => keys.clear());

  let locked = false;
  document.addEventListener("pointerlockchange", () => {
    locked = document.pointerLockElement === canvas;
    document.body.classList.toggle("locked", locked);
  });
  const look = (dx: number, dy: number, k: number) => {
    yaw -= dx * k;
    pitch = Math.max(-1.35, Math.min(1.35, pitch - dy * k));
  };
  addEventListener("mousemove", (e) => { if (locked) look(e.movementX, e.movementY, 0.0022); });
  let drag: { id: number; x: number; y: number; moved: number } | null = null;
  let joy: { id: number; cx: number; cy: number } | null = null;
  const joyEl = document.getElementById("joy")!;
  const knob = joyEl.firstElementChild as HTMLElement;
  canvas.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && !touch) {
      if (!locked && canvas.requestPointerLock) {
        if (hover && started) { openWork(hover); return; }
        canvas.requestPointerLock();
        return;
      }
      if (locked && hover) { openWork(hover); return; }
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
  lHint.textContent = touch ? "Tap another painting, or keep walking" : "Click or press E to open";
  let hover: Work | null = null;
  let pinned = false;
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
    return hit ? (hit.object.userData.work as Work) : null;
  };
  const tapAt = (x: number, y: number) => {
    const w = pick((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    pinned = !!w;
    showLabel(w);
  };
  const savePos = () => sessionStorage.setItem("ouranos-pos", JSON.stringify({ x: pos.x, z: pos.z, yaw, pitch }));
  const openWork = (w: Work) => { savePos(); document.exitPointerLock?.(); location.href = `/artworks/${w.id}`; };
  lLink.addEventListener("click", savePos);
  addEventListener("pagehide", savePos);

  /* intro */
  const intro = document.getElementById("intro")!;
  let started = false;
  enter.addEventListener("click", () => {
    started = true;
    intro.classList.add("hidden");
    if (!touch) canvas.requestPointerLock?.();
  });
  if (saved) { enter.textContent = "Return to Ouranos"; }
  if (touch) document.getElementById("keys")!.textContent = "Move with the pad · drag to look · tap a painting to see it";

  /* movement + collisions */
  const collide = () => {
    for (let it = 0; it < 2; it++) {
      for (const s of segs) {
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
      const r = Math.hypot(pos.x, pos.z);
      if (r > WALK_R) { pos.x *= WALK_R / r; pos.z *= WALK_R / r; }
    }
  };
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
    const l = Math.hypot(f, s);
    if (l > 1) { f /= l; s /= l; }
    const speed = run ? 8 : 4;
    fwdV.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    sideV.set(Math.cos(yaw), 0, -Math.sin(yaw));
    pos.addScaledVector(fwdV, f * speed * dt).addScaledVector(sideV, s * speed * dt);
    collide();
    bob += Math.hypot(f, s) * dt * (run ? 11 : 7);
    pos.y = EYE + Math.sin(bob) * 0.035 * Math.min(1, Math.hypot(f, s));
  };

  const lightDir = new THREE.Vector3();
  const place = (t: number) => {
    camera.position.copy(pos);
    camera.rotation.set(pitch, yaw, 0, "YXZ");
    const { head, mid } = worm(t);
    sun.position.copy(mid).setLength(200);
    lightDir.copy(mid).normalize();
    sky.mat.uniforms.uWorm.value.copy(head).normalize();
    sky.mat.uniforms.uTime.value = t;
    clouds(head, lightDir);
    fountain(t);
    temple(t);
    rocks(t);
  };

  const resize = () => {
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 1 ? 82 : 70;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight, false);
    composer?.setSize(innerWidth, innerHeight);
  };
  addEventListener("resize", resize);

  if (shotMode) {
    intro.classList.add("hidden");
    (window as any).__ouranos = {
      ready,
      render(o: { x?: number; z?: number; y?: number; yaw?: number; pitch?: number; t?: number; lookWorm?: boolean }) {
        pos.set(o.x ?? pos.x, o.y ?? EYE, o.z ?? pos.z);
        yaw = o.yaw ?? yaw; pitch = o.pitch ?? pitch;
        // Run the cloud grazing a little so the scene is in a settled state.
        place(o.t ?? 40);
        bakeEnv();
        if (o.lookWorm) { const h = worm(o.t ?? 40).mid; const d = h.clone().sub(pos); yaw = Math.atan2(-d.x, -d.z); pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); place(o.t ?? 40); }
        draw();
      },
    };
    return;
  }

  const clock = new THREE.Clock();
  let t = 40;
  let lastPick = 0;
  let lastEnv = -100;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(0.05, clock.getDelta());
    t += dt;
    if (started) step(dt);
    else yaw += dt * 0.03; // slow turn behind the intro
    place(t);
    foliageTime.value = t;
    // re-light from the sky as the creature moves (rarely on phones)
    if (t - lastEnv > (fancy ? 4 : 20)) { lastEnv = t; bakeEnv(); }
    if (started && t - lastPick > 0.1) {
      lastPick = t;
      if (!touch) showLabel(pick(0, 0));
      else if (pinned && hover) {
        // let a tapped label go once you walk away from the painting
        const still = faces.find((f) => f.userData.work === hover);
        if (still && still.getWorldPosition(new THREE.Vector3()).distanceTo(pos) > 12) { pinned = false; showLabel(null); }
      }
    }
    draw();
  });
}
