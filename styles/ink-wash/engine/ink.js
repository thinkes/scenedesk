// The ink-wash compositor: one WebGL2 pass that lays the shots' ink into the paper.
//
// Each shot paints two 2D layers: `near` (the subject plane and nearer) and `far` (farther than the subject).
// Ink is absorbed by the paper, multiplying it: a layer pixel with premultiplied colour c and coverage a turns
// the paper p into p * ((1 - a) + c). Ink bleeds a little along the paper's fibres and gathers at its edges, the
// far layer is softened, and the paper's own tooth and relief show through everything. Inside a transition the
// outgoing shot (A) and the incoming one (B) are mixed by the transition's mask. The light pass (shared,
// engine/runtime/light.glsl.js) comes last, then the `over` layer (subtitles), which no light or paper touches.
import { LIGHT_GLSL, setLightUniforms } from '../../../engine/runtime/light.glsl.js';
import { compile, NOISE_GLSL, VERT } from './paper.js';

/** Transition kinds the shader draws, by number. */
export const KINDS = {
  none: 0, crossfade: 1, 'ink-bloom': 2, 'paper-fade': 3, scroll: 4, 'ink-drip': 5, 'mist-dissolve': 6,
  'brush-sweep': 7, 'match-cut': 8, 'zoom-through': 9, 'foreground-pass': 10,
};

const FRAG = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uPaper;
uniform sampler2D uNearA;
uniform sampler2D uFarA;
uniform sampler2D uNearB;
uniform sampler2D uFarB;
uniform sampler2D uOver;
uniform vec2 uPaperSize;
uniform float uScrollLeft;
uniform vec3 uPaperCam;
uniform bool uHasA;
uniform bool uFarOnA;
uniform bool uFarOnB;
uniform bool uHasOver;
uniform int uKind;
uniform float uP;
uniform float uE;
uniform vec4 uSeeds[6];
uniform int uSeedCount;
uniform vec2 uSweep;
uniform float uGrain;
uniform float uBleed;
uniform float uFarBlur;
uniform vec3 uInkColor;
uniform uint uSeed;
out vec4 outColor;
${NOISE_GLSL}
${LIGHT_GLSL}

vec4 at(sampler2D t, vec2 px) {
  if (px.x < 0.0 || px.y < 0.0 || px.x > uFrame.x || px.y > uFrame.y) return vec4(0.0);
  return texture(t, px / uFrame);
}

vec2 paperUV(vec2 px) {
  vec2 c = uFrame * 0.5;
  vec2 s = c + (px - c - uPaperCam.yz) / uPaperCam.x;
  return vec2((s.x - uScrollLeft) / uPaperSize.x, s.y / uPaperSize.y);
}

vec3 absorb(vec3 col, vec4 ink) { return col * (vec3(1.0 - ink.a) + ink.rgb); }

// the near layer, bled a little along the fibres, darker where ink gathers at its edges
vec3 nearInto(vec3 col, sampler2D t, vec2 px, float fibre) {
  vec4 c = at(t, px);
  vec4 b = 0.25 * (at(t, px + vec2(1.4, 0.0)) + at(t, px - vec2(1.4, 0.0)) + at(t, px + vec2(0.0, 1.4)) + at(t, px - vec2(0.0, 1.4)));
  vec4 ink = uBleed > 0.0 ? mix(c, max(c, b), clamp(uBleed * fibre, 0.0, 1.0)) : c;
  col = absorb(col, ink);
  float edge = clamp((c.a - b.a) * 2.2, 0.0, 1.0);
  return col * (1.0 - 0.16 * edge);
}

vec4 farOf(sampler2D t, vec2 px) {
  if (uFarBlur <= 0.0) return at(t, px);
  float r = uFarBlur;
  float d = r * 0.7071;
  vec4 s = 0.2 * at(t, px);
  s += 0.1 * (at(t, px + vec2(r, 0.0)) + at(t, px - vec2(r, 0.0)) + at(t, px + vec2(0.0, r)) + at(t, px - vec2(0.0, r)));
  s += 0.1 * (at(t, px + vec2(d, d)) + at(t, px - vec2(d, d)) + at(t, px + vec2(d, -d)) + at(t, px - vec2(-d, d)));
  return s;
}

