// The ink-wash style (§6.4): ink and wash on rice paper, a hand scroll the camera travels along.
//
//   import { inkWash } from '/@scenedesk/styles/ink-wash/engine/index.js';
//   defineFilm({ style: inkWash(), shots: [ … ] });
//
// The Style contract: { meta, subtitles, kit, init(env), frame(t, draws, { mode }) }. Each shot paints with the
// kit (engine/runtime/kit.js) onto two 2D layers of its own: `near` (the subject plane, z ≤ 1.05, and nearer)
// and `far` (z > 1.05, paler and softer the farther it is). The compositor (ink.js) lays both into the paper,
// mixes two shots inside a transition, and lights the result; subtitles go on the `over` layer above it all.
//
// Options: { scrollWidth: 3 × frame width, palette: { … } (token overrides), grain, bleed }.
import { createKit } from '../../../engine/runtime/kit.js';
import { makeCanvas } from '../../../engine/runtime/canvas.js';
import { loadArt } from '../../../engine/runtime/art.js';
import { project, toScreen } from '../../../engine/runtime/camera.js';
import { rng } from '../../../engine/runtime/random.js';
import { paintAir } from './air.js';
import { paintAsset } from './assets.js';
import { paintStroke, spline } from './brush.js';
import { createCompositor } from './ink.js';
import { makePaper } from './paper.js';
import { sceneryHelpers } from './scenery.js';
import { paintSeal } from './seal.js';
import { paintSubtitle } from './subtitles.js';
import { transitionState } from './transitions.js';
import { paintText } from './typography.js';

const NEAR = 1.05; // layers up to here are the subject plane

/**
 * @param {{ scrollWidth?: number, palette?: object, grain?: number, bleed?: number }} [options]
 */
