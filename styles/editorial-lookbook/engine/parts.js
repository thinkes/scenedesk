// Editorial lookbook helpers: masthead, plate, spec, quote, swatch, cta.
import { tint } from './compose.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const easeOut = (t) => 1 - (1 - clamp01(t)) ** 3;

export function masthead(kit, o = {}) {
  const { key, title = 'COLLECTION', issue = 'NO. 01', season = '', p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.masthead needs a key');
  const s = kit.safe;
  const e = easeOut(p);
  const y = o.y ?? s.y + s.h * 0.035;
  const sz = Math.max(22, kit.size.h * 0.024);
  kit.text(`${key}:issue`, issue, { x: s.x, y, size: sz, role: 'label', align: 'left', z, color: kit.tokens.ink2, alpha: e });
  kit.text(`${key}:title`, title, { x: s.x + s.w / 2, y, size: sz * 1.12, role: 'label', align: 'center', z, weight: 600, color: kit.tokens.ink, alpha: e });
  if (season) kit.text(`${key}:season`, season, { x: s.x + s.w, y, size: sz, role: 'label', align: 'right', z, color: kit.tokens.ink2, alpha: e });
  kit.raw((ctx, haze) => {
    ctx.globalAlpha = (haze?.alpha ?? 1) * e;
    ctx.fillStyle = kit.tokens.rule;
    ctx.fillRect(s.x, y + sz * 0.9, s.w * e, 1.2);
  }, { z });
}

/** Framed magazine photograph or studio product plate with gentle Ken Burns drift and figure caption. */
export function plate(kit, o = {}) {
  const { key, x = kit.safe.x, y = kit.safe.y + kit.safe.h * 0.1, w = kit.safe.w * 0.48, h = kit.safe.h * 0.74, asset, caption = '', number = '', pan = 0, zoom = 0.04, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.plate needs a key');
  if (o.p !== undefined) kit.cue('paper', p, `${key}:plate`);
  const e = easeOut(p);
  const pad = Math.min(w, h) * 0.035;
  const bg = tint(kit.tokens, o.tint, kit.tokens.mat);
  const img = asset ? kit.image?.(asset) : null;
  kit.raw((ctx, haze) => {
    if (e <= 0) return;
    ctx.save();
    ctx.globalAlpha = (haze?.alpha ?? 1) * e;
    ctx.fillStyle = kit.tokens.white;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = kit.tokens.rule;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x, y, w, h);
    // clipped inner window
    const ix = x + pad;
    const iy = y + pad;
    const iw = w - pad * 2;
    const ih = h - pad * 2;
    ctx.beginPath();
    ctx.rect(ix, iy, iw, ih * e);
    ctx.clip();
    ctx.fillStyle = bg;
    ctx.fillRect(ix, iy, iw, ih);
    if (img) {
      const sc = Math.max(iw / img.width, ih / img.height) * (1 + zoom * p);
      const dw = img.width * sc;
      const dh = img.height * sc;
      ctx.drawImage(img, ix + (iw - dw) / 2 + pan * 24 * p, iy + (ih - dh) / 2, dw, dh);
    } else {
      // sculptural minimal studio silhouette placeholder when no external photograph is supplied
      const cx = ix + iw * 0.5;
      const base = iy + ih * 0.78;
      const g = ctx.createLinearGradient(ix, iy, ix + iw, iy + ih);
      g.addColorStop(0, bg);
      g.addColorStop(1, kit.tokens.clay ?? '#c89d7c');
      ctx.fillStyle = g;
      ctx.globalAlpha = 0.42 * e;
      ctx.fillRect(ix, iy, iw, ih);
      ctx.globalAlpha = 0.85 * e;
      ctx.fillStyle = kit.tokens.ink2;
      ctx.beginPath();
      ctx.roundRect(cx - iw * 0.16, base - ih * 0.42, iw * 0.32, ih * 0.42, iw * 0.04);
      ctx.fill();
      ctx.fillStyle = kit.tokens.accent;
      ctx.fillRect(cx - iw * 0.16, base - ih * 0.24, iw * 0.32, ih * 0.06);
      ctx.strokeStyle = kit.tokens.rule;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ix + iw * 0.12, base);
      ctx.lineTo(ix + iw * 0.88, base);
      ctx.stroke();
    }
    ctx.restore();
  }, { z });
  if (caption || number) {
    const line = [number, caption].filter(Boolean).join('  —  ');
    kit.text(`${key}:cap`, line, {
      x, y: y + h + Math.max(22, kit.size.h * 0.028), size: Math.max(22, kit.size.h * 0.023), role: 'label', align: 'left', z,
      color: kit.tokens.ink2, alpha: clamp01((p - 0.3) / 0.7), maxWidth: w,
    });
  }
  return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 };
}

