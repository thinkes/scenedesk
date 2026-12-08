// A style drawn on a sheet: plain 2D canvases and no WebGL (§6.4). The frame is the paper (which slides with the
// camera, so a pan across empty paper is still seen), the shot (or two, inside a transition), the light over them,
// and the subtitles on the layer above. Stick-figure, sketchnote, archive, coloured pencil and cutaway are sheet
// styles: each gives its paper, its pen and marks, its transitions and its own helpers; this file does the rest.
//
//   export function sketchnote(options) {
//     return sheetStyle({ json: new URL('../style.json', import.meta.url), stroke, mark, transition: { compose },
//                         helpers(kit, ctx) { kit.box = (o) => box(kit, o); } }, options);
//   }
//
// The definition:
//   json                the style.json URL                 stroke(ctx, points, o, tokens)   mark(ctx, kind, o, tokens, font)
//   paper?              { make({ w, h, seed, tokens, json }), draw(ctx, paper, size, cam, tokens) }; default a fine grain
//   text?               (ctx, spec, how) for a writing of the style's own; else the kit's pen writing
//   transition          { state?(tr, p) → { kind, p, e }, compose(ctx, a, b, tr, size, tokens) }
//   light?, air?        (ctx, size, light, json.light) and (ctx, particles, tokens); defaults below
//   helpers?            (kit, { tokens, env, json }) puts the style's own calls on the kit
//   afterPaint?         (ctx, draw, { cam, size, tokens, paper }) after a shot and its air are drawn on its canvas
//   subtitle?           (tokens) → { color, halo }
//   far?                the depth beyond which layers are paler (default 1.05)
//   fixedPaper?         true: inside a transition the paper stays put (laid once, as the arriving shot sees it) and only
//                       what is on it moves; the transition composes the two shots' transparent drawings over it
import { createKit } from './kit.js';
import { makeCanvas } from './canvas.js';
import { loadArt } from './art.js';
import { loadMedia } from './media.js';
import { project } from './camera.js';
import { drawText } from './text.js';
import { rngSeeded } from './random.js';

const lerp = (a, b, k) => a + (b - a) * k;
const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
export const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

// ---------------------------------------------------------------------------------------------- paper

/**
 * Paper with a faint, fixed grain, larger than the frame so that it can slide with the camera. `grain` is the
 * spread of the grain in levels; `tint` (r, g, b) offsets it toward a colour (an aged sheet).
 * @returns {{ canvas: HTMLCanvasElement, w: number, h: number }}
 */
export function makePaper({ w, h, seed, base, grain = 7, scale = 1.5 }) {
  const pw = Math.round(w * scale);
  const ph = Math.round(h * scale);
  const { canvas, ctx } = makeCanvas(pw, ph);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, pw, ph);
  const img = ctx.getImageData(0, 0, pw, ph);
  const r = rngSeeded(seed, 'paper');
  for (let i = 0; i < img.data.length; i += 4) {
    const g = Math.round((r.next() - 0.5) * grain);
    img.data[i] += g;
    img.data[i + 1] += g;
    img.data[i + 2] += g;
  }
  ctx.putImageData(img, 0, 0);
  return { canvas, ctx, w: pw, h: ph };
}

/** Lay the paper over the frame, shifted by the camera's pan and scaled with its push (the grain wraps). */
export function drawPaper(ctx, paper, size, cam) {
  const { w, h } = size;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const s = cam?.scale ?? 1;
  const vw = w / s;
  const vh = h / s;
  const wrap = (v, range) => ((v % range) + range) % range;
  const sx = wrap((paper.w - vw) / 2 - (cam?.dx ?? 0) / s, paper.w - vw);
  const sy = wrap((paper.h - vh) / 2 - (cam?.dy ?? 0) / s, paper.h - vh);
  ctx.drawImage(paper.canvas, sx, sy, vw, vh, 0, 0, w, h);
}

/**
 * Lay a texture that belongs to the paper (its grid, its tooth) over the frame the way the paper lies: the same
 * pan and push, so the texture stays put on the paper. `op` is the composite operation.
 */
