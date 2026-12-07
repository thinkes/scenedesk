// Documentary master style: bleach-bypass 35mm grade, full-bleed footage/archival plates, broadcast lower-thirds,
// source citations, chapter slates and primary-source excerpts.
import { applyGrade } from '../../../engine/runtime/grade.js';
import { partial, resample, ring, trace } from '../../../engine/runtime/lines.js';
import { composeShared, easeInOut, sheetStyle } from '../../../engine/runtime/sheet.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const easeOut = (t) => 1 - (1 - clamp01(t)) ** 3;
const tint = (tokens, c, fb) => (c === undefined ? fb : tokens[c] ?? c);

function drawGround(ctx, _paper, size, _cam, tokens) {
  const { w, h } = size;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, tokens.paper);
  g.addColorStop(1, tokens.slate);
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
  ctx.lineWidth = o.width ?? 2.2;
  trace(ctx, pts);
  ctx.stroke();
  ctx.restore();
}

function paintMark(ctx, kind, o, tokens, fontFamily) {
  const p = clamp01(o.p ?? 1);
  const { x = 0, y = 0 } = o;
  if (kind === 'circle') return paintStroke(ctx, ring(x, y, o.r ?? 44, o.ry ?? (o.r ?? 44), { turns: 1 }), { width: 2.2, color: tint(tokens, o.color, tokens.accent), progress: p }, tokens);
  if (kind === 'underline') return paintStroke(ctx, [[x, y], [o.x2 ?? x + 160, o.y2 ?? y]], { width: 2.5, color: tint(tokens, o.color, tokens.accent), progress: p }, tokens);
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
    const word = String(o.text ?? '').toUpperCase().slice(0, 14);
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.font = `600 ${sz * 0.46}px "${fontFamily}", monospace`;
    const tw = Math.max(sz * 2.2, ctx.measureText(word).width + sz * 0.8);
    const th = sz * 0.88;
    ctx.fillStyle = tokens.black;
    ctx.fillRect(x - tw / 2, y - th / 2, tw, th);
    ctx.strokeStyle = tokens.accent;
    ctx.lineWidth = 1.6;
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
  const { e } = tr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (tr.kind === 'film-dissolve') {
    ctx.drawImage(a, 0, 0);
    ctx.globalAlpha = e;
    ctx.drawImage(b, 0, 0);
    ctx.globalAlpha = 1;
    return;
  }
  if (tr.kind === 'fade-black') {
    ctx.fillStyle = tokens.black ?? '#090b0e';
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = e < 0.5 ? 1 - e * 2 : (e - 0.5) * 2;
    ctx.drawImage(e < 0.5 ? a : b, 0, 0);
    ctx.globalAlpha = 1;
    return;
  }
  composeShared(ctx, a, b, tr, size, tokens);
}

function footage(kit, o = {}) {
  const { clip, asset, t = 0, zoom = 0.05, pan = 0, p = 1, z = 1.5 } = o;
  const { w, h } = kit.size;
  if (clip) {
    kit.clip(clip, { t, loop: o.loop ?? false, fit: 'cover', x: 0, y: 0, w, h, z, p });
    return;
  }
  const img = asset ? kit.image?.(asset) : null;
  if (img) {
    kit.raw((ctx, haze) => {
      const sc = Math.max(w / img.width, h / img.height) * (1 + zoom * clamp01(t / 10));
      const dw = img.width * sc;
      const dh = img.height * sc;
      ctx.globalAlpha = (haze?.alpha ?? 1) * clamp01(p);
      ctx.drawImage(img, (w - dw) / 2 + pan * 36 * clamp01(t / 10), (h - dh) / 2, dw, dh);
    }, { z });
    return;
  }
  // Subtle documentary field-frame matte when no external footage is attached
  kit.raw((ctx) => {
    ctx.save();
    ctx.strokeStyle = kit.tokens.rule;
    ctx.globalAlpha = 0.35 * clamp01(p);
    ctx.lineWidth = 1.5;
    const m = Math.min(w, h) * 0.055;
    ctx.strokeRect(m, m, w - m * 2, h - m * 2);
    ctx.restore();
  }, { z });
}

/** Broadcast interviewee lower-third bar with amber vertical accent. */
function lowerThird(kit, o = {}) {
  const { key, name = '', role = '', org = '', x = kit.safe.x + kit.safe.w * 0.02, y = kit.safe.y + kit.safe.h * 0.74, p = 1, z = 0.5 } = o;
  if (!key) throw new Error('kit.lowerThird needs a key');
  if (o.p !== undefined) kit.cue('write', p, `${key}:lt`);
  const e = easeOut(p);
  const sz = o.size ?? Math.max(26, kit.size.h * 0.036);
  const sub = [role, org].filter(Boolean).join(' · ');
  const bw = Math.max(sz * 10, Math.max([...name].length, [...sub].length * 0.78) * sz * 0.62 + 56);
  const bh = sub ? sz * 2.8 : sz * 1.75;
  kit.raw((ctx) => {
    if (e <= 0) return;
    ctx.save();
    ctx.globalAlpha = 0.86 * e;
    ctx.fillStyle = kit.tokens.black;
    ctx.fillRect(x, y, bw * e, bh);
    ctx.fillStyle = kit.tokens.accent;
    ctx.fillRect(x, y, 5, bh * e);
    ctx.restore();
  }, { z });
  kit.text(`${key}:name`, name, { x: x + 22, y: y + sz * 0.88, size: sz, role: 'label', align: 'left', z, weight: 700, color: kit.tokens.white, alpha: e });
  if (sub) {
    kit.text(`${key}:role`, sub, { x: x + 22, y: y + sz * 1.92, size: sz * 0.72, role: 'label', align: 'left', z, color: kit.tokens.ink2, alpha: e });
  }
}