export function inkWash(options = {}) {
  let env;
  let json;
  let tokens = {};
  let depth = { haze: 0.5, blur: 1.6, maxPush: 0.13 };
  let gl;
  let compositor;
  let slots = [];
  let over;
  let overUsed = false;
  let scratch;
  let mask;
  let art = new Map();
  let current;
  let kit;

  const hazeOf = (z) => (z <= NEAR ? { alpha: 1, blur: 0 } : { alpha: 1 / (1 + depth.haze * (z - 1)), blur: depth.blur * (z - 1) });

  function slot() {
    const near = makeCanvas(env.size.w, env.size.h);
    const far = makeCanvas(env.size.w, env.size.h);
    return { near: near.canvas, far: far.canvas, nearCtx: near.ctx, farCtx: far.ctx, farUsed: false };
  }

  // ------------------------------------------------------------------------------------------- marks

  function mark(ctx, kind, o) {
    const p = o.p ?? 1;
    const ink = o.color ?? tokens.ink;
    const base = { key: o.key, haze: o.haze, color: ink, tone: o.tone ?? 0.92 };
    const { x = 0, y = 0 } = o;
    // the seal carves its characters in the style's seal hand (Chinese, whatever the film's language)
    if (kind === 'seal') return paintSeal(ctx, o, tokens, env.fontRoles?.seal ?? env.fontRoles?.title ?? 'serif', scratch);
    if (kind === 'circle') {
      const rx = o.r ?? 60;
      const ry = o.ry ?? rx * 0.86;
      const r = rng('circle', o.key);
      const start = -1.9 + (r.next() - 0.5) * 0.4;
      const pts = [];
      for (let i = 0; i <= 28; i++) {
        const a = start + (i / 28) * Math.PI * 2.12;
        const wob = 1 + (r.next() - 0.5) * 0.05;
        pts.push([x + Math.cos(a) * rx * wob, y + Math.sin(a) * ry * wob]);
      }
      return paintStroke(ctx, pts, { ...base, width: o.width ?? Math.max(5, rx * 0.09), progress: p, dry: o.dry ?? 0.35, taperIn: 0.06, taperOut: 0.2 }, tokens.ink);
    }
    if (kind === 'underline' || kind === 'arrow') {
      const x2 = o.x2 ?? x + 200;
      const y2 = o.y2 ?? y;
      const bow = o.bow ?? (kind === 'arrow' ? 0.12 : 0.03);
      const mx = (x + x2) / 2 - (y2 - y) * bow;
      const my = (y + y2) / 2 + (x2 - x) * bow;
      const width = o.width ?? 7;
      const shaft = kind === 'arrow' ? Math.min(1, p / 0.82) : p;
      paintStroke(ctx, [[x, y], [mx, my], [x2, y2]], { ...base, width, progress: shaft, dry: o.dry ?? 0.25 }, tokens.ink);
      if (kind === 'arrow' && p > 0.82) {
        const k = (p - 0.82) / 0.18;
        const ang = Math.atan2(y2 - my, x2 - mx);
        const head = o.head ?? width * 4.5;
        for (const side of [-1, 1]) {
          const a = ang + Math.PI + side * 0.5;
          paintStroke(ctx, [[x2, y2], [x2 + Math.cos(a) * head, y2 + Math.sin(a) * head]], { ...base, key: `${o.key}:head${side}`, width: width * 0.85, progress: k, taperIn: 0.05 }, tokens.ink);
        }
      }
      return;
    }
    if (kind === 'cross') {
      const s = o.size ?? 40;
      paintStroke(ctx, [[x - s, y - s], [x + s, y + s]], { ...base, key: `${o.key}:a`, width: o.width ?? 8, progress: Math.min(1, p * 2) }, tokens.ink);
      paintStroke(ctx, [[x + s, y - s], [x - s, y + s]], { ...base, key: `${o.key}:b`, width: o.width ?? 8, progress: Math.max(0, p * 2 - 1) }, tokens.ink);
      return;
    }
    if (kind === 'bracket') {
      const h = o.h ?? 160;
      const d = o.depth ?? 22;
      paintStroke(ctx, [[x + d, y - h / 2], [x, y - h / 2 + d], [x, y + h / 2 - d], [x + d, y + h / 2]], { ...base, width: o.width ?? 6, progress: p }, tokens.ink);
      return;
    }
    if (kind === 'dot') {
      // a dab of the brush (the calligrapher's dot): pressed in at one side, swelling, lifted off the other, so
      // no two dots are the same circle; a pale halo where the wet ink spread
      const R = o.r ?? 12;
      if (p <= 0) return;
      const r = rng('dot', o.key);
      const a = -0.6 + 0.5 * r.next();
      const len = R * (0.55 + 0.2 * r.next());
      const dx = Math.cos(a) * len;
      const dy = Math.sin(a) * len;
      ctx.save();
      ctx.globalAlpha *= 0.12 * Math.min(1, p * 1.4) * (o.haze?.alpha ?? 1);
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.ellipse(x + dx * 0.2, y + dy * 0.2, R * 1.18, R * 1.08, a, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      paintStroke(ctx, [[x - dx, y - dy], [x - dx * 0.1, y - dy * 0.1 + R * 0.06], [x + dx, y + dy]], {
        ...base, width: R * 1.9, progress: Math.min(1, p * 1.25), dry: o.dry ?? 0.12, taperIn: 0.38, taperOut: 0.48, pressure: [0.55, 1, 0.8],
      }, tokens.ink);
    }
  }

  // ------------------------------------------------------------------------------------------- washes

  function wash(ctx, o) {
    const x = o.x ?? 0;
    const y = o.y ?? 0;
    const w = o.w ?? env.size.w;
    const h = o.h ?? env.size.h;
    const alpha = (o.alpha ?? o.tone ?? 0.3) * (o.haze?.alpha ?? 1);
    if (alpha <= 0) return;
    const color = o.color ?? tokens.ink;
    const scale = ctx.getTransform().a;
    const soft = (o.soft ?? 0.05 * Math.min(w, h)) * scale;
    const r = rng('wash', o.key);
    ctx.save();
    ctx.globalAlpha *= alpha;
    if (soft > 0.5) ctx.filter = `blur(${soft.toFixed(1)}px)`;
    let fill = color;
    if (o.fade) {
      const [x0, y0, x1, y1] = o.fade === 'down' ? [0, y, 0, y + h] : o.fade === 'up' ? [0, y + h, 0, y] : o.fade === 'right' ? [x, 0, x + w, 0] : [x + w, 0, x, 0];
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, color);
      g.addColorStop(1, `${color}00`);
      fill = g;
    }
    ctx.fillStyle = fill;
    ctx.beginPath();
    const shape = o.shape ?? 'rect';
    if (shape === 'ellipse') ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, o.rotate ?? 0, 0, Math.PI * 2);
    else if (shape === 'band') {
      // a horizontal band with a soft, uneven top: ground, water, a bank of mist
      const n = 48;
      const amp = o.rough ?? h * 0.18;
      const ph = r.next() * 10;
      ctx.moveTo(x, y + h);
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        const top = y + amp * (0.5 + 0.32 * Math.sin(u * 5.1 + ph) + 0.18 * Math.sin(u * 13.7 + ph * 2));
        ctx.lineTo(x + w * u, top);
      }
      ctx.lineTo(x + w, y + h);
      ctx.closePath();
    } else if (shape === 'blot') {
      const n = 36;
      const cx = x + w / 2;
      const cy = y + h / 2;
      const ph = [r.next() * 6.28, r.next() * 6.28, r.next() * 6.28];
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        const k = 1 + 0.12 * Math.sin(a * 3 + ph[0]) + 0.07 * Math.sin(a * 5 + ph[1]) + 0.05 * Math.sin(a * 9 + ph[2]);
        const px = cx + Math.cos(a) * (w / 2) * k;
        const py = cy + Math.sin(a) * (h / 2) * k;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else ctx.rect(x, y, w, h);
    ctx.fill();
    // a wet edge where the wash dried
    if (shape === 'blot' && o.edge !== false) {
      ctx.filter = soft > 0.5 ? `blur(${Math.max(0.6, soft * 0.25).toFixed(1)}px)` : 'none';
      ctx.globalAlpha = Math.min(1, alpha * 0.55);
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1, Math.min(w, h) * 0.012);
      ctx.stroke();
    }
    ctx.restore();
  }

  function path(ctx, points, o) {
    const pts = o.smooth ? spline(points, 4).pts : points;
    ctx.save();
    ctx.globalAlpha *= (o.alpha ?? o.tone ?? 1) * (o.haze?.alpha ?? 1);
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (const [px, py] of pts.slice(1)) ctx.lineTo(px, py);
    if (o.closed || o.fill) ctx.closePath();
    if (o.soft) ctx.filter = `blur(${(o.soft * ctx.getTransform().a).toFixed(1)}px)`;
    if (o.fill) {
      ctx.fillStyle = o.color ?? tokens.ink;
      ctx.fill();
    }
    if (o.stroke !== false && !o.fill) {
      ctx.strokeStyle = o.color ?? tokens.ink;
      ctx.lineWidth = o.width ?? 4;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.restore();
  }

  // ------------------------------------------------------------------------------------------- painter

  const painter = {
    get tokens() {
      return tokens;
    },
    target(layer, z = 1) {
      if (layer === 'over') {
        overUsed = true;
        return over.ctx;
      }
      if (z > NEAR) {
        current.farUsed = true;
        return current.farCtx;
      }
      return current.nearCtx;
    },
    image: (name) => art.get(name) ?? scenery.image(name),
    haze: hazeOf,
    stroke: (ctx, points, o) => paintStroke(ctx, points, o, tokens.ink),
    text: (ctx, spec, how) => paintText(ctx, spec, how, scratch),
    asset: (ctx, img, o) => paintAsset(ctx, img, o, { scratch, mask, image: (n) => art.get(n) ?? scenery.image(n) }),
    mark,
    wash,
    path,
    helpers: {},
  };
  const scenery = sceneryHelpers(painter, () => ({ tokens, env, hazeOf }));
  painter.helpers = scenery.helpers;

  // ------------------------------------------------------------------------------------------- light

  const lerp = (a, b, k) => a + (b - a) * k;

  // the light of a frame, its pools in frame pixels; inside a transition, the two shots' light blended
  function lightOf(draws, e) {
    const toFrame = (draw, gainScale) => (draw.light.pools ?? []).map((pool) => {
      const s = toScreen(pool.x, pool.y, 1, draw.camera, env.size);
      return { x: s.x, y: s.y, r: pool.r * s.scale, gain: (pool.gain ?? 0.6) * gainScale };
    });
    if (draws.length === 1) return { ...draws[0].light, pools: toFrame(draws[0], 1) };
    const [a, b] = draws.map((d) => d.light);
    const mix = (k) => lerp(a[k] ?? 0, b[k] ?? 0, e);
    return {
      ...b,
      warmth: mix('warmth'),
      exposure: mix('exposure'),
      relief: lerp(a.relief ?? json.light?.relief ?? 0, b.relief ?? json.light?.relief ?? 0, e),
      vignette: mix('vignette'),
      flash: Math.max(a.flash ?? 0, b.flash ?? 0),
      flickerNow: mix('flickerNow'),
      back: { gain: lerp(a.back?.gain ?? 0, b.back?.gain ?? 0, e), width: b.back?.width || a.back?.width || 0, silhouette: lerp(a.back?.silhouette ?? 0, b.back?.silhouette ?? 0, e) },
      dapple: { ...(b.dapple ?? {}), gain: lerp(a.dapple?.gain ?? 0, b.dapple?.gain ?? 0, e) },
      pools: [...toFrame(draws[0], 1 - e), ...toFrame(draws[1], e)].filter((p) => Math.abs(p.gain) > 1e-4).slice(0, 4),
    };
  }

  const style = {
    meta: { slug: 'ink-wash', name: 'Ink wash', transitions: {} },
    subtitles: [],
    get kit() {
      return kit;
    },

    async init(e) {
      env = e;
      json = await (await fetch(new URL('../style.json', import.meta.url), { cache: 'no-store' })).json();
      tokens = { ...json.palette, ...(options.palette ?? {}) };
      depth = { ...depth, ...(json.depth ?? {}) };
      style.meta = { slug: json.slug, name: json.name, palette: tokens, transitions: json.transitions, maxPush: depth.maxPush };
      const { w, h } = env.size;

      const screen = makeCanvas(w, h, 'webgl2', { alpha: false });
      gl = screen.ctx;
      Object.assign(screen.canvas.style, { position: 'fixed', left: '0', top: '0', width: `${w}px`, height: `${h}px` });
      document.body.style.margin = '0';
      document.body.appendChild(screen.canvas);
      const quad = gl.createVertexArray();
      gl.bindVertexArray(quad);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

      const scrollWidth = options.scrollWidth ?? 3 * w;
      const paper = makePaper(gl, { width: scrollWidth, height: h, seed: env.seed ?? 0, base: tokens.paper, quad });
      compositor = createCompositor(gl, {
        size: env.size,
        paper,
        scrollLeft: -(scrollWidth - w) / 2,
        seed: env.seed ?? 0,
        quad,
        grain: options.grain ?? json.light?.grain ?? 0.035,
        bleed: options.bleed ?? 0.55,
        farBlur: depth.blur,
        ink: tokens.ink,
        light: { warm: json.light?.warm, cool: json.light?.cool, relief: json.light?.relief ?? 0 },
      });
      slots = [slot(), slot()];
      over = makeCanvas(w, h);
      scratch = makeCanvas(w, h);
      mask = makeCanvas(w, h);
      art = await loadArt('./art/', { hasManifest: env.hasArt !== false });
      kit = createKit(painter, env);
    },

    frame(t, draws, { mode = 'draw' } = {}) {
      if (mode === 'events') {
        for (const [i, draw] of draws.entries()) {
          current = slots[i];
          kit.bind(draw, 'events');
          draw.paint();
        }
        return;
      }
      const { w, h } = env.size;
      over.ctx.setTransform(1, 0, 0, 1, 0, 0);
      over.ctx.clearRect(0, 0, w, h);
      overUsed = false;
      draws.forEach((draw, i) => {
        current = slots[i];
        for (const ctx of [current.nearCtx, current.farCtx]) {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';
          ctx.filter = 'none';
          ctx.clearRect(0, 0, w, h);
        }
        current.farUsed = false;
        kit.bind(draw, mode);
        draw.paint();
        const layers = { near: current.nearCtx, far: current.farCtx, markFar: () => { current.farUsed = true; } };
        paintAir(layers, draw.air, tokens, json.atmosphere ?? {});
      });
      if (style.subtitles.length > 0 && paintSubtitle(over.ctx, t, style.subtitles, env, tokens)) overUsed = true;

      const two = draws.length === 2;
      const incoming = draws[draws.length - 1];
      const tr = two && incoming.transition ? transitionState(incoming.transition, incoming.p, incoming.shot.id, env.size) : null;
      const e = tr ? tr.e : 1;
      const cams = draws.map((d) => project(1, d.camera));
      const k = two ? (tr?.kind === 'scroll' ? 0 : e) : 1;
      const paperCam = two
        ? { scale: lerp(cams[0].scale, cams[1].scale, k), dx: lerp(cams[0].dx, cams[1].dx, k), dy: lerp(cams[0].dy, cams[1].dy, k) }
        : cams[0];
      const light = lightOf(draws, e);
      if (light.relief === null || light.relief === undefined) light.relief = json.light?.relief ?? 0;
      const dapple = light.dapple ?? {};
      const dz = project(dapple.z ?? 1, incoming.camera);
      const dappleShift = [-dz.dx + (dapple.drift ?? 0) * t, -dz.dy];
      compositor.render({
        a: two ? slots[0] : undefined,
        b: two ? slots[1] : slots[0],
        over: overUsed ? over.canvas : null,
        transition: tr,
        paperCam,
        light,
        dappleShift,
      });
    },
  };
  return style;
}

// the style, for code that loads a style by its name (the gallery)
export default inkWash;