vec3 shotA(vec2 px, vec3 paper, float fibre) {
  vec3 col = paper;
  if (uFarOnA) col = absorb(col, farOf(uFarA, px));
  return nearInto(col, uNearA, px, fibre);
}
vec3 shotB(vec2 px, vec3 paper, float fibre) {
  vec3 col = paper;
  if (uFarOnB) col = absorb(col, farOf(uFarB, px));
  return nearInto(col, uNearB, px, fibre);
}

// ink-bloom: blots grow from keyed seeds; 0 before, 1 after, never shrinking
float bloomField(vec2 px) {
  float f = 0.0;
  float span = length(uFrame);
  for (int i = 0; i < 6; i++) {
    if (i >= uSeedCount) break;
    vec4 s = uSeeds[i];
    f = max(f, 1.0 - length(px - s.xy) / (s.z * span));
  }
  float wobble = pfbm(px / 140.0, uSeed + 401u) - 0.5;
  return clamp(f + 0.16 * wobble, 0.0, 1.0);
}

vec3 mixShots(vec3 a, vec3 b, vec3 paper, vec2 px) {
  float p = uP;
  float e = uE;
  if (uKind == 1) return mix(a, b, e);
  if (uKind == 2) {
    float f = bloomField(px);
    float thr = 1.03 - 1.1 * p;
    float m = smoothstep(thr - 0.03, thr + 0.03, f);
    float rim = exp(-pow((f - thr) / 0.035, 2.0)) * (1.0 - p);
    return mix(a, b, m) * (1.0 - 0.3 * rim);
  }
  if (uKind == 3) return p < 0.5 ? mix(a, paper, smoothstep(0.0, 0.5, p)) : mix(paper, b, smoothstep(0.5, 1.0, p));
  if (uKind == 4) return mix(a, b, smoothstep(uFrame.x - 1.5, uFrame.x + 1.5, px.x + e * uFrame.x));
  if (uKind == 5) {
    float col = floor(px.x / 9.0);
    float len = e * 1.4 * uFrame.y * (0.72 + 0.56 * pnoise(vec2(px.x / 46.0, 3.0), uSeed + 503u)) + 40.0 * (prand(vec2(col, 1.0), uSeed + 509u) - 0.5) * e;
    float m = smoothstep(len + 7.0, len - 7.0, px.y);
    float band = exp(-pow((px.y - len) / 16.0, 2.0)) * (1.0 - e);
    return mix(a, b, m) * (1.0 - 0.5 * band);
  }
  if (uKind == 6) {
    float n = pfbm(px / 260.0, uSeed + 601u);
    float m = smoothstep(n - 0.14, n + 0.14, p * 1.3 - 0.15);
    vec3 col = mix(a, b, m);
    float veil = sin(3.14159265 * p) * 0.6 * (0.55 + 0.45 * n);
    return mix(col, paper * 1.015, clamp(veil, 0.0, 1.0));
  }
  if (uKind == 7) {
    vec2 dir = normalize(uSweep);
    vec2 q = px / uFrame - 0.5;
    float s = dot(q, dir) / (abs(dir.x) * 0.5 + abs(dir.y) * 0.5) * 0.5 + 0.5;
    float along = dot(q, vec2(-dir.y, dir.x));
    float jag = (pnoise(vec2(along * 46.0, 0.5), uSeed + 701u) - 0.5) * 0.07 + (prand(vec2(floor(along * 260.0), 2.0), uSeed + 709u) - 0.5) * 0.02;
    float front = mix(-0.12, 1.12, e);
    float m = smoothstep(front + 0.008, front - 0.008, s + jag);
    float bristle = 0.55 + 0.45 * pnoise(vec2(along * 380.0, 7.0), uSeed + 719u);
    float stripe = exp(-pow((s + jag - front) / 0.028, 2.0)) * bristle * (1.0 - smoothstep(0.85, 1.0, e));
    return mix(a, b, m) * (1.0 - 0.62 * stripe);
  }
  if (uKind == 8) return p < 0.5 ? a : b;
  if (uKind == 9) return mix(a, b, smoothstep(0.35, 0.65, e));
  if (uKind == 10) {
    float xc = mix(1.28, -0.28, e) * uFrame.x;
    float bw = 0.3 * uFrame.x;
    float edgeNoise = (pfbm(vec2(px.y / 90.0, xc / 400.0), uSeed + 801u) - 0.5) * 70.0;
    float inside = smoothstep(bw * 0.5 + 26.0, bw * 0.5 - 26.0, abs(px.x - xc) + edgeNoise);
    float m = smoothstep(xc - 6.0, xc + 6.0, px.x);
    vec3 trunk = paper * uInkColor * (0.9 + 0.25 * pfbm(px / vec2(40.0, 160.0), uSeed + 809u));
    return mix(mix(a, b, m), trunk, inside);
  }
  return b;
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uFrame.y - gl_FragCoord.y);
  vec2 pxPaper = px;
  vec2 pxA = px;
  vec2 pxB = px;
  if (uHasA && uKind == 4) {
    pxPaper = px + vec2(uE * uFrame.x, 0.0);
    pxA = pxPaper;
    pxB = px - vec2((1.0 - uE) * uFrame.x, 0.0);
  } else if (uHasA && uKind == 9) {
    vec2 c = uFrame * 0.5;
    pxA = c + (px - c) / (1.0 + 1.8 * uE);
    pxB = c + (px - c) / (0.55 + 0.45 * uE);
    pxPaper = mix(pxA, pxB, smoothstep(0.3, 0.7, uE));
  }
  vec2 puv = paperUV(pxPaper);
  vec4 paperTex = texture(uPaper, puv);
  vec3 paper = paperTex.rgb;
  float fibre = clamp((paperTex.a - 0.5) * 4.0, 0.0, 1.0);
  vec3 col = shotB(pxB, paper, fibre);
  if (uHasA) col = mixShots(shotA(pxA, paper, fibre), col, paper, px);
  if (uRelief > 0.0) {
    vec2 tx = 1.5 / uPaperSize;
    float hx = texture(uPaper, puv + vec2(tx.x, 0.0)).a - texture(uPaper, puv - vec2(tx.x, 0.0)).a;
    float hy = texture(uPaper, puv + vec2(0.0, tx.y)).a - texture(uPaper, puv - vec2(0.0, tx.y)).a;
    vec3 n = normalize(vec3(-hx * 2.2, -hy * 2.2, 1.0));
    vec3 l = normalize(vec3(cos(uLightDir) * cos(uLightElev), sin(uLightDir) * cos(uLightElev), sin(uLightElev)));
    float shade = dot(n, l) / l.z;
    col *= mix(1.0, shade, uRelief);
  }
  if (uGrain > 0.0) col *= 1.0 + uGrain * (prand(puv * uPaperSize, uSeed + 97u) - 0.5);
  float subject = 0.0;
  float ring = 0.0;
  if (uBack.x > 0.0 || uBack.z > 0.0) {
    subject = at(uNearB, px).a;
    float w = max(uBack.y, 1.0);
    for (int i = 0; i < 8; i++) {
      float ang = float(i) * 0.785398;
      vec2 o = vec2(cos(ang), sin(ang));
      ring += at(uNearB, px + o * w).a + at(uNearB, px + o * w * 0.5).a;
    }
    ring /= 16.0;
  }
  col = applyLight(col, px, subject, ring, uInkColor);
  if (uHasOver) {
    vec4 o = at(uOver, px);
    col = col * (1.0 - o.a) + o.rgb;
  }
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