export function spec(kit, o = {}) {
  const { key, x = kit.size.w * 0.56, y = kit.size.h * 0.5, w = kit.safe.w * 0.38, items = [], p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.spec needs a key');
  const rowH = o.rowH ?? kit.size.h * 0.062;
  const sz = Math.max(22, kit.size.h * 0.024);
  items.forEach((item, i) => {
    const rp = clamp01((p * items.length - i * 0.7) / 1.0);
    if (rp <= 0) return;
    const ry = y + i * rowH;
    kit.raw((ctx, haze) => {
      ctx.globalAlpha = (haze?.alpha ?? 1) * rp;
      ctx.fillStyle = kit.tokens.rule;
      ctx.fillRect(x, ry - rowH * 0.42, w * rp, 1);
    }, { z });
    kit.text(`${key}:k${i}`, String(item.label ?? '').toUpperCase(), { x, y: ry, size: sz, role: 'label', align: 'left', z, color: kit.tokens.ink2, alpha: rp });
    kit.text(`${key}:v${i}`, String(item.value ?? ''), { x: x + w, y: ry, size: sz, role: 'label', align: 'right', z, weight: 600, color: kit.tokens.ink, alpha: rp });
  });
}

export function quote(kit, o = {}) {
  const { key, text = '', by = '', x = kit.size.w / 2, y = kit.size.h * 0.48, w = kit.safe.w * 0.68, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.quote needs a key');
  const e = easeOut(p);
  const sz = o.size ?? kit.size.h * 0.056;
  kit.raw((ctx, haze) => {
    ctx.globalAlpha = (haze?.alpha ?? 1) * e;
    ctx.fillStyle = kit.tokens.rule;
    ctx.fillRect(x - (w * 0.35) * e, y - sz * 1.45, w * 0.7 * e, 1.2);
    ctx.fillRect(x - (w * 0.35) * e, y + sz * 1.6, w * 0.7 * e, 1.2);
  }, { z });
  kit.text(`${key}:q`, text, { x, y, size: sz, role: 'title', align: 'center', z, color: kit.tokens.ink, maxWidth: w, alpha: e });
  if (by) {
    kit.text(`${key}:by`, by.toUpperCase(), {
      x, y: y + sz * 1.05, size: Math.max(22, sz * 0.38), role: 'label', align: 'center', z, color: kit.tokens.ink2, alpha: clamp01((p - 0.35) / 0.65),
    });
  }
}

export function swatch(kit, o = {}) {
  const { key, x = kit.size.w * 0.56, y = kit.size.h * 0.78, colors = ['clay', 'olive', 'slate'], labels = [], p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.swatch needs a key');
  const r = o.r ?? kit.size.h * 0.022;
  const gap = r * 4.2;
  const e = easeOut(p);
  colors.forEach((c, i) => {
    const cx = x + r + i * gap;
    kit.raw((ctx, haze) => {
      ctx.globalAlpha = (haze?.alpha ?? 1) * e;
      ctx.fillStyle = tint(kit.tokens, c, c);
      ctx.beginPath();
      ctx.arc(cx, y, r * e, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = kit.tokens.rule;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }, { z });
    if (labels[i]) {
      kit.text(`${key}:l${i}`, labels[i], { x: cx, y: y + r * 2.1, size: Math.max(20, r * 0.9), role: 'label', align: 'center', z, color: kit.tokens.ink2, alpha: e });
    }
  });
}

export function cta(kit, o = {}) {
  const { key, title = '', sub = '', url = '', x = kit.size.w / 2, y = kit.size.h * 0.45, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.cta needs a key');
  const e = easeOut(p);
  kit.text(`${key}:t`, title, { x, y, size: o.size ?? kit.size.h * 0.085, role: 'title', align: 'center', z, color: kit.tokens.ink, alpha: e });
  if (sub) kit.text(`${key}:s`, sub, { x, y: y + kit.size.h * 0.11, size: kit.size.h * 0.032, role: 'label', align: 'center', z, color: kit.tokens.ink2, alpha: e });
  if (url) kit.text(`${key}:u`, url.toUpperCase(), { x, y: y + kit.size.h * 0.21, size: Math.max(22, kit.size.h * 0.024), role: 'label', align: 'center', z, color: kit.tokens.accent, alpha: clamp01((p - 0.3) / 0.7) });
}
