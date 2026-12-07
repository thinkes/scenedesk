// The plain style: flat paper and simple marks drawn straight onto one 2D canvas, with no WebGL. It is the
// engine's own test and diagnostic style, and the smallest example of the Style contract:
//
//   { meta, init(env), frame(t, draws, { mode }), kit }
//
//   meta    what style.json would say: palette, transitions and the meanings each may carry
//   init    called once by film.ready with the page's environment (size, fonts, safe area, emit …)
//   frame   draws one frame: each draw is a shot at this time (two inside a transition), already holding its
//           camera, light and atmosphere; the style binds the kit to it and calls draw.paint()
import { loadArt } from './art.js';
import { makeCanvas } from './canvas.js';
import { createKit } from './kit.js';
import { drawText } from './text.js';

const META = {
  slug: 'plain',
  name: 'Plain',
  palette: { paper: '#f4f1ea', ink: '#1b1a17', accent: '#b8312f', mute: '#8a8478' },
  transitions: { fade: { means: ['time', 'place', 'chapter', 'scale', 'link', 'contrast'] } },
};

// A polyline cut to the share `progress` of its length.
function partial(points, progress) {
  if (progress >= 1) return points;
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  const target = lengths.at(-1) * progress;
  const out = [points[0]];
  for (let i = 1; i < points.length; i++) {
    if (lengths[i] <= target) out.push(points[i]);
    else {
      const k = (target - lengths[i - 1]) / Math.max(1e-9, lengths[i] - lengths[i - 1]);
      out.push([points[i - 1][0] + (points[i][0] - points[i - 1][0]) * k, points[i - 1][1] + (points[i][1] - points[i - 1][1]) * k]);
      break;
    }
  }
  return out;
}

/**
 * @param {{ palette?: object }} [options]
 */