const hexRgb = (hex) => {
  const h = String(hex).replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
};

/**
 * @param {WebGL2RenderingContext} gl
 * @param {{ size: { w, h }, paper: { texture, width, height }, scrollLeft: number, seed: number, quad: WebGLVertexArrayObject,
 *   grain: number, bleed: number, farBlur: number, ink: string, light: { warm, cool, relief } }} opts
 */
export function createCompositor(gl, opts) {
  const program = compile(gl, VERT, FRAG);
  const cache = new Map();
  const u = (name) => {
    if (!cache.has(name)) cache.set(name, gl.getUniformLocation(program, name));
    return cache.get(name);
  };
  const names = ['uNearA', 'uFarA', 'uNearB', 'uFarB', 'uOver'];
  const textures = names.map(() => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    return t;
  });
  const upload = (i, canvas) => {
    gl.activeTexture(gl.TEXTURE1 + i);
    gl.bindTexture(gl.TEXTURE_2D, textures[i]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  };

  gl.useProgram(program);
  gl.uniform1i(u('uPaper'), 0);
  names.forEach((n, i) => gl.uniform1i(u(n), i + 1));

  return {
    /**
     * @param {{ a?: { near, far, farUsed }, b: { near, far, farUsed }, over?: HTMLCanvasElement | null,
     *   transition?: { kind: string, p: number, e: number, seeds: number[][], sweep?: [number, number] },
     *   paperCam: { scale, dx, dy }, light: object, dappleShift?: [number, number] }} frame
     */
    render(frame) {
      const { w, h } = opts.size;
      gl.viewport(0, 0, w, h);
      gl.useProgram(program);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, opts.paper.texture);
      if (frame.a) {
        upload(0, frame.a.near);
        if (frame.a.farUsed) upload(1, frame.a.far);
      }
      upload(2, frame.b.near);
      if (frame.b.farUsed) upload(3, frame.b.far);
      if (frame.over) upload(4, frame.over);
      gl.uniform2f(u('uPaperSize'), opts.paper.width, opts.paper.height);
      gl.uniform1f(u('uScrollLeft'), opts.scrollLeft);
      gl.uniform3f(u('uPaperCam'), frame.paperCam.scale, frame.paperCam.dx, frame.paperCam.dy);
      gl.uniform1i(u('uHasA'), frame.a ? 1 : 0);
      gl.uniform1i(u('uFarOnA'), frame.a?.farUsed ? 1 : 0);
      gl.uniform1i(u('uFarOnB'), frame.b.farUsed ? 1 : 0);
      gl.uniform1i(u('uHasOver'), frame.over ? 1 : 0);
      const tr = frame.transition;
      gl.uniform1i(u('uKind'), tr ? KINDS[tr.kind] ?? KINDS.crossfade : 0);
      gl.uniform1f(u('uP'), tr?.p ?? 1);
      gl.uniform1f(u('uE'), tr?.e ?? 1);
      const seeds = new Float32Array(24);
      (tr?.seeds ?? []).slice(0, 6).forEach((s, i) => seeds.set([s[0], s[1], s[2], 0], i * 4));
      gl.uniform4fv(u('uSeeds'), seeds);
      gl.uniform1i(u('uSeedCount'), Math.min(6, tr?.seeds?.length ?? 0));
      gl.uniform2fv(u('uSweep'), tr?.sweep ?? [1, 0.18]);
      gl.uniform1f(u('uGrain'), opts.grain);
      gl.uniform1f(u('uBleed'), opts.bleed);
      gl.uniform1f(u('uFarBlur'), opts.farBlur);
      gl.uniform3fv(u('uInkColor'), hexRgb(opts.ink));
      gl.uniform1ui(u('uSeed'), opts.seed >>> 0);
      setLightUniforms(gl, u, frame.light, { ...opts.light, size: opts.size, dappleShift: frame.dappleShift });
      gl.bindVertexArray(opts.quad);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
