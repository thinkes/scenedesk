// Mixed-media collage & data style: warm newsprint paper, clippings with yellow highlighter sweeps,
// animated bar/line charts, taped photo cutouts, and paper-rip / highlight-wipe transitions.
import { partial, resample, ring, trace } from '../../../engine/runtime/lines.js';
import { composeShared, easeInOut, sheetStyle } from '../../../engine/runtime/sheet.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const easeOut = (t) => 1 - (1 - clamp01(t)) ** 3;
const tint = (tokens, c, fb) => (c === undefined ? fb : tokens[c] ?? c);

function paintStroke(ctx, points, o, tokens) {
  const pts = partial(resample(points, 8), o.progress ?? 1);
  if (pts.length < 2) return;
  ctx.save();
  ctx.globalAlpha *= (o.tone ?? 1) * (o.haze?.alpha ?? 1);
  ctx.strokeStyle = tint(tokens, o.color, tokens.ink);
  ctx.lineWidth = o.width ?? 3;
  ctx.lineCap = 'round';
  trace(ctx, pts);
  ctx.stroke();
  ctx.restore();
}

function paintMark(ctx, kind, o, tokens, fontFamily) {
  const p = clamp01(o.p ?? 1);
  const { x = 0, y = 0 } = o;
  if (kind === 'circle') return paintStroke(ctx, ring(x, y, o.r ?? 46, o.ry ?? (o.r ?? 46), { turns: 1 }), { width: 3.5, color: tint(tokens, o.color, tokens.accent), progress: p }, tokens);
  if (kind === 'underline') return paintStroke(ctx, [[x, y], [o.x2 ?? x + 180, o.y2 ?? y]], { width: 5, color: tint(tokens, o.color, tokens.highlight), progress: p }, tokens);
  if (kind === 'dot' && p > 0) {
    ctx.save();
    ctx.fillStyle = tint(tokens, o.color, tokens.accent);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1, (o.r ?? 10) * p), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (kind === 'seal' && p > 0) {
    const sz = o.size ?? 48;
    const word = String(o.text ?? '').toUpperCase().slice(0, 14);
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.font = `700 ${sz * 0.5}px "${fontFamily}", monospace`;
    const tw = Math.max(sz * 2, ctx.measureText(word).width + sz * 0.8);
    const th = sz * 0.92;
    ctx.fillStyle = tokens.highlight;
    ctx.fillRect(x - tw / 2, y - th / 2, tw, th);
    ctx.strokeStyle = tokens.ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - tw / 2, y - th / 2, tw, th);
    ctx.fillStyle = tokens.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(word, x, y + 1);
    ctx.restore();
  }
}

function composeTransition(ctx, a, b, tr, size, tokens) {
  const { w, h } = size;
  const { e, p } = tr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (tr.kind === 'highlight-wipe') {
    const x = w * e;
    const band = Math.max(18, w * 0.09 * Math.sin(Math.PI * clamp01(p)));
    ctx.drawImage(a, 0, 0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, x, h);
    ctx.clip();
    ctx.drawImage(b, 0, 0);
    ctx.restore();
    if (band > 1) {
      ctx.fillStyle = tokens.highlight;
      ctx.fillRect(x - band / 2, 0, band, h);
    }
    return;
  }
  if (tr.kind === 'paper-rip') {
    const x = w * e;
    ctx.drawImage(a, 0, 0);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let y = 0; y <= h; y += 28) {
      const jag = ((y * 17) % 23) - 11;
      ctx.lineTo(x + jag, y);
    }
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(b, 0, 0);
    ctx.restore();
    return;
  }
  composeShared(ctx, a, b, tr, size, tokens);
}

