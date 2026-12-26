/* How far into the evening it is, shared by every shader that changes with it: 0 is the day, 1 the evening that visitors can choose. */
export const DUSK = { value: 0 };
/** What the evening does to the light that the baked rooms and the ground take from the sky: less of it, and rosier. A GLSL line on `irradiance`. */
export const DUSK_LIGHT = "irradiance *= mix(vec3(1.0), vec3(0.42, 0.34, 0.42), uEve);";
/** Give a shader the evening, before its first line. */
export function withDusk(sh: { uniforms: Record<string, unknown>; fragmentShader: string }) { sh.uniforms.uEve = DUSK; sh.fragmentShader = "uniform float uEve;\n" + sh.fragmentShader; }
