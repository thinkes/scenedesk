// Product & SaaS demo style: sleek dark studio stage, browser/app window chrome, animated cursor with
// click ripple, callout badges and workflow step strips.
import { partial, resample, ring, trace } from '../../../engine/runtime/lines.js';
import { composeShared, easeInOut, sheetStyle } from '../../../engine/runtime/sheet.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const easeOut = (t) => 1 - (1 - clamp01(t)) ** 3;
const tint = (tokens, c, fb) => (c === undefined ? fb : tokens[c] ?? c);

function drawStage(ctx, _paper, size, _cam, tokens) {
  const { w, h } = size;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = tokens.paper;
  ctx.fillRect(0, 0, w, h);
  const g = ctx.createRadialGradient(w * 0.5, h * 0.15, 0, w * 0.5, h * 0.45, Math.hypot(w, h) * 0.65);
  g.addColorStop(0, 'rgba(59, 130, 246, 0.16)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0.15)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function paintStroke(ctx, points, o, tokens) {
  const pts = partial(resample(points, 8), o.progress ?? 1);
  if (pts.length < 2) return;
  ctx.save();
  ctx.globalAlpha *= (o.tone ?? 1) * (o.haze?.alpha ?? 1);
  ctx.strokeStyle = tint(tokens, o.color, tokens.accent);
  ctx.lineWidth = o.width ?? 2.4;
  ctx.lineCap = 'round';
  trace(ctx, pts);
  ctx.stroke();
  ctx.restore();
}

function paintMark(ctx, kind, o, tokens, fontFamily) {
  const p = clamp01(o.p ?? 1);
  const { x = 0, y = 0 } = o;
  if (kind === 'circle') return paintStroke(ctx, ring(x, y, o.r ?? 44, o.ry ?? (o.r ?? 44), { turns: 1 }), { width: 2.5, color: tint(tokens, o.color, tokens.accent), progress: p }, tokens);
  if (kind === 'underline') return paintStroke(ctx, [[x, y], [o.x2 ?? x + 160, o.y2 ?? y]], { width: 3, color: tint(tokens, o.color, tokens.accent), progress: p }, tokens);
  if (kind === 'dot' && p > 0) {
    ctx.save();
    ctx.fillStyle = tint(tokens, o.color, tokens.accent);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1, (o.r ?? 8) * p), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (kind === 'seal' && p > 0) {
    const sz = o.size ?? 44;
    const word = String(o.text ?? '').toUpperCase().slice(0, 12);
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.font = `700 ${sz * 0.5}px "${fontFamily}", sans-serif`;
    const tw = Math.max(sz * 2.2, ctx.measureText(word).width + sz * 0.8);
    const th = sz * 0.92;
    ctx.fillStyle = tokens.accent;
    ctx.beginPath();
    ctx.roundRect(x - tw / 2, y - th / 2, tw, th, th / 2);
    ctx.fill();
    ctx.fillStyle = tokens.white;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(word, x, y + 1);
    ctx.restore();
  }
}

function composeTransition(ctx, a, b, tr, size, tokens) {
  const { w, h } = size;
  const { e } = tr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (tr.kind === 'slide-panel') {
    const dx = w * e;
    ctx.drawImage(a, -dx, 0);
    ctx.drawImage(b, w - dx, 0);
    return;
  }
  composeShared(ctx, a, b, tr, size, tokens);
}

function appWindow(kit, o = {}) {
  const { key, x = kit.safe.x + kit.safe.w * 0.08, y = kit.safe.y + kit.safe.h * 0.14, w = kit.safe.w * 0.84, h = kit.safe.h * 0.72, title = 'workspace', asset, clip, t = 0, rows = [], p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.window needs a key');
  const e = easeOut(p);
  const barH = Math.max(38, h * 0.075);
  const dy = (1 - e) * 24;
  kit.raw((ctx, haze) => {
    if (e <= 0) return;
    ctx.save();
    ctx.globalAlpha = (haze?.alpha ?? 1) * e;
    ctx.fillStyle = kit.tokens.surface;
    ctx.beginPath();
    ctx.roundRect(x, y + dy, w, h, 14);
    ctx.fill();
    ctx.fillStyle = kit.tokens.chrome;
    ctx.beginPath();
    ctx.roundRect(x, y + dy, w, barH, [14, 14, 0, 0]);
    ctx.fill();
    // window traffic dots
    for (const [i, col] of ['#ef4444', '#f59e0b', '#22c55e'].entries()) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x + 22 + i * 20, y + dy + barH / 2, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = kit.tokens.border;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(x, y + dy, w, h, 14);
    ctx.stroke();
    // optional rows inside window when no screenshot/clip is passed
    if (!asset && !clip) {
      const list = rows.length ? rows : ['Automate workflow', 'Verify quality checks', 'Export 1080p MP4'];
      const rh = Math.min(72, (h - barH - 64) / Math.max(3, list.length));
      list.forEach((_, i) => {
        const ry = y + dy + barH + 30 + i * (rh + 14);
        ctx.fillStyle = i === (o.activeRow ?? 0) ? 'rgba(59, 130, 246, 0.22)' : 'rgba(255,255,255,0.03)';
        ctx.beginPath();
        ctx.roundRect(x + 32, ry, w - 64, rh, 10);
        ctx.fill();
        ctx.strokeStyle = i === (o.activeRow ?? 0) ? kit.tokens.accent : kit.tokens.border;
        ctx.lineWidth = i === (o.activeRow ?? 0) ? 2 : 1;
        ctx.stroke();
      });
    }
    ctx.restore();
  }, { z });
  kit.text(`${key}:bar`, title, { x: x + w / 2, y: y + dy + barH / 2, size: Math.max(20, barH * 0.44), role: 'label', align: 'center', z, color: kit.tokens.ink2, alpha: e });
  if (clip) {
    kit.clip(clip, { t, x: x + 2, y: y + dy + barH, w: w - 4, h: h - barH - 2, fit: 'cover', z: z - 0.05, p: e });
  } else if (asset && kit.image?.(asset)) {
    const img = kit.image(asset);
    kit.raw((ctx) => {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x + 2, y + dy + barH, w - 4, h - barH - 2, [0, 0, 12, 12]);
      ctx.clip();
      ctx.globalAlpha = e;
      ctx.drawImage(img, x + 2, y + dy + barH, w - 4, h - barH - 2);
      ctx.restore();
    }, { z: z - 0.05 });
  } else {
    const list = rows.length ? rows : ['Automate workflow', 'Verify quality checks', 'Export 1080p MP4'];
    const rh = Math.min(72, (h - barH - 64) / Math.max(3, list.length));
    list.forEach((label, i) => {
      const ry = y + dy + barH + 30 + i * (rh + 14) + rh / 2;
      kit.text(`${key}:r${i}`, label, { x: x + 56, y: ry, size: Math.max(24, rh * 0.4), role: 'label', align: 'left', z: z - 0.05, color: kit.tokens.ink, alpha: e });
    });
  }
  return { x, y, w, h, barH };
}

function cursor(kit, o = {}) {
  const { key, from = [kit.size.w * 0.2, kit.size.h * 0.7], to = [kit.size.w * 0.5, kit.size.h * 0.48], clickAt = 0.75, p = 1, z = 0.5 } = o;
  if (!key) throw new Error('kit.cursor needs a key');
  const move = easeInOut(clamp01(p / Math.max(0.1, clickAt)));
  const x = from[0] + (to[0] - from[0]) * move;
  const y = from[1] + (to[1] - from[1]) * move;
  if (o.p !== undefined && p >= clickAt) kit.cue('tap', p - clickAt + 0.01, `${key}:click`);
  kit.raw((ctx) => {
    ctx.save();
    if (p >= clickAt) {
      const rp = clamp01((p - clickAt) / Math.max(0.05, 1 - clickAt));
      ctx.strokeStyle = kit.tokens.accent;
      ctx.globalAlpha = 1 - rp;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 8 + rp * 34, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = kit.tokens.white;
    ctx.strokeStyle = kit.tokens.black;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + 26);
    ctx.lineTo(x + 7, y + 20);
    ctx.lineTo(x + 17, y + 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }, { z });
}

function steps(kit, o = {}) {
  const { key, items = ['Connect', 'Automate', 'Deliver'], active = 0, x = kit.size.w / 2, y = kit.safe.y + kit.safe.h * 0.06, p = 1, z = 0.6 } = o;
  if (!key) throw new Error('kit.steps needs a key');
  const e = easeOut(p);
  const gap = kit.safe.w / Math.max(3, items.length + 1);
  const startX = x - ((items.length - 1) * gap) / 2;
  items.forEach((label, i) => {
    const cx = startX + i * gap;
    const isAct = i === active;
    kit.text(`${key}:s${i}`, `0${i + 1}  ${label}`, {
      x: cx, y, size: Math.max(22, kit.size.h * 0.028), role: 'label', align: 'center', z,
      weight: isAct ? 700 : 500, color: isAct ? kit.tokens.white : kit.tokens.ink2, alpha: e,
    });
    if (isAct) {
      kit.raw((ctx) => {
        ctx.fillStyle = kit.tokens.accent;
        ctx.globalAlpha = e;
        ctx.fillRect(cx - 48, y + 20, 96, 3.5);
      }, { z });
    }
  });
}

function callout(kit, o = {}) {
  const { key, x = kit.size.w * 0.78, y = kit.size.h * 0.34, to, title = '', p = 1, z = 0.6 } = o;
  if (!key) throw new Error('kit.callout needs a key');
  const e = easeOut(p);
  if (to) kit.stroke([[x, y], to], { key: `${key}:ln`, width: 2.2, color: 'accent', progress: e, z });
  kit.text(`${key}:t`, title, { x, y: y - 16, size: Math.max(24, kit.size.h * 0.03), role: 'label', align: 'center', z, weight: 600, color: kit.tokens.white, alpha: e });
}

/** @param {{ palette?: object }} [options] */
export function productDemo(options = {}) {
  return sheetStyle(
    {
      slug: 'product-demo',
      name: 'Product & SaaS demo',
      json: new URL('../style.json', import.meta.url),
      fixedPaper: true,
      paper: { make: () => ({}), draw: drawStage },
      stroke: paintStroke,
      mark: paintMark,
      subtitle: (tokens) => ({ color: tokens.ink, halo: tokens.black }),
      transition: { state: (tr, p) => ({ kind: tr.kind, p, e: easeInOut(p) }), compose: composeTransition },
      helpers(kit) {
        kit.window = (o) => appWindow(kit, o);
        kit.cursor = (o) => cursor(kit, o);
        kit.steps = (o) => steps(kit, o);
        kit.callout = (o) => callout(kit, o);
      },
    },
    options,
  );
}

export default productDemo;