function clipping(kit, o = {}) {
  const { key, x = kit.safe.x + kit.safe.w * 0.04, y = kit.safe.y + kit.safe.h * 0.14, w = kit.safe.w * 0.44, h = kit.safe.h * 0.68, kicker = 'REPORT', headline = '', body = '', source = '', p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.clipping needs a key');
  if (o.p !== undefined) kit.cue('paper', p, `${key}:clip`);
  const e = easeOut(p);
  const dy = (1 - e) * 28;
  kit.raw((ctx, haze) => {
    if (e <= 0) return;
    ctx.save();
    ctx.globalAlpha = (haze?.alpha ?? 1) * e;
    ctx.fillStyle = 'rgba(26, 28, 30, 0.1)';
    ctx.fillRect(x + 8, y + dy + 10, w, h);
    ctx.fillStyle = kit.tokens.clip;
    ctx.fillRect(x, y + dy, w, h);
    ctx.strokeStyle = kit.tokens.ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y + dy, w, h);
    // bold top mast bar
    ctx.fillStyle = kit.tokens.ink;
    ctx.fillRect(x, y + dy, w, Math.max(36, h * 0.09));
    // yellow highlighter bar behind headline
    if (p > 0.35) {
      const hp = clamp01((p - 0.35) / 0.5);
      ctx.fillStyle = kit.tokens.highlight;
      ctx.fillRect(x + 24, y + dy + h * 0.24, (w - 48) * hp, h * 0.14);
    }
    ctx.restore();
  }, { z });
  kit.text(`${key}:k`, kicker.toUpperCase(), { x: x + 20, y: y + dy + Math.max(18, h * 0.045), size: Math.max(20, h * 0.045), role: 'label', align: 'left', z, weight: 700, color: kit.tokens.white, alpha: e });
  if (headline) kit.text(`${key}:h`, headline, { x: x + 26, y: y + dy + h * 0.31, size: Math.max(30, h * 0.092), role: 'title', align: 'left', z, weight: 700, color: kit.tokens.ink, maxWidth: w - 52, alpha: e });
  if (body) kit.text(`${key}:b`, body, { x: x + 26, y: y + dy + h * 0.58, size: Math.max(24, h * 0.056), role: 'label', align: 'left', z, color: kit.tokens.ink2, maxWidth: w - 52, alpha: e });
  if (source) kit.text(`${key}:s`, source.toUpperCase(), { x: x + 26, y: y + dy + h * 0.88, size: Math.max(20, h * 0.04), role: 'label', align: 'left', z, color: kit.tokens.ink2, alpha: e });
}