export function plainStyle(options = {}) {
  const tokens = { ...META.palette, ...(options.palette ?? {}) };
  let screen;
  let slots;
  let art = new Map();
  let current;
  let kit;
  let env = {};

  const painter = {
    tokens,
    target: () => current.ctx,
    image: (name) => art.get(name),
    haze: (z) => ({ alpha: z > 1 ? 1 / (1 + 0.6 * (z - 1)) : 1, blur: 0 }),
    stroke(ctx, points, o) {
      const pts = partial(points, o.progress);
      if (pts.length < 2) return;
      ctx.save();
      ctx.globalAlpha *= (o.tone ?? 1) * o.haze.alpha;
      ctx.strokeStyle = o.color ?? tokens.ink;
      ctx.lineWidth = o.width ?? 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (const [x, y] of pts.slice(1)) ctx.lineTo(x, y);
      ctx.stroke();
      ctx.restore();
    },
    asset(ctx, img, o) {
      ctx.save();
      ctx.globalAlpha *= (o.alpha ?? 1) * o.haze.alpha * (o.reveal === 'none' ? 1 : o.p);
      if (o.flip) {
        ctx.translate(o.x + o.w, o.y);
        ctx.scale(-1, 1);
        ctx.drawImage(img, 0, 0, o.w, o.h);
      } else ctx.drawImage(img, o.x, o.y, o.w, o.h);
      ctx.restore();
    },
    mark(ctx, kind, o) {
      ctx.save();
      ctx.globalAlpha *= o.haze.alpha;
      ctx.strokeStyle = o.color ?? tokens.ink;
      ctx.fillStyle = o.color ?? tokens.accent;
      ctx.lineWidth = o.width ?? 5;
      ctx.lineCap = 'round';
      const { x = 0, y = 0, r = 40, x2 = x + 100, y2 = y } = o;
      ctx.beginPath();
      if (kind === 'circle') ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * o.p);
      else if (kind === 'underline' || kind === 'arrow') {
        ctx.moveTo(x, y);
        ctx.lineTo(x + (x2 - x) * o.p, y + (y2 - y) * o.p);
      } else if (kind === 'dot') ctx.arc(x, y, r * o.p, 0, Math.PI * 2);
      else if (kind === 'seal') {
        ctx.globalAlpha *= Math.min(1, o.p * 2);
        ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      if (kind === 'dot') ctx.fill();
      else if (kind !== 'seal') ctx.stroke();
      ctx.restore();
    },
    wash(ctx, o) {
      ctx.save();
      ctx.globalAlpha *= (o.alpha ?? 0.3) * o.haze.alpha;
      ctx.fillStyle = o.color ?? tokens.mute;
      if (o.shape === 'ellipse') {
        ctx.beginPath();
        ctx.ellipse(o.x + o.w / 2, o.y + o.h / 2, o.w / 2, o.h / 2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else ctx.fillRect(o.x ?? 0, o.y ?? 0, o.w ?? 100, o.h ?? 100);
      ctx.restore();
    },
    path(ctx, points, o) {
      ctx.save();
      ctx.globalAlpha *= (o.alpha ?? 1) * o.haze.alpha;
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
      if (o.closed || o.fill) ctx.closePath();
      if (o.fill) {
        ctx.fillStyle = o.color ?? tokens.ink;
        ctx.fill();
      }
      if (o.stroke !== false && !o.fill) {
        ctx.strokeStyle = o.color ?? tokens.ink;
        ctx.lineWidth = o.width ?? 4;
        ctx.stroke();
      }
      ctx.restore();
    },
  };

  // burned-in subtitles: the cue showing at t, centred above the bottom of the safe area
  function subtitle(ctx, t, cues) {
    const cue = cues.find((c) => t >= c.t0 && t < c.t1);
    if (!cue) return;
    const { w, h } = env.size;
    const size = Math.round(h * 0.045);
    const lines = cue.text.split('\n').length;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawText(ctx, {
      id: 'subtitle', text: cue.text, role: 'subtitle', x: w / 2, y: h * (1 - (env.safe?.bottom ?? 0.05)) - (size * 1.25 * lines) / 2,
      size, family: env.fontRoles?.subtitle ?? env.fontRoles?.label ?? 'serif', color: tokens.ink, stroke: { color: tokens.paper, width: size * 0.18 },
    });
  }

  const style = {
    meta: META,
    subtitles: [],
    get kit() {
      return kit;
    },
    async init(e) {
      env = e;
      screen = makeCanvas(env.size.w, env.size.h);
      Object.assign(screen.canvas.style, { position: 'fixed', left: '0', top: '0', width: `${env.size.w}px`, height: `${env.size.h}px` });
      document.body.style.margin = '0';
      document.body.appendChild(screen.canvas);
      slots = [makeCanvas(env.size.w, env.size.h), makeCanvas(env.size.w, env.size.h)];
      art = await loadArt('./art/', { hasManifest: env.hasArt !== false });
      kit = createKit(painter, env);
    },
    frame(t, draws, { mode = 'draw' } = {}) {
      const { ctx } = screen;
      if (mode !== 'events') {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = tokens.paper;
        ctx.fillRect(0, 0, screen.canvas.width, screen.canvas.height);
      }
      draws.forEach((draw, i) => {
        const slot = slots[i];
        current = slot;
        if (mode !== 'events') {
          slot.ctx.setTransform(1, 0, 0, 1, 0, 0);
          slot.ctx.clearRect(0, 0, slot.canvas.width, slot.canvas.height);
        }
        kit.bind(draw, mode);
        draw.paint();
        if (mode === 'events') return;
        slot.ctx.setTransform(1, 0, 0, 1, 0, 0);
        for (const p of draw.air) {
          slot.ctx.globalAlpha = p.alpha;
          slot.ctx.fillStyle = p.kind === 'snow' ? '#ffffff' : tokens.mute;
          slot.ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        }
        slot.ctx.globalAlpha = 1;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = draw.role === 'out' ? 1 - draw.p : draw.role === 'in' ? draw.p : 1;
        ctx.drawImage(slot.canvas, 0, 0);
        ctx.globalAlpha = 1;
      });
      if (mode !== 'events' && style.subtitles.length > 0) subtitle(ctx, t, style.subtitles);
    },
  };
  return style;
}
