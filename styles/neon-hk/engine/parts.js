// Neon Hong Kong cinema helpers: bokeh, neonSign, silhouette, sceneCard, timestamp, monologue, occlusion.
import { applyOcclusion } from '../../../engine/runtime/grade.js';
import { rngSeeded } from '../../../engine/runtime/random.js';
import { stepTime, tint } from './compose.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const easeOut = (t) => 1 - (1 - clamp01(t)) ** 3;

/** Dreamy wet-street out-of-focus neon orbs drifting in quantized step-print time with trailing echoes. */
export function bokeh(kit, o = {}) {
  const { key, count = 18, t = 0, z = 2.2, stepFps = 8, colors = ['cyan', 'crimson', 'amber', 'jade'] } = o;
  if (!key) throw new Error('kit.bokeh needs a key');
  const { w, h } = kit.size;
  const qt = stepTime(t, stepFps);
  const dt = 1 / stepFps;
  kit.raw((ctx, haze) => {
    const r = rngSeeded(key, 'bokeh');
    const orbs = Array.from({ length: count }, () => ({
      x: r.next() * w,
      y: h * (0.14 + r.next() * 0.72),
      rad: h * (0.025 + r.next() * 0.065),
      vx: (r.next() - 0.5) * 28,
      vy: (r.next() - 0.5) * 10,
      col: colors[Math.floor(r.next() * colors.length)],
      a: 0.14 + r.next() * 0.22,
    }));
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const [echo, decay] of [[2, 0.25], [1, 0.5], [0, 1]]) {
      const et = Math.max(0, qt - echo * dt);
      for (const orb of orbs) {
        const ox = ((orb.x + orb.vx * et) % (w + 160) + (w + 160)) % (w + 160) - 80;
        const oy = orb.y + orb.vy * et;
        const col = tint(kit.tokens, orb.col, kit.tokens.amber);
        const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, orb.rad);
        g.addColorStop(0, col);
        g.addColorStop(0.55, col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = orb.a * decay * (haze?.alpha ?? 1);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(ox, oy, orb.rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }, { z });
}

/** Nocturnal neon signboard with soft steady atmospheric glow (gentle slow breath, never strobing). */
export function neonSign(kit, o = {}) {
  const { key, x = kit.size.w * 0.76, y = kit.size.h * 0.34, text = '', color = 'crimson', vertical = false, t = 0, z = 1.3, p = 1 } = o;
  if (!key) throw new Error('kit.neonSign needs a key');
  const e = easeOut(p);
  const sz = o.size ?? kit.size.h * 0.044;
  const col = tint(kit.tokens, color, kit.tokens.crimson);
  const breath = 0.92 + 0.08 * Math.sin(t * 1.4);
  const chars = [...text].length;
  const bw = vertical ? sz * 1.9 : Math.max(sz * 3.4, chars * sz * 0.72 + sz * 1.1);
  const bh = vertical ? Math.max(sz * 3, chars * sz * 1.15 + sz * 0.9) : sz * 1.85;
  kit.raw((ctx, haze) => {
    if (e <= 0) return;
    ctx.save();
    ctx.globalAlpha = 0.24 * e * breath * (haze?.alpha ?? 1);
    const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(bw, bh) * 0.95);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - bw * 1.2, y - bh * 1.2, bw * 2.4, bh * 2.4);
    ctx.globalAlpha = 0.85 * e * (haze?.alpha ?? 1);
    ctx.fillStyle = kit.tokens.shadow;
    ctx.fillRect(x - bw / 2, y - bh / 2, bw, bh);
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(2, sz * 0.06);
    ctx.strokeRect(x - bw / 2, y - bh / 2, bw, bh);
    ctx.restore();
  }, { z });
  kit.text(`${key}:t`, text, {
    x, y, size: sz, role: 'label', align: 'center', z, weight: 600, vertical,
    color: kit.tokens.white, alpha: e,
  });
}

