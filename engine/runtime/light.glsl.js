// The light pass (§6.14) as a GLSL chunk any style's compositor can include, and the uniforms that feed it
// from a light state (engine/runtime/light.js). Every step is skipped when its value is neutral, so neutral
// light leaves every pixel exactly as it was.
//
// The chunk declares its uniforms and one function:
//   vec3 applyLight(vec3 col, vec2 px, float subject, float subjectBlur, vec3 inkColor)
// px is the pixel in frame coordinates (y down); `subject` is the subject plane's ink alpha there and
// `subjectBlur` the same alpha blurred by the backlight width (for the rim); the paper's relief is applied
// separately with lightRelief(), because it needs the paper's height at neighbouring texels.

export const LIGHT_GLSL = /* glsl */ `
uniform float uWarmth;
uniform float uExposure;
uniform float uFlash;
uniform vec3 uWarm;
uniform vec3 uCool;
uniform float uLightDir;
uniform float uLightElev;
uniform float uRelief;
uniform int uPoolCount;
uniform vec4 uPools[4];       // x, y, r in frame pixels; gain in stops
uniform float uPoolFlicker;    // stops added to every pool's gain now
uniform vec3 uBack;           // gain (stops), width (px), silhouette (0-1)
uniform vec4 uDapple;         // gain, scale, pattern (0 leaves, 1 window), unused
uniform vec2 uDappleShift;    // the pattern's drift and camera shift, in frame pixels
uniform float uVignette;
uniform vec2 uFrame;

float lightLuma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

vec3 tintOf(vec3 c) {
  vec3 t = c / max(lightLuma(c), 1e-4);
  return t;
}

uint lhash(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v.x ^ v.y ^ v.z;
}
float lrand(vec2 cell, float salt) {
  return float(lhash(uvec3(uvec2(ivec2(floor(cell)) + 32768), uint(salt))) & 0xffffffu) / 16777216.0;
}
float lnoise(vec2 p, float salt) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = lrand(i, salt);
  float b = lrand(i + vec2(1.0, 0.0), salt);
  float c = lrand(i + vec2(0.0, 1.0), salt);
  float d = lrand(i + vec2(1.0, 1.0), salt);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

// The shadow of leaves or window panes, 0 (shadow) … 1 (lit).
float dapplePattern(vec2 px) {
  vec2 p = (px + uDappleShift) / (180.0 * max(uDapple.y, 0.05));
  if (uDapple.z > 0.5) {
    vec2 cell = fract(p * vec2(1.0, 0.7));
    float bars = smoothstep(0.0, 0.06, cell.x) * smoothstep(1.0, 0.94, cell.x) * smoothstep(0.0, 0.08, cell.y) * smoothstep(1.0, 0.92, cell.y);
    return bars;
  }
  float n = 0.55 * lnoise(p * 1.7, 11.0) + 0.3 * lnoise(p * 3.9, 12.0) + 0.15 * lnoise(p * 8.3, 13.0);
  return smoothstep(0.38, 0.62, n);
}

vec3 applyLight(vec3 col, vec2 px, float subject, float subjectBlur, vec3 inkColor) {
  // backlight: the subject darkens toward the ink, and a rim around it brightens
  if (uBack.z > 0.0) col = mix(col, inkColor * col, subject * uBack.z);
  if (uBack.x > 0.0) {
    float rim = clamp(subjectBlur * (1.0 - subject) * 2.2, 0.0, 1.0);
    col *= exp2(uBack.x * rim);
  }
  // washes: warmth toward the warm or the cool token, keeping the brightness
  if (uWarmth > 0.0) col *= mix(vec3(1.0), tintOf(uWarm), clamp(uWarmth, 0.0, 1.0));
  if (uWarmth < 0.0) col *= mix(vec3(1.0), tintOf(uCool), clamp(-uWarmth, 0.0, 1.0));
  // pools of lamp light, in stops
  if (uPoolCount > 0) {
    float stops = 0.0;
    for (int i = 0; i < 4; i++) {
      if (i >= uPoolCount) break;
      vec4 pool = uPools[i];
      float d = length(px - pool.xy) / max(pool.z, 1.0);
      stops += (pool.w + uPoolFlicker) * exp(-d * d * 1.6);
    }
    col *= exp2(stops);
  }
  if (uDapple.x > 0.0) col *= mix(1.0 - uDapple.x, 1.0 + uDapple.x * 0.35, dapplePattern(px));
  // exposure, and a lightning flash (brighter and cooler)
  float stops = uExposure + uFlash;
  if (stops != 0.0) col *= exp2(stops);
  if (uFlash > 0.0) col = mix(col, col * tintOf(uCool), clamp(uFlash * 0.5, 0.0, 1.0));
  if (uVignette > 0.0) {
    vec2 q = (px / uFrame - 0.5) * vec2(uFrame.x / uFrame.y, 1.0);
    float r = length(q) / length(vec2(0.5 * uFrame.x / uFrame.y, 0.5));
    col *= 1.0 - uVignette * smoothstep(0.42, 1.0, r);
  }
  return col;
}
`;

const hexRgb = (hex) => {
  const h = String(hex).replace('#', '');
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255);
};

/**
 * Set the light uniforms from a light state.
 * @param {WebGL2RenderingContext} gl
 * @param {(name: string) => WebGLUniformLocation} u uniform lookup
 * @param {object} light from lightAt(), with pools already in frame pixels
 * @param {{ warm: string, cool: string, relief: number, size: { w, h }, dappleShift?: [number, number] }} style
 */
export function setLightUniforms(gl, u, light, style) {
  gl.uniform1f(u('uWarmth'), light.warmth ?? 0);
  gl.uniform1f(u('uExposure'), (light.exposure ?? 0) + (light.pools?.length ? 0 : light.flickerNow ?? 0));
  gl.uniform1f(u('uFlash'), light.flash ?? 0);
  gl.uniform3fv(u('uWarm'), hexRgb(style.warm ?? '#f6dcae'));
  gl.uniform3fv(u('uCool'), hexRgb(style.cool ?? '#c4d0e0'));
  gl.uniform1f(u('uLightDir'), ((light.dir ?? 205) * Math.PI) / 180);
  gl.uniform1f(u('uLightElev'), ((light.elevation ?? 18) * Math.PI) / 180);
  gl.uniform1f(u('uRelief'), light.relief ?? style.relief ?? 0);
  const pools = (light.pools ?? []).slice(0, 4);
  gl.uniform1i(u('uPoolCount'), pools.length);
  const flat = new Float32Array(16);
  pools.forEach((p, i) => flat.set([p.x, p.y, p.r, p.gain ?? 0.6], i * 4));
  gl.uniform4fv(u('uPools'), flat);
  gl.uniform1f(u('uPoolFlicker'), pools.length ? light.flickerNow ?? 0 : 0);
  const back = light.back ?? {};
  gl.uniform3f(u('uBack'), back.gain ?? 0, back.width ?? 0, back.silhouette ?? 0);
  const dapple = light.dapple ?? {};
  gl.uniform4f(u('uDapple'), dapple.gain ?? 0, dapple.scale ?? 1, dapple.pattern === 'window' ? 1 : 0, 0);
  gl.uniform2fv(u('uDappleShift'), style.dappleShift ?? [0, 0]);
  gl.uniform1f(u('uVignette'), light.vignette ?? 0);
  gl.uniform2f(u('uFrame'), style.size.w, style.size.h);
}