export function drawOnPaper(ctx, texture, size, cam, { op = 'source-over', alpha = 1 } = {}) {
  ctx.save();
  ctx.globalCompositeOperation = op;
  ctx.globalAlpha = alpha;
  drawPaper(ctx, texture, size, cam);
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------- light and air

/**
 * The light over the finished frame: a warm or cool tint (multiplied, so white paper takes it fully), exposure,
 * soft pools of lamp light, a vignette and a lightning flash.
 */
export function paintLight(ctx, size, light, { warm = '#fbdcae', cool = '#c9d8ee' } = {}) {
  if (!light) return;
  const { w, h } = size;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const warmth = light.warmth ?? 0;
  if (Math.abs(warmth) > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = clamp01(Math.abs(warmth));
    ctx.fillStyle = warmth > 0 ? warm : cool;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  const stops = (light.exposure ?? 0) + (light.flickerNow ?? 0);
  if (stops < -0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    const k = clamp01(2 ** (stops * 0.55)); // white paper greys quickly: half the stops
    ctx.fillStyle = `rgb(${Math.round(255 * k)},${Math.round(255 * k)},${Math.round(255 * k)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  for (const pool of light.pools ?? []) {
    if (!(pool.gain > 0)) continue;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    const g = ctx.createRadialGradient(pool.x, pool.y, 0, pool.x, pool.y, pool.r * 2.2);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.45, 'rgba(255,255,255,0)');
    g.addColorStop(1, `rgba(60,50,40,${clamp01(pool.gain * 0.55)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  if ((light.vignette ?? 0) > 0.001) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) * 0.55);
    const edge = Math.round(255 * (1 - clamp01(light.vignette * 1.1)));
    g.addColorStop(0, 'rgb(255,255,255)');
    g.addColorStop(1, `rgb(${edge},${edge},${edge})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  const flash = (light.flash ?? 0) + (stops > 0.01 ? stops : 0);
  if (flash > 0.01) {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = clamp01(flash * 0.45);
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

/**
 * The weather on a sheet: flat marks drawn on the frame in the colours the style names. `colors` maps a particle
 * kind to a token (rain ink3, snow ink4, petals accent, leaf ink3, mist and smoke ink4, dust ink4 by default).
 */
export function paintAir(ctx, particles, tokens, colors = {}) {
  if (!particles || particles.length === 0) return;
  const c = { rain: tokens.ink3, snow: tokens.ink4, petal: tokens.accent, leaf: tokens.ink3, haze: tokens.ink4, dust: tokens.ink4, ...colors };
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.lineCap = 'round';
  for (const q of particles) {
    if (q.alpha <= 0.003) continue;
    ctx.globalAlpha = Math.min(1, q.alpha);
    switch (q.kind) {
      case 'rain':
        ctx.strokeStyle = c.rain;
        ctx.lineWidth = Math.max(1.2, q.size * 0.4);
        ctx.beginPath();
        ctx.moveTo(q.x, q.y);
        ctx.lineTo(q.x + Math.sin(q.angle) * (q.len ?? q.size * 8), q.y + Math.cos(q.angle) * (q.len ?? q.size * 8));
        ctx.stroke();
        break;
      case 'snow':
        ctx.strokeStyle = c.snow;
        ctx.lineWidth = Math.max(1.5, q.size * 0.3);
        ctx.beginPath();
        ctx.arc(q.x, q.y, Math.max(1.5, q.size * 0.8), 0, Math.PI * 2);
        ctx.stroke();
        break;
      case 'petals':
        ctx.fillStyle = q.item === 'leaf' ? c.leaf : c.petal;
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.rotate(q.angle);
        ctx.beginPath();
        ctx.ellipse(0, 0, q.size, q.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      case 'mist':
      case 'smoke': {
        ctx.save();
        ctx.translate(q.x, q.y);
        ctx.scale(1, q.kind === 'mist' ? 0.16 : 1);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, q.size);
        g.addColorStop(0, c.haze);
        g.addColorStop(1, `${c.haze}00`);
        ctx.globalAlpha = Math.min(1, q.alpha) * 0.4;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, q.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      }
      default:
        ctx.fillStyle = c.dust;
        ctx.beginPath();
        ctx.arc(q.x, q.y, Math.max(1, q.size * 0.6), 0, Math.PI * 2);
        ctx.fill();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------- transitions

/**
 * The transitions every sheet draws the same way (engine/runtime/film.js SHARED_TRANSITIONS): a zoom-through, a
 * foreground pass, and a match-cut (also what any unknown kind falls back to). `a` leaves, `b` arrives.
 */
export function composeShared(ctx, a, b, tr, size, { accent, paper }) {
  const { w, h } = size;
  const { e, p } = tr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  switch (tr.kind) {
    case 'zoom-through': {
      // the old shot rushes toward the viewer and fades; the new one settles from a little farther back
      const sa = lerp(1, 1.7, e);
      const sb = lerp(0.72, 1, e);
      ctx.drawImage(b, (w - w * sb) / 2, (h - h * sb) / 2, w * sb, h * sb);
      ctx.globalAlpha = 1 - e;
      ctx.drawImage(a, (w - w * sa) / 2, (h - h * sa) / 2, w * sa, h * sa);
      ctx.globalAlpha = 1;
      return;
    }
    case 'foreground-pass': {
      // a broad band of paper crosses the frame, and the cut happens behind it
      const band = w * 0.5;
      const x = -band + (w + 2 * band) * p;
      ctx.drawImage(p < 0.5 ? a : b, 0, 0);
      ctx.fillStyle = paper;
      ctx.fillRect(x - band / 2, 0, band, h);
      ctx.strokeStyle = accent;
      ctx.lineWidth = h * 0.012;
      ctx.beginPath();
      ctx.moveTo(x + band / 2, 0);
      ctx.lineTo(x + band / 2, h);
      ctx.stroke();
      return;
    }
    case 'match-cut':
    default: {
      // the link is the picture itself: a short dissolve between two shapes that line up
      ctx.drawImage(a, 0, 0);
      ctx.globalAlpha = clamp01(e);
      ctx.drawImage(b, 0, 0);
      ctx.globalAlpha = 1;
    }
  }
}

// ---------------------------------------------------------------------------------------------- the style

/**
 * A sheet style from its definition (see the top of this file).
 * @param {object} def
 * @param {{ palette?: object }} [options] palette overrides tokens
 */
export function sheetStyle(def, options = {}) {
  let env;
  let json;
  let tokens = {};
  let screen;
  let paper;
  let slots = [];
  let over;
  let overUsed = false;
  let plates = [];
  let art = new Map();
  let media = new Map();
  let current;
  let kit;
  let haze = 0.55;
  const far = def.far ?? 1.05;

  const hazeOf = (z) => ({ alpha: z <= far ? 1 : 1 / (1 + haze * (z - 1)), blur: 0 });

  function wash(ctx, o) {
    const x = o.x ?? 0;
    const y = o.y ?? 0;
    const w = o.w ?? env.size.w;
    const h = o.h ?? env.size.h;
    const alpha = (o.alpha ?? o.tone ?? 0.25) * (o.haze?.alpha ?? 1);
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.fillStyle = o.color ?? tokens.accent;
    ctx.beginPath();
    if (o.shape === 'ellipse') ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, o.rotate ?? 0, 0, Math.PI * 2);
    else if (o.shape === 'round') ctx.roundRect(x, y, w, h, Math.min(w, h) * 0.2);
    else ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.restore();
  }

  function path(ctx, points, o) {
    if (points.length < 2) return;
    ctx.save();
    ctx.globalAlpha *= (o.alpha ?? o.tone ?? 1) * (o.haze?.alpha ?? 1);
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (const [px, py] of points.slice(1)) ctx.lineTo(px, py);
    if (o.closed || o.fill) ctx.closePath();
    if (o.fill) {
      ctx.fillStyle = o.color ?? tokens.ink;
      ctx.fill();
    }
    if (o.stroke !== false && !o.fill) {
      ctx.strokeStyle = o.color ?? tokens.ink;
      ctx.lineWidth = o.width ?? 6;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.restore();
  }

  // a picture placed in the shot: generated or found art, revealed the way the kit asks for
  function asset(ctx, img, o) {
    ctx.save();
    ctx.globalAlpha *= (o.alpha ?? 1) * (o.haze?.alpha ?? 1);
    if (o.filter) ctx.filter = o.filter;
    const p = o.reveal === 'none' ? 1 : o.p;
    if (o.rotate) {
      ctx.translate(o.x + o.w / 2, o.y + o.h / 2);
      ctx.rotate(o.rotate);
      ctx.translate(-(o.x + o.w / 2), -(o.y + o.h / 2));
    }
    if (o.reveal === 'wipe') {
      ctx.beginPath();
      ctx.rect(o.x, o.y, o.w * p, o.h);
      ctx.clip();
    } else if (o.reveal && o.reveal !== 'none') ctx.globalAlpha *= p;
    if (o.flip) {
      ctx.translate(o.x + o.w, o.y);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0, o.w, o.h);
    } else ctx.drawImage(img, o.x, o.y, o.w, o.h);
    ctx.restore();
  }

  const painter = {
    get tokens() {
      return tokens;
    },
    target(layer) {
      if (layer === 'over') {
        overUsed = true;
        return over.ctx;
      }
      return current.ctx;
    },
    image: (name) => art.get(name),
    clip: (name) => media.get(name),
    haze: hazeOf,
    stroke: (ctx, points, o) => def.stroke(ctx, points, o, tokens),
    asset: (ctx, img, o) => (def.asset ?? asset)(ctx, img, o, tokens),
    mark: (ctx, kind, o) => def.mark(ctx, kind, o, tokens, env.fontRoles?.title ?? env.fontRoles?.label ?? 'sans-serif'),
    wash: (ctx, o) => (def.wash ? def.wash(ctx, o, tokens, env) : wash(ctx, o)),
    path: (ctx, points, o) => (def.path ? def.path(ctx, points, o, tokens) : path(ctx, points, o)),
  };
  if (def.text) painter.text = (ctx, spec, how) => def.text(ctx, spec, how, tokens);

  const blend = (draws, e) => {
    const [a, b] = draws.map((d) => d.light);
    const mix = (k) => lerp(a[k] ?? 0, b[k] ?? 0, e);
    return { ...b, warmth: mix('warmth'), exposure: mix('exposure'), vignette: mix('vignette'), flash: Math.max(a.flash ?? 0, b.flash ?? 0), flickerNow: mix('flickerNow'), pools: [] };
  };
  const state = (tr, p) => (def.transition.state ? def.transition.state(tr, p) : { kind: tr.kind, p, e: p });

  const style = {
    meta: { slug: def.slug ?? 'sheet', name: def.name ?? 'Sheet', transitions: {} },
    subtitles: [],
    get kit() {
      return kit;
    },
    get tokens() {
      return tokens;
    },

    async init(e) {
      env = e;
      json = await (await fetch(def.json, { cache: 'no-store' })).json();
      tokens = { ...json.palette, ...(options.palette ?? {}) };
      haze = json.depth?.haze ?? haze;
      style.meta = { slug: json.slug, name: json.name, palette: tokens, transitions: json.transitions, maxPush: json.depth?.maxPush };
      const { w, h } = env.size;
      screen = makeCanvas(w, h);
      Object.assign(screen.canvas.style, { position: 'fixed', left: '0', top: '0', width: `${w}px`, height: `${h}px` });
      document.body.style.margin = '0';
      document.body.appendChild(screen.canvas);
      slots = [makeCanvas(w, h), makeCanvas(w, h)];
      over = makeCanvas(w, h);
      plates = [makeCanvas(w, h), makeCanvas(w, h)];
      const seed = env.seed ?? 0;
      paper = def.paper?.make ? def.paper.make({ w, h, seed, tokens, json }) : makePaper({ w, h, seed, base: tokens.paper });
      art = await loadArt('./art/', { hasManifest: env.hasArt !== false });
      media = await loadMedia('./media/', { hasManifest: Boolean(env.hasMedia) });
      kit = createKit(painter, env);
      // the style's own calls work in every mode, so that their sounds reach the sound layer
      def.helpers?.(kit, { tokens, env, json, size: env.size });
      await def.init?.({ env, json, tokens, kit });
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
      const logging = Boolean(globalThis.__scenedesk?.textLog || globalThis.__scenedesk?.assetLog);
      over.ctx.setTransform(1, 0, 0, 1, 0, 0);
      over.ctx.clearRect(0, 0, w, h);
      overUsed = false;
      const cams = draws.map((d) => project(1, d.camera));
      draws.forEach((draw, i) => {
        current = slots[i];
        const { ctx } = current;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        if (!logging) ctx.clearRect(0, 0, w, h);
        kit.bind(draw, mode);
        draw.paint();
        if ('filter' in ctx) ctx.filter = 'none';
        if (logging) return;
        (def.air ?? paintAir)(ctx, draw.air, tokens);
        if (def.afterPaint) {
          ctx.save();
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          def.afterPaint(ctx, draw, { cam: cams[i], size: env.size, tokens, paper, canvas: current.canvas });
          ctx.restore();
        }
      });
      if (logging) {
        const cue = style.subtitles.find((c) => t >= c.t0 && t < c.t1);
        if (cue) {
          const size = Math.round(Math.min(w, h) * 0.046);
          const lines = cue.text.split('\n').length;
          const colours = def.subtitle?.(tokens) ?? { color: tokens.ink, halo: tokens.paper };
          over.ctx.setTransform(1, 0, 0, 1, 0, 0);
          drawText(over.ctx, {
            id: 'subtitle', text: cue.text, role: 'subtitle', x: w / 2, y: h * (1 - (env.safe?.bottom ?? 0.05)) - (size * 1.3 * lines) / 2 - size * 0.2, size, lineHeight: 1.3,
            family: env.fontRoles?.subtitle ?? env.fontRoles?.label ?? 'sans-serif', color: colours.color, stroke: { color: colours.halo, width: Math.max(4, size * 0.22) },
          });
        }
        return;
      }
      const { ctx } = screen;
      const lay = (target, cam) => (def.paper?.draw ? def.paper.draw(target, paper, env.size, cam, tokens) : drawPaper(target, paper, env.size, cam));
      const two = draws.length === 2;
      const incoming = draws[draws.length - 1];
      const tr = two && incoming.transition ? state(incoming.transition, incoming.p) : null;
      const e = tr ? tr.e : 1;
      if (two && def.fixedPaper) {
        // one sheet under both: the drawings move, the paper does not
        lay(ctx, cams[1]);
        def.transition.compose(ctx, slots[0].canvas, slots[1].canvas, tr ?? { kind: 'match-cut', e: 1, p: 1 }, env.size, tokens);
      } else if (two) {
        // each shot on its own sheet of paper (its own pan), so a transition shows one picture or the other
        draws.forEach((_, i) => {
          plates[i].ctx.setTransform(1, 0, 0, 1, 0, 0);
          lay(plates[i].ctx, cams[i]);
          plates[i].ctx.drawImage(slots[i].canvas, 0, 0);
        });
        // the arriving shot's paper under the composition, so no transition leaves the last frame showing at its edges
        lay(ctx, cams[1]);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        def.transition.compose(ctx, plates[0].canvas, plates[1].canvas, tr ?? { kind: 'match-cut', e: 1, p: 1 }, env.size, tokens);
      } else {
        lay(ctx, cams[0]);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(slots[0].canvas, 0, 0);
      }
      let light = { ...draws[0].light };
      if (two) light = blend(draws, e);
      else {
        const sc = cams[0];
        light.pools = (draws[0].light?.pools ?? []).map((pool) => ({ x: w / 2 + (pool.x - w / 2) * sc.scale + sc.dx, y: h / 2 + (pool.y - h / 2) * sc.scale + sc.dy, r: pool.r * sc.scale, gain: pool.gain ?? 0.6 }));
      }
      (def.light ?? paintLight)(ctx, env.size, light, json.light);
      if (def.grade) {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        def.grade(ctx, { t, size: env.size, tokens, draw: incoming, light, seed: env.seed ?? 0, canvas: screen.canvas });
        ctx.restore();
      }
      const cue = style.subtitles.find((c) => t >= c.t0 && t < c.t1);
      if (cue) {
        const size = Math.round(Math.min(w, h) * 0.046);
        const lines = cue.text.split('\n').length;
        const colours = def.subtitle?.(tokens) ?? { color: tokens.ink, halo: tokens.paper };
        over.ctx.setTransform(1, 0, 0, 1, 0, 0);
        drawText(over.ctx, {
          id: 'subtitle', text: cue.text, role: 'subtitle', x: w / 2, y: h * (1 - (env.safe?.bottom ?? 0.05)) - (size * 1.3 * lines) / 2 - size * 0.2, size, lineHeight: 1.3,
          family: env.fontRoles?.subtitle ?? env.fontRoles?.label ?? 'sans-serif', color: colours.color, stroke: { color: colours.halo, width: Math.max(4, size * 0.22) },
        });
        overUsed = true;
      }
      if (overUsed) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.drawImage(over.canvas, 0, 0);
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
    },
  };
  return style;
}