function chart(kit, o = {}) {
  const { key, x = kit.safe.x + kit.safe.w * 0.52, y = kit.safe.y + kit.safe.h * 0.18, w = kit.safe.w * 0.44, h = kit.safe.h * 0.62, type = 'bar', title = '', data = [], unit = '', p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.chart needs a key');
  if (o.p !== undefined) kit.cue('brush', p, `${key}:ch`);
  const e = easeOut(p);
  const rows = data.length ? data : [{ label: '2021', value: 28 }, { label: '2022', value: 46 }, { label: '2023', value: 64 }, { label: '2024', value: 92, highlight: true }];
  const maxVal = Math.max(1, ...rows.map((d) => Number(d.value) || 0));
  const top = y + (title ? 68 : 20);
  const bottom = y + h - 56;
  const chartH = Math.max(80, bottom - top);
  if (title) kit.text(`${key}:t`, title, { x, y: y + 20, size: Math.max(26, kit.size.h * 0.036), role: 'title', align: 'left', z, weight: 700, color: kit.tokens.ink, alpha: e });
  kit.raw((ctx) => {
    ctx.save();
    ctx.strokeStyle = kit.tokens.ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, bottom);
    ctx.lineTo(x + w, bottom);
    ctx.stroke();
    if (type === 'line') {
      ctx.strokeStyle = kit.tokens.accent;
      ctx.lineWidth = 4;
      ctx.beginPath();
      rows.forEach((d, i) => {
        const px = x + (w * (i + 0.5)) / rows.length;
        const py = bottom - ((Number(d.value) || 0) / maxVal) * chartH * e;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      rows.forEach((d, i) => {
        const px = x + (w * (i + 0.5)) / rows.length;
        const py = bottom - ((Number(d.value) || 0) / maxVal) * chartH * e;
        ctx.fillStyle = d.highlight ? kit.tokens.accent : kit.tokens.blue;
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fill();
      });
    } else {
      const slot = w / rows.length;
      const bw = slot * 0.58;
      rows.forEach((d, i) => {
        const bh = ((Number(d.value) || 0) / maxVal) * chartH * e;
        const bx = x + i * slot + (slot - bw) / 2;
        ctx.fillStyle = d.highlight ? kit.tokens.accent : kit.tokens.blue;
        ctx.fillRect(bx, bottom - bh, bw, bh);
      });
    }
    ctx.restore();
  }, { z });
  const slot = w / rows.length;
  rows.forEach((d, i) => {
    const cx = x + i * slot + slot / 2;
    const bh = ((Number(d.value) || 0) / maxVal) * chartH * e;
    kit.text(`${key}:l${i}`, String(d.label), { x: cx, y: bottom + 28, size: Math.max(20, kit.size.h * 0.024), role: 'label', align: 'center', z, color: kit.tokens.ink, alpha: e });
    kit.text(`${key}:v${i}`, `${d.value}${unit}`, { x: cx, y: bottom - bh - 20, size: Math.max(20, kit.size.h * 0.024), role: 'label', align: 'center', z, weight: 700, color: kit.tokens.ink, alpha: e });
  });
}

function highlight(kit, o = {}) {
  const { key, text = '', x = kit.size.w / 2, y = kit.size.h * 0.5, align = 'center', p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.highlight needs a key');
  const e = easeOut(p);
  const sz = o.size ?? kit.size.h * 0.068;
  const hw = Math.min(kit.safe.w * 0.86, [...text].length * sz * 0.56 + 44);
  const hx = align === 'left' ? x - 12 : align === 'right' ? x - hw + 12 : x - hw / 2;
  kit.raw((ctx) => {
    ctx.fillStyle = kit.tokens.highlight;
    ctx.fillRect(hx, y - sz * 0.52, hw * e, sz * 1.06);
  }, { z });
  kit.text(`${key}:t`, text, { x, y, size: sz, role: 'title', align, z, weight: 700, color: kit.tokens.ink, maxWidth: kit.safe.w * 0.88, alpha: e });
}

function cutout(kit, o = {}) {
  const { key, x = kit.safe.x + kit.safe.w * 0.1, y = kit.safe.y + kit.safe.h * 0.16, w = kit.safe.w * 0.34, h = kit.safe.h * 0.58, asset, label = '', p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.cutout needs a key');
  const e = easeOut(p);
  const img = asset ? kit.image?.(asset) : null;
  kit.raw((ctx) => {
    if (e <= 0) return;
    ctx.save();
    ctx.globalAlpha = e;
    ctx.fillStyle = kit.tokens.white;
    ctx.fillRect(x - 10, y - 10, w + 20, h + 20);
    ctx.strokeStyle = kit.tokens.ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 10, y - 10, w + 20, h + 20);
    if (img) ctx.drawImage(img, x, y, w, h);
    else {
      ctx.fillStyle = kit.tokens.teal;
      ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
  }, { z });
  if (label) kit.text(`${key}:l`, label, { x: x + w / 2, y: y + h + 34, size: Math.max(22, kit.size.h * 0.026), role: 'label', align: 'center', z, weight: 600, color: kit.tokens.ink, alpha: e });
}

/** @param {{ palette?: object }} [options] */
export function voxCollage(options = {}) {
  return sheetStyle(
    {
      slug: 'vox-collage',
      name: 'Mixed-media collage & data',
      json: new URL('../style.json', import.meta.url),
      stroke: paintStroke,
      mark: paintMark,
      transition: { state: (tr, p) => ({ kind: tr.kind, p, e: easeInOut(p) }), compose: composeTransition },
      helpers(kit) {
        kit.clipping = (o) => clipping(kit, o);
        kit.chart = (o) => chart(kit, o);
        kit.highlight = (o) => highlight(kit, o);
        kit.cutout = (o) => cutout(kit, o);
      },
    },
    options,
  );
}

export default voxCollage;
