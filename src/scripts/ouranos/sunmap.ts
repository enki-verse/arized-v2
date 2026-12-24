/*
 * One sun, two lands. Its shadow map is a tall picture: the island fills a square of it, exactly as before, and the
 * second land has a strip of its own above, so neither loses sharpness to the other.
 */
import * as THREE from "three";

const STRIP = 0.6; // height of the second land's strip, as a share of the island's square
const TALL = 1 + STRIP;
type Frame = { left: number; right: number; top: number; bottom: number };

/** Split the sun's shadow map. Both frames are measured as the sun sees the world: metres across and up. */
export function splitShadow(sun: THREE.DirectionalLight, home: Frame, far: Frame) {
  const shadow = sun.shadow, cam = shadow.camera, cam2 = cam.clone();
  Object.assign(cam, home); Object.assign(cam2, far, { near: cam.near, far: cam.far });
  cam.updateProjectionMatrix(); cam2.updateProjectionMatrix();
  const views = [new THREE.Vector4(0, 0, 1, 1), new THREE.Vector4(0, 1, 1, STRIP)], cams = [cam, cam2], frusta = [new THREE.Frustum(), new THREE.Frustum()], m = new THREE.Matrix4(), extents = new THREE.Vector2(1, TALL);
  const set = shadow.updateMatrices.bind(shadow);
  Object.assign(shadow, {
    getViewportCount: () => 2,
    getFrameExtents: () => extents,
    getViewport: (i: number) => views[i],
    getCamera: (i = 0) => cams[i],
    getFrustum: (i = 0) => frusta[i],
    updateMatrices(light: THREE.Light) {
      set(light); // also places the first camera
      cam2.position.copy(cam.position); cam2.quaternion.copy(cam.quaternion); cam2.updateMatrixWorld();
      cams.forEach((c, i) => frusta[i].setFromProjectionMatrix(m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), c.coordinateSystem));
    },
  });
  // both frames face the same way, so a place in one is a stretch and a shift of its place in the other
  const w = home.right - home.left, h = home.top - home.bottom, w2 = far.right - far.left, h2 = far.top - far.bottom, f = (n: number) => n.toFixed(6);
  const ask = "getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;";
  const chunk = THREE.ShaderChunk.lights_fragment_begin;
  if (!chunk.includes(ask)) throw new Error("Ouranos: three.js has changed how it reads the sun's shadow map");
  THREE.ShaderChunk.lights_fragment_begin = chunk.replace(ask, ask.slice(0, -" : 1.0;".length).replace("shadowMapSize,", `shadowMapSize * vec2( 1.0, ${f(TALL)} ),`).replace("vDirectionalShadowCoord[ i ]", "sunPlace( vDirectionalShadowCoord[ i ] )") + " : 1.0;\n\t\t#ifdef ROOM_SUN\n\t\tdirectLight.color *= roomSun(); // through coloured glass, see library.ts\n\t\t#endif");
  THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace("#if NUM_DIR_LIGHT_SHADOWS > 0", `#if NUM_DIR_LIGHT_SHADOWS > 0
    vec4 sunPlace( vec4 c ) {
      const float e = 0.0008; // keep the soft edge of a lookup inside its own picture
      if ( c.x >= 0.0 && c.x <= 1.0 && c.y >= 0.0 && c.y <= 1.0 ) return vec4( c.x, min( c.y, 1.0 - e ) / ${f(TALL)}, c.zw );
      vec2 q = c.xy * vec2( ${f(w / w2)}, ${f(h / h2)} ) + vec2( ${f((home.left - far.left) / w2)}, ${f((home.bottom - far.bottom) / h2)} );
      if ( q.x < 0.0 || q.x > 1.0 || q.y < e || q.y > 1.0 ) return vec4( -1.0, -1.0, c.zw ); // open sky
      return vec4( q.x, ( 1.0 + q.y * ${f(STRIP)} ) / ${f(TALL)}, c.zw );
    }`);
}