/** Atmospheric code-drawn Hong Kong nocturnal scenes with wet pavement reflection & step-printed echoes. */
export function silhouette(kit, o = {}) {
  const { key, kind = 'person', x = kit.size.w * 0.5, y = kit.size.h * 0.82, h = kit.size.h * 0.42, t = 0, z = 1, stepFps = 8, p = 1 } = o;
  if (!key) throw new Error('kit.silhouette needs a key');
  const e = easeOut(p);
  const qt = stepTime(t, stepFps);
  const dt = 1 / stepFps;
  kit.raw((ctx, haze) => {
    if (e <= 0) return;
    ctx.save();
    const baseAlpha = e * (haze?.alpha ?? 1);
    const drawKind = (ox, oy, alpha, rim) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      if (kind === 'person') {
        // coat silhouette walking gently across wet neon street
        const sway = Math.sin(qt * 1.8) * h * 0.02;
        ctx.fillStyle = '#060c0e';
        ctx.beginPath();
        ctx.arc(ox + sway, oy - h * 0.86, h * 0.095, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(ox - h * 0.14 + sway, oy - h * 0.74);
        ctx.lineTo(ox + h * 0.14 + sway, oy - h * 0.74);
        ctx.lineTo(ox + h * 0.2, oy - h * 0.14);
        ctx.lineTo(ox - h * 0.2, oy - h * 0.14);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(ox - h * 0.1, oy - h * 0.14, h * 0.06, h * 0.14);
        ctx.fillRect(ox + h * 0.04, oy - h * 0.14, h * 0.06, h * 0.14);
        if (rim) {
          ctx.strokeStyle = kit.tokens.amber;
          ctx.lineWidth = Math.max(2, h * 0.008);
          ctx.beginPath();
          ctx.moveTo(ox + h * 0.14 + sway, oy - h * 0.74);
          ctx.lineTo(ox + h * 0.2, oy - h * 0.14);
          ctx.stroke();
        }
      } else if (kind === 'alley') {
        // receding wet alley walls with shimmering neon floor reflections
        const w = h * 1.5;
        ctx.fillStyle = '#050a0b';
        ctx.fillRect(ox - w / 2, oy - h, w * 0.26, h);
        ctx.fillRect(ox + w * 0.24, oy - h, w * 0.26, h);
        // neon streaks reflected on wet road
        for (const [dx, col] of [[-w * 0.08, kit.tokens.cyan], [w * 0.06, kit.tokens.crimson], [0, kit.tokens.amber]]) {
          ctx.fillStyle = col;
          ctx.globalAlpha = alpha * 0.28;
          ctx.fillRect(ox + dx - w * 0.025, oy - h * 0.32, w * 0.05, h * 0.32);
        }
      } else if (kind === 'table') {
        // midnight noodle café table with steaming cup & warm amber pool
        const tw = h * 1.25;
        const g = ctx.createRadialGradient(ox, oy - h * 0.55, 0, ox, oy - h * 0.35, h * 0.72);
        g.addColorStop(0, kit.tokens.amber);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.globalAlpha = alpha * 0.22;
        ctx.fillRect(ox - tw, oy - h, tw * 2, h);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#070d0f';
        ctx.fillRect(ox - tw / 2, oy - h * 0.24, tw, h * 0.05);
        // cup & gentle steam
        ctx.fillStyle = '#182426';
        ctx.fillRect(ox - h * 0.08, oy - h * 0.36, h * 0.16, h * 0.12);
        ctx.strokeStyle = kit.tokens.ink2;
        ctx.lineWidth = 2;
        ctx.globalAlpha = alpha * 0.45;
        for (let s = -1; s <= 1; s += 2) {
          ctx.beginPath();
          ctx.moveTo(ox + s * h * 0.03, oy - h * 0.38);
          ctx.quadraticCurveTo(ox + s * h * 0.06 + Math.sin(qt * 2 + s) * 8, oy - h * 0.52, ox + s * h * 0.02, oy - h * 0.64);
          ctx.stroke();
        }
      }
      ctx.restore();
    };
    // step-printed trailing echoes
    for (const [echo, a] of [[2, 0.18], [1, 0.36], [0, 1]]) {
      const shift = kind === 'person' ? -echo * dt * 52 : 0;
      drawKind(x + shift, y, baseAlpha * a, echo === 0);
    }
    ctx.restore();
  }, { z });
}

/** Optional photograph / AI still frame with optical step-print echo. */
export function sceneCard(kit, o = {}) {
  const { key, x = 0, y = 0, w = kit.size.w, h = kit.size.h, asset, stepPrint = true, t = 0, z = 1.6, p = 1 } = o;
  if (!key) throw new Error('kit.sceneCard needs a key');
  const img = asset ? kit.image?.(asset) : null;
  if (!img) return;
  const e = easeOut(p);
  const qt = stepTime(t, 8);
  kit.raw((ctx, haze) => {
    const sc = Math.max(w / img.width, h / img.height) * (1 + 0.04 * clamp01(qt / 10));
    const dw = img.width * sc;
    const dh = img.height * sc;
    const dx = x + (w - dw) / 2;
    const dy = y + (h - dh) / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.globalAlpha = e * (haze?.alpha ?? 1);
    ctx.drawImage(img, dx, dy, dw, dh);
    if (stepPrint) {
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.16 * e;
      ctx.drawImage(img, dx + 14, dy, dw, dh);
    }
    ctx.restore();
  }, { z });
}

/** Iconic Hong Kong cinema exact date/time stamp. */
export function timestamp(kit, o = {}) {
  const { key, date = '1994.05.01', time = '23:58', place = '', x = kit.safe.x + kit.safe.w * 0.14, y = kit.safe.y + kit.safe.h * 0.16, p = 1, z = 0.4 } = o;
  if (!key) throw new Error('kit.timestamp needs a key');
  if (o.p !== undefined) kit.cue('write', p, `${key}:ts`);
  const e = easeOut(p);
  const sz = o.size ?? Math.max(24, kit.size.h * 0.028);
  const line = [date, time].filter(Boolean).join('  ·  ');
  kit.text(`${key}:dt`, line, { x, y, size: sz, role: 'label', align: o.align ?? 'left', z, color: kit.tokens.amber, alpha: e });
  if (place) {
    kit.text(`${key}:pl`, place, { x, y: y + sz * 1.35, size: sz * 0.88, role: 'label', align: o.align ?? 'left', z, color: kit.tokens.ink2, alpha: e });
  }
}

/** Warm ivory inner monologue inscription. */
export function monologue(kit, o = {}) {
  const { key, text = '', x = kit.size.w / 2, y = kit.size.h * 0.5, align = 'center', p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.monologue needs a key');
  const e = easeOut(p);
  kit.text(`${key}:m`, text, {
    x, y, size: o.size ?? kit.size.h * 0.058, role: 'title', align, z,
    color: kit.tokens.ink, maxWidth: o.maxWidth ?? kit.safe.w * 0.74, alpha: e,
  });
}

/** Foreground framing obstruction (doorframe, blinds, rain-glass) placed on top of the scene. */
export function occlusion(kit, o = {}) {
  const { kind = 'doorframe', side = 'left', alpha = 0.72, t = 0, z = 0.5 } = o;
  kit.raw((ctx) => {
    applyOcclusion(ctx, kit.size, { kind, side, alpha, color: kit.tokens.shadow, t });
  }, { z });
}
