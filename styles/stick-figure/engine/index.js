// The stick-figure style (§6.4): a felt-tip pen on white paper. People are a circle and four lines; one accent
// colour carries the point; the film moves from one person to a crowd.
//
//   import { stickFigure } from '/@scenedesk/styles/stick-figure/engine/index.js';
//   defineFilm({ style: stickFigure(), shots: [ … ] });
//
// The Style contract: { meta, subtitles, kit, init(env), frame(t, draws, { mode }) }. Each shot paints with the kit
// onto a 2D canvas of its own; the frame is the paper, the shot (or two, inside a transition), the light, and the
// subtitles on the layer above. Options: { palette: { … } } overrides tokens.
import { createKit } from '../../../engine/runtime/kit.js';
import { makeCanvas } from '../../../engine/runtime/canvas.js';
import { loadArt } from '../../../engine/runtime/art.js';
import { project } from '../../../engine/runtime/camera.js';
import { drawText } from '../../../engine/runtime/text.js';
import { bubble, crowd, figure, ground, icon } from './figure.js';
import { paintMark, paintStroke } from './marker.js';
import { composeTransition, drawPaper, makePaper, paintAir, paintLight, transitionState } from './compose.js';

const lerp = (a, b, k) => a + (b - a) * k;
const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const FAR = 1.05; // layers beyond this are paler: depth by tone, as the pen gets lighter

/**
 * @param {{ palette?: object }} [options]
 */
export function stickFigure(options = {}) {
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
  let current;
  let kit;
  let haze = 0.55;

  const hazeOf = (z) => ({ alpha: z <= FAR ? 1 : 1 / (1 + haze * (z - 1)), blur: 0 });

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

  // a picture placed in the shot: generated art, revealed the way the kit asks for
  function asset(ctx, img, o) {
    ctx.save();
    ctx.globalAlpha *= (o.alpha ?? 1) * (o.haze?.alpha ?? 1);
    const p = o.reveal === 'none' ? 1 : o.p;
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
    haze: hazeOf,
    stroke: (ctx, points, o) => paintStroke(ctx, points, o, tokens),
    asset,
    mark: (ctx, kind, o) => paintMark(ctx, kind, o, tokens, env.fontRoles?.title ?? env.fontRoles?.label ?? 'sans-serif'),
    wash,
    path,
  };

  const blend = (draws, e) => {
    const [a, b] = draws.map((d) => d.light);
    const mix = (k) => lerp(a[k] ?? 0, b[k] ?? 0, e);
    return { ...b, warmth: mix('warmth'), exposure: mix('exposure'), vignette: mix('vignette'), flash: Math.max(a.flash ?? 0, b.flash ?? 0), flickerNow: mix('flickerNow'), pools: [] };
  };

  const style = {
    meta: { slug: 'stick-figure', name: 'Stick-figure explainer', transitions: {} },
    subtitles: [],
    get kit() {
      return kit;
    },

    async init(e) {
      env = e;
      json = await (await fetch(new URL('../style.json', import.meta.url), { cache: 'no-store' })).json();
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
      paper = makePaper({ w, h, seed: env.seed ?? 0, base: tokens.paper });
      art = await loadArt('./art/', { hasManifest: env.hasArt !== false });
      kit = createKit(painter, env);
      // the people and what sits beside them, on the kit under their own names; they work in every mode so that
      // their sounds reach the sound layer
      kit.figure = (o) => figure(kit, o);
      kit.crowd = (o) => crowd(kit, o);
      kit.bubble = (o) => bubble(kit, o);
      kit.icon = (name, o) => icon(kit, name, o);
      kit.ground = (o) => ground(kit, o);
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
        const { ctx } = current;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, w, h);
        kit.bind(draw, mode);
        draw.paint();
        paintAir(ctx, draw.air, tokens);
      });
      const { ctx } = screen;
      const two = draws.length === 2;
      const incoming = draws[draws.length - 1];
      const tr = two && incoming.transition ? transitionState(incoming.transition, incoming.p) : null;
      const e = tr ? tr.e : 1;
      const cams = draws.map((d) => project(1, d.camera));
      if (two) {
        // each shot on its own sheet of paper (its own pan), so a transition shows one picture or the other
        draws.forEach((_, i) => {
          plates[i].ctx.setTransform(1, 0, 0, 1, 0, 0);
          drawPaper(plates[i].ctx, paper, env.size, cams[i]);
          plates[i].ctx.drawImage(slots[i].canvas, 0, 0);
        });
        composeTransition(ctx, plates[0].canvas, plates[1].canvas, tr ?? { kind: 'match-cut', e: 1, p: 1 }, env.size, { accent: tokens.accent, paper: tokens.paper });
      } else {
        drawPaper(ctx, paper, env.size, cams[0]);
        ctx.drawImage(slots[0].canvas, 0, 0);
      }
      let light = { ...draws[0].light };
      if (two) light = blend(draws, e);
      else {
        const sc = cams[0];
        light.pools = (draws[0].light?.pools ?? []).map((pool) => ({ x: w / 2 + (pool.x - w / 2) * sc.scale + sc.dx, y: h / 2 + (pool.y - h / 2) * sc.scale + sc.dy, r: pool.r * sc.scale, gain: pool.gain ?? 0.6 }));
      }
      paintLight(ctx, env.size, light, json.light);
      const cue = style.subtitles.find((c) => t >= c.t0 && t < c.t1);
      if (cue) {
        const size = Math.round(Math.min(w, h) * 0.046);
        const lines = cue.text.split('\n').length;
        over.ctx.setTransform(1, 0, 0, 1, 0, 0);
        drawText(over.ctx, {
          id: 'subtitle', text: cue.text, role: 'subtitle', x: w / 2, y: h * (1 - (env.safe?.bottom ?? 0.05)) - (size * 1.3 * lines) / 2 - size * 0.2, size, lineHeight: 1.3,
          family: env.fontRoles?.subtitle ?? env.fontRoles?.label ?? 'sans-serif', color: tokens.ink, stroke: { color: tokens.paper, width: Math.max(4, size * 0.22) },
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