/** Archival source or location credit tag in the upper corner. */
function citation(kit, o = {}) {
  const { key, source = '', year = '', x = kit.safe.x + kit.safe.w * 0.98, y = kit.safe.y + kit.safe.h * 0.06, p = 1, z = 0.5 } = o;
  if (!key) throw new Error('kit.citation needs a key');
  const e = easeOut(p);
  const sz = Math.max(20, kit.size.h * 0.022);
  const text = [source, year].filter(Boolean).join(' · ');
  const tw = Math.max(sz * 5, [...text].length * sz * 0.58 + 28);
  kit.raw((ctx) => {
    if (e <= 0) return;
    ctx.fillStyle = 'rgba(9, 11, 14, 0.76)';
    ctx.globalAlpha = e;
    ctx.fillRect(x - tw, y - sz * 0.85, tw, sz * 1.7);
  }, { z });
  kit.text(`${key}:c`, text, { x: x - 14, y, size: sz, role: 'label', align: 'right', z, color: kit.tokens.ink2, alpha: e });
}

/** Full-frame solemn documentary chapter slate. */
function slate(kit, o = {}) {
  const { key, number = '', title = '', year = '', x = kit.size.w / 2, y = kit.size.h * 0.46, p = 1, z = 0.5 } = o;
  if (!key) throw new Error('kit.slate needs a key');
  const e = easeOut(p);
  if (number) kit.text(`${key}:n`, String(number).toUpperCase(), { x, y: y - kit.size.h * 0.1, size: Math.max(22, kit.size.h * 0.026), role: 'label', align: 'center', z, color: kit.tokens.accent, alpha: e });
  kit.text(`${key}:t`, title, { x, y, size: o.size ?? kit.size.h * 0.082, role: 'title', align: 'center', z, color: kit.tokens.ink, maxWidth: kit.safe.w * 0.86, alpha: e });
  if (year) kit.text(`${key}:y`, String(year), { x, y: y + kit.size.h * 0.1, size: Math.max(24, kit.size.h * 0.03), role: 'label', align: 'center', z, color: kit.tokens.ink2, alpha: e });
}

/** Cited primary-source excerpt card. */
function excerpt(kit, o = {}) {
  const { key, text = '', source = '', x = kit.size.w / 2, y = kit.size.h * 0.46, w = kit.safe.w * 0.72, p = 1, z = 0.5 } = o;
  if (!key) throw new Error('kit.excerpt needs a key');
  const e = easeOut(p);
  const sz = o.size ?? kit.size.h * 0.048;
  kit.raw((ctx) => {
    ctx.fillStyle = 'rgba(9, 11, 14, 0.78)';
    ctx.globalAlpha = e;
    ctx.fillRect(x - w / 2 - 28, y - sz * 1.6, w + 56, sz * 3.6);
    ctx.fillStyle = kit.tokens.accent;
    ctx.fillRect(x - w / 2 - 28, y - sz * 1.6, 5, sz * 3.6);
  }, { z });
  kit.text(`${key}:q`, `"${text}"`, { x, y: y - sz * 0.25, size: sz, role: 'title', align: 'center', z, color: kit.tokens.ink, maxWidth: w, alpha: e });
  if (source) kit.text(`${key}:s`, `— ${source}`, { x, y: y + sz * 1.25, size: Math.max(22, sz * 0.5), role: 'label', align: 'center', z, color: kit.tokens.ink2, alpha: e });
}

/** @param {{ palette?: object, grain?: number }} [options] */
export function documentary(options = {}) {
  const grain = options.grain ?? 0.045;
  return sheetStyle(
    {
      slug: 'documentary',
      name: 'Documentary',
      json: new URL('../style.json', import.meta.url),
      fixedPaper: true,
      paper: { make: () => ({}), draw: drawGround },
      stroke: paintStroke,
      mark: paintMark,
      subtitle: (tokens) => ({ color: tokens.ink, halo: tokens.black }),
      transition: { state: (tr, p) => ({ kind: tr.kind, p, e: easeInOut(p) }), compose: composeTransition },
      grade: (ctx, { t, size, seed }) => applyGrade(ctx, size, { preset: 'bleach-bypass', grain, t, seed }),
      helpers(kit) {
        kit.footage = (o) => footage(kit, o);
        kit.lowerThird = (o) => lowerThird(kit, o);
        kit.citation = (o) => citation(kit, o);
        kit.slate = (o) => slate(kit, o);
        kit.excerpt = (o) => excerpt(kit, o);
      },
    },
    options,
  );
}

export default documentary;
