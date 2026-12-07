// Cinematic postcard style: widescreen golden-hour / blue-hour travel & landscape promo with full-bleed
// video clips (`kit.clip`), photographs, or layered twilight mountain horizons.
import { applyGrade } from '../../../engine/runtime/grade.js';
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
  ctx.lineWidth = o.width ?? 2;
  ctx.lineCap = 'round';
  trace(ctx, pts);
  ctx.stroke();
  ctx.restore();
}

function paintMark(ctx, kind, o, tokens, fontFamily) {
  const p = clamp01(o.p ?? 1);
  const { x = 0, y = 0 } = o;
  if (kind === 'circle') return paintStroke(ctx, ring(x, y, o.r ?? 44, o.ry ?? (o.r ?? 44), { turns: 1 }), { width: o.width ?? 2, color: tint(tokens, o.color, tokens.accent), progress: p }, tokens);
  if (kind === 'underline') return paintStroke(ctx, [[x, y], [o.x2 ?? x + 160, o.y2 ?? y]], { width: o.width ?? 2, color: tint(tokens, o.color, tokens.accent), progress: p }, tokens);
  if (kind === 'dot' && p > 0) {
    ctx.save();
    ctx.globalAlpha *= p;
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
    ctx.font = `600 ${sz * 0.48}px "${fontFamily}", serif`;
    const tw = Math.max(sz * 2, ctx.measureText(word).width + sz * 0.8);
    const th = sz * 0.88;
    ctx.strokeStyle = tokens.ink2;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x - tw / 2, y - th / 2, tw, th);
    ctx.fillStyle = tokens.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(word, x, y + 1);
    ctx.restore();
  }
}

function drawSky(ctx, _paper, size, _cam, tokens) {
  const { w, h } = size;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, tokens.skyTop);
  g.addColorStop(0.58, tokens.skyBot);
  g.addColorStop(1, tokens.earth);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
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
    ctx.fillStyle = tokens.black ?? '#07090b';
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = e < 0.5 ? 1 - e * 2 : (e - 0.5) * 2;
    ctx.drawImage(e < 0.5 ? a : b, 0, 0);
    ctx.globalAlpha = 1;
    return;
  }
  composeShared(ctx, a, b, tr, size, tokens);
}

function backdrop(kit, o = {}) {
  const { key = 'bg', clip, asset, t = 0, zoom = 0.05, pan = 0, p = 1, z = 1.8 } = o;
  const { w, h } = kit.size;
  if (clip) {
    kit.clip(clip, { t, loop: o.loop ?? true, fit: 'cover', x: 0, y: 0, w, h, z, p });
    return;
  }
  const img = asset ? kit.image?.(asset) : null;
  if (img) {
    kit.raw((ctx, haze) => {
      const sc = Math.max(w / img.width, h / img.height) * (1 + zoom * clamp01(t / 8));
      const dw = img.width * sc;
      const dh = img.height * sc;
      ctx.globalAlpha = (haze?.alpha ?? 1) * clamp01(p);
      ctx.drawImage(img, (w - dw) / 2 + pan * 40 * clamp01(t / 8), (h - dh) / 2, dw, dh);
    }, { z });
    return;
  }
  // Layered parallax mountain silhouettes & shimmering lake reflection when no photo/clip is supplied
  const ridge = (yBase, amp, freq, phase, fill, rz) => {
    kit.raw((ctx, haze) => {
      ctx.globalAlpha = (haze?.alpha ?? 1) * clamp01(p);
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(-w * 0.2, h);
      for (let x = -w * 0.2; x <= w * 1.2; x += 24) {
        const y = yBase - Math.sin(x * freq + phase) * amp - Math.cos(x * freq * 2.1 + phase * 1.7) * (amp * 0.4);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w * 1.2, h);
      ctx.closePath();
      ctx.fill();
    }, { z: rz });
  };
  ridge(h * 0.62, h * 0.11, 0.0024, 0.8, '#293f4c', 2.4);
  ridge(h * 0.72, h * 0.09, 0.0032, 2.2, '#1c2b33', 1.7);
  ridge(h * 0.82, h * 0.06, 0.0045, 4.1, '#11191d', 1.2);
}

