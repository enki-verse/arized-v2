/** Small life: butterflies over the meadow, and petals coming down now and then around the visitor. */
import * as THREE from "three";

function wingTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d")!;
  // the right pair of wings, body at the left edge, head up; white where the instance colour shows
  const shape = () => { g.beginPath(); g.moveTo(2, 66); g.bezierCurveTo(20, 20, 84, -4, 120, 14); g.bezierCurveTo(126, 44, 92, 70, 62, 72); g.bezierCurveTo(100, 78, 98, 112, 66, 122); g.bezierCurveTo(36, 122, 12, 96, 2, 72); g.closePath(); };
  shape(); g.fillStyle = "#fff"; g.fill(); g.save(); g.clip();
  g.lineWidth = 11; g.strokeStyle = "#2a1c14"; shape(); g.stroke();
  g.lineWidth = 1.6; g.strokeStyle = "rgba(42,28,20,0.65)";
  for (const [x, y] of [[118, 18], [112, 40], [92, 58], [70, 8], [90, 84], [84, 112], [56, 120]]) { g.beginPath(); g.moveTo(4, 68); g.quadraticCurveTo(x * 0.5, (y + 68) / 2 - 6, x, y); g.stroke(); }
  g.fillStyle = "rgba(255,255,255,0.9)"; for (const [x, y] of [[112, 20], [114, 34], [88, 98], [76, 114]]) { g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); }
  g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function makeLife(scene: THREE.Scene, o: { homes: [number, number][]; ground: (x: number, z: number) => number; petals: number; indoors: (x: number, z: number) => boolean; /** The colour of the petals that fall around a place. */ tint?: (x: number, z: number, c: THREE.Color) => void }) {
  const r = (() => { let s = 77; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(); // its own dice, so nothing else on the island moves
  // two wings hinged on the body; the hinge turns in the vertex shader
  const wing = new THREE.PlaneGeometry(1, 1, 1, 1).translate(0.5, 0, 0).rotateX(-Math.PI / 2), left = wing.clone().scale(-1, 1, 1), geo = new THREE.BufferGeometry();
  const both = (n: "position" | "uv") => new Float32Array([...wing.attributes[n].array, ...left.attributes[n].array]);
  geo.setAttribute("position", new THREE.BufferAttribute(both("position"), 3)); geo.setAttribute("uv", new THREE.BufferAttribute(both("uv"), 2));
  geo.setIndex([...wing.index!.array, ...[...left.index!.array].map((i) => i + 4)]); geo.computeVertexNormals();
  const uT = { value: 0 };
  const mat = new THREE.MeshStandardMaterial({ map: wingTexture(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = uT;
    sh.vertexShader = "uniform float uT;\n" + sh.vertexShader.replace("#include <begin_vertex>", `
      float ph = float(gl_InstanceID) * 2.399, beat = sin(uT * 19.0 + ph), rest = smoothstep(0.55, 0.8, sin(uT * 0.7 + ph)); // now and then it glides on open wings
      float lift = mix(0.35 + 0.95 * beat, 0.25, rest);
      vec3 transformed = vec3(position.x * cos(lift), abs(position.x) * sin(lift), position.z);`);
  };
  const n = o.homes.length, flies = new THREE.InstancedMesh(geo, mat, n);
  flies.frustumCulled = false; scene.add(flies);
  const tints = [0xf2a93b, 0xf6e7b0, 0x8fb6e8, 0xe9724c, 0xffffff];
  const each = o.homes.map(([x, z], i) => { flies.setColorAt(i, new THREE.Color(tints[i % tints.length])); return { x, z, a: r() * 6.28, b: r() * 6.28, w: 1.6 + r() * 2.6, s: 0.045 + r() * 0.02, v: 0.35 + r() * 0.25 }; });

  const petalGeo = new THREE.PlaneGeometry(0.035, 0.05, 1, 2); { const p = petalGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getY(i)) * 0.35); petalGeo.computeVertexNormals(); }
  const petals = new THREE.InstancedMesh(petalGeo, new THREE.MeshStandardMaterial({ color: 0xfbe3df, roughness: 0.7, side: THREE.DoubleSide }), Math.max(1, o.petals));
  for (const im of [flies, petals]) im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); // both move, though not before a visitor is near
  petals.frustumCulled = false; scene.add(petals);
  const fall = Array.from({ length: o.petals }, () => ({ x: r() * 22, z: r() * 22, t: r() * 30, sp: 0.32 + r() * 0.25, a: r() * 6.28 }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), wrap = (v: number, c: number) => c + (((v - c) % 22) + 33) % 22 - 11;
  return (t: number, eye: THREE.Vector3, here = true) => {
    flies.visible = petals.visible = here; if (!here) return;
    uT.value = t; o.tint?.(eye.x, eye.z, petals.material.color);
    each.forEach((b, i) => {
      // a wandering figure round its own patch of flowers, with quick little ups and downs
      const at = (k: number) => [b.x + b.w * Math.sin(k * b.v + b.a) + 0.8 * Math.sin(k * 1.31 + b.b), b.z + b.w * Math.sin(k * b.v * 0.77 + b.b) + 0.8 * Math.cos(k * 1.13 + b.a)];
      const [x, z] = at(t), [x2, z2] = at(t + 0.15);
      p.set(x, o.ground(x, z) + 0.95 + 0.35 * Math.sin(t * 0.9 + b.a) + 0.07 * Math.sin(t * 6.1 + b.b), z);
      q.setFromEuler(e.set(0.25, Math.atan2(x - x2, z - z2), 0.15 * Math.sin(t * 2 + b.a), "YXZ"));
      flies.setMatrixAt(i, m.compose(p, q, s.setScalar(b.s * 1.6)));
    });
    flies.instanceMatrix.needsUpdate = true;
    fall.forEach((f, i) => {
      const x = wrap(f.x + t * 0.22 + 0.4 * Math.sin(t * 0.8 + f.a), eye.x), z = wrap(f.z + t * 0.12 + 0.4 * Math.cos(t * 0.7 + f.a), eye.z), g = o.ground(x, z), life = ((t * f.sp + f.t) % 9);
      p.set(x, g + 6.2 - life, z);
      const show = life < 6.15 && !o.indoors(x, z);
      q.setFromEuler(e.set(t * 1.7 + f.a, t * 0.9 + f.a, t * 1.3));
      petals.setMatrixAt(i, m.compose(p, q, s.setScalar(show ? 1 : 0)));
    });
    petals.instanceMatrix.needsUpdate = true;
  };
}
