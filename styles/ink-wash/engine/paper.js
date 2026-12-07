// Rice paper, made once at ready from the film's seed: a warm base tone, low-frequency mottling, long thin
// fibres and a fine tooth. It is drawn by a shader into a texture as wide as the scroll: rgb is the paper's
// colour, alpha its height (fibres raised, mottling soft), which the light pass reads for relief and the
// compositor for how far ink bleeds.

export const NOISE_GLSL = /* glsl */ `
uint phash(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v.x ^ v.y ^ v.z;
}
float prand(vec2 cell, uint salt) {
  return float(phash(uvec3(uvec2(ivec2(floor(cell)) + 65536), salt)) & 0xffffffu) / 16777216.0;
}
float pnoise(vec2 p, uint salt) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(prand(i, salt), prand(i + vec2(1.0, 0.0), salt), u.x), mix(prand(i + vec2(0.0, 1.0), salt), prand(i + vec2(1.0, 1.0), salt), u.x), u.y);
}
float pfbm(vec2 p, uint salt) {
  float sum = 0.0;
  float amp = 0.5;
  for (int o = 0; o < 5; o++) {
    sum += amp * pnoise(p, salt + uint(o) * 101u);
    p = p * 2.03 + vec2(17.1, 9.7);
    amp *= 0.5;
  }
  return sum / 0.96875;
}
`;

const VERT = /* glsl */ `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
uniform vec3 uBase;
uniform uint uSeed;
out vec4 outColor;
${NOISE_GLSL}
// distance from p to the segment a-b
float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}
// long, thin, slightly raised fibres scattered through the sheet
float fibres(vec2 px, uint salt, float cellSize, float minLen, float maxLen) {
  vec2 cell = floor(px / cellSize);
  float acc = 0.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 c = cell + vec2(float(i), float(j));
      for (int k = 0; k < 2; k++) {
        uint s = salt + uint(k) * 7919u;
        vec2 centre = (c + vec2(prand(c, s), prand(c, s + 1u))) * cellSize;
        float ang = prand(c, s + 2u) * 3.14159265;
        float len = mix(minLen, maxLen, prand(c, s + 3u));
        vec2 dir = vec2(cos(ang), sin(ang)) * len * 0.5;
        float width = mix(0.45, 1.25, prand(c, s + 4u));
        float bend = (prand(c, s + 5u) - 0.5) * 0.35;
        vec2 mid = centre + vec2(-dir.y, dir.x) * bend;
        float d = min(segDist(px, centre - dir, mid), segDist(px, mid, centre + dir));
        acc += exp(-(d * d) / (width * width)) * mix(0.35, 1.0, prand(c, s + 6u));
      }
    }
  }
  return clamp(acc, 0.0, 1.5);
}
void main() {
  vec2 px = gl_FragCoord.xy;
  float mottle = pfbm(px / 460.0, uSeed + 11u) - 0.5;
  float cloud = pfbm(px / 120.0, uSeed + 23u) - 0.5;
  float fib = fibres(px, uSeed + 37u, 92.0, 30.0, 140.0) + 0.3 * fibres(px, uSeed + 53u, 40.0, 8.0, 34.0);
  float tooth = prand(px, uSeed + 71u) - 0.5;
  vec3 col = uBase * (1.0 + 0.045 * mottle + 0.018 * cloud + 0.006 * fib + 0.01 * tooth);
  col.b *= 1.0 - 0.012 * mottle;
  float height = 0.5 + 0.22 * mottle + 0.1 * cloud + 0.03 * fib + 0.05 * tooth;
  outColor = vec4(clamp(col, 0.0, 1.0), clamp(height, 0.0, 1.0));
}
`;

export function compile(gl, vertSrc, fragSrc) {
  const make = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`ink wash shader: ${gl.getShaderInfoLog(s)}`);
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, make(gl.VERTEX_SHADER, vertSrc));
  gl.attachShader(program, make(gl.FRAGMENT_SHADER, fragSrc));
  gl.bindAttribLocation(program, 0, 'aPos');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`ink wash shader link: ${gl.getProgramInfoLog(program)}`);
  return program;
}

export { VERT };

const hexRgb = (hex) => {
  const h = String(hex).replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
};

/**
 * Make the paper texture.
 * @param {WebGL2RenderingContext} gl
 * @param {{ width: number, height: number, seed: number, base: string, quad: WebGLVertexArrayObject }} opts
 * @returns {WebGLTexture}
 */
export function makePaper(gl, { width, height, seed, base, quad }) {
  const max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const w = Math.min(max, Math.round(width));
  const h = Math.min(max, Math.round(height));
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  const program = compile(gl, VERT, FRAG);
  gl.useProgram(program);
  gl.uniform3fv(gl.getUniformLocation(program, 'uBase'), hexRgb(base));
  gl.uniform1ui(gl.getUniformLocation(program, 'uSeed'), seed >>> 0);
  gl.viewport(0, 0, w, h);
  gl.bindVertexArray(quad);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(fb);
  gl.deleteProgram(program);
  return { texture: tex, width: w, height: h };
}