function location(kit, o = {}) {
  const { key, place = '', coords = '', elevation = '', x = kit.safe.x + kit.safe.w * 0.02, y = kit.safe.y + kit.safe.h * 0.18, align = 'left', p = 1, z = 0.6 } = o;
  if (!key) throw new Error('kit.location needs a key');
  const e = easeOut(p);
  const sz = o.size ?? Math.max(22, kit.size.h * 0.025);
  const meta = [coords, elevation].filter(Boolean).join('  ·  ');
  kit.text(`${key}:p`, place.toUpperCase(), { x, y, size: sz * 1.1, role: 'label', align, z, weight: 600, color: kit.tokens.ink, alpha: e });
  if (meta) kit.text(`${key}:c`, meta, { x, y: y + sz * 1.45, size: sz * 0.9, role: 'label', align, z, color: kit.tokens.accent, alpha: e });
}

function chapterTitle(kit, o = {}) {
  const { key, title = '', sub = '', x = kit.size.w / 2, y = kit.size.h * 0.47, p = 1, z = 0.6 } = o;
  if (!key) throw new Error('kit.chapterTitle needs a key');
  const e = easeOut(p);
  const sz = o.size ?? kit.size.h * 0.088;
  // subtle dark scrim behind widescreen titles so daylight skies still pass WCAG contrast
  kit.raw((ctx) => {
    const r = Math.min(kit.size.w * 0.36, kit.size.h * 0.34);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(7, 9, 11, 0.52)');
    g.addColorStop(0.65, 'rgba(7, 9, 11, 0.22)');
    g.addColorStop(1, 'rgba(7, 9, 11, 0)');
    ctx.globalAlpha = e;
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }, { z: z + 0.05 });
  kit.text(`${key}:t`, title, { x, y, size: sz, role: 'title', align: 'center', z, color: kit.tokens.ink, maxWidth: kit.safe.w * 0.88, alpha: e });
  if (sub) kit.text(`${key}:s`, sub.toUpperCase(), { x, y: y + sz * 0.9, size: Math.max(22, sz * 0.28), role: 'label', align: 'center', z, color: kit.tokens.ink2, alpha: clamp01((p - 0.3) / 0.7) });
}

function stamp(kit, o = {}) {
  const { key, label = '', value = '', x = kit.safe.x + kit.safe.w * 0.96, y = kit.safe.y + kit.safe.h * 0.18, p = 1, z = 0.6 } = o;
  if (!key) throw new Error('kit.stamp needs a key');
  const e = easeOut(p);
  const sz = Math.max(22, kit.size.h * 0.024);
  kit.text(`${key}:l`, label.toUpperCase(), { x, y, size: sz * 0.88, role: 'label', align: 'right', z, color: kit.tokens.ink2, alpha: e });
  kit.text(`${key}:v`, value, { x, y: y + sz * 1.35, size: sz * 1.1, role: 'label', align: 'right', z, weight: 600, color: kit.tokens.ink, alpha: e });
}

/** @param {{ palette?: object, grade?: 'golden-hour'|'blue-hour', letterbox?: boolean|number, grain?: number }} [options] */
export function cinematicPostcard(options = {}) {
  const gradePreset = options.grade ?? 'golden-hour';
  const letterbox = options.letterbox ?? 2.39;
  const grain = options.grain ?? 0.035;
  return sheetStyle(
    {
      slug: 'cinematic-postcard',
      name: 'Cinematic postcard',
      json: new URL('../style.json', import.meta.url),
      fixedPaper: true,
      paper: { make: () => ({}), draw: drawSky },
      stroke: paintStroke,
      mark: paintMark,
      subtitle: (tokens) => ({ color: tokens.ink, halo: tokens.black }),
      transition: { state: (tr, p) => ({ kind: tr.kind, p, e: easeInOut(p) }), compose: composeTransition },
      grade: (ctx, { t, size, seed }) => applyGrade(ctx, size, { preset: gradePreset, grain, letterbox: size.w > size.h ? letterbox : false, t, seed }),
      helpers(kit) {
        kit.backdrop = (o) => backdrop(kit, o);
        kit.location = (o) => location(kit, o);
        kit.chapterTitle = (o) => chapterTitle(kit, o);
        kit.stamp = (o) => stamp(kit, o);
      },
    },
    options,
  );
}

export default cinematicPostcard;
