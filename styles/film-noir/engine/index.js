// Film noir chiaroscuro cinema style: 1940s high-contrast silver-gelatin monochrome, venetian-blind
// light shafts, rain glass, fedora & desk-lamp silhouettes, typed detective dossiers and voiceover captions.
import { applyGrade, applyOcclusion } from '../../../engine/runtime/grade.js';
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
  ctx.lineWidth = o.width ?? 2.2;
  ctx.lineCap = 'round';
  trace(ctx, pts);
  ctx.stroke();
  ctx.restore();
}

function paintMark(ctx, kind, o, tokens, fontFamily) {
  const p = clamp01(o.p ?? 1);
  const { x = 0, y = 0 } = o;
  if (kind === 'circle') return paintStroke(ctx, ring(x, y, o.r ?? 44, o.ry ?? (o.r ?? 44), { turns: 1 }), { width: o.width ?? 2.2, color: tint(tokens, o.color, tokens.ink), progress: p }, tokens);
  if (kind === 'underline') return paintStroke(ctx, [[x, y], [o.x2 ?? x + 160, o.y2 ?? y]], { width: o.width ?? 2.2, color: tint(tokens, o.color, tokens.ink), progress: p }, tokens);
  if (kind === 'dot' && p > 0) {
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.fillStyle = tint(tokens, o.color, tokens.ink);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1, (o.r ?? 7) * p), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (kind === 'seal' && p > 0) {
    const sz = o.size ?? 44;
    const word = String(o.text ?? '').toUpperCase().slice(0, 12);
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.font = `700 ${sz * 0.44}px "${fontFamily}", monospace`;
    const tw = Math.max(sz * 2, ctx.measureText(word).width + sz * 0.7);
    const th = sz * 0.85;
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

function drawNoir(ctx, _paper, size, _cam, tokens) {
  const { w, h } = size;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = tokens.paper;
  ctx.fillRect(0, 0, w, h);
  // Subtle diagonal silver moonlight wash so even frame 0 has dramatic chiaroscuro luma spread
  const g = ctx.createLinearGradient(0, 0, w * 0.85, h);
  g.addColorStop(0, 'rgba(215, 224, 238, 0.22)');
  g.addColorStop(0.42, 'rgba(65, 72, 84, 0.08)');
  g.addColorStop(1, 'rgba(4, 5, 7, 0.45)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function composeTransition(ctx, a, b, tr, size, tokens) {
  const { w, h } = size;
  const { e } = tr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (tr.kind === 'fade-black') {
    ctx.fillStyle = tokens.shadow ?? '#040507';
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = e < 0.5 ? 1 - e * 2 : (e - 0.5) * 2;
    ctx.drawImage(e < 0.5 ? a : b, 0, 0);
    ctx.globalAlpha = 1;
    return;
  }
  if (tr.kind === 'film-dissolve') {
    ctx.drawImage(a, 0, 0);
    ctx.globalAlpha = e;
    ctx.drawImage(b, 0, 0);
    ctx.globalAlpha = 1;
    return;
  }
  composeShared(ctx, a, b, tr, size, tokens);
}

function shadowRoom(kit, o = {}) {
  const { windowSide = 'left', p = 1, z = 1.7 } = o;
  const { w, h } = kit.size;
  const left = windowSide !== 'right';
  kit.raw((ctx, haze) => {
    ctx.globalAlpha = (haze?.alpha ?? 1) * clamp01(p);
    // Bright backlit window rectangle on one side
    const wx = left ? w * 0.06 : w * 0.72;
    const wy = h * 0.14;
    const ww = w * 0.22;
    const wh = h * 0.56;
    const wg = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
    wg.addColorStop(0, 'rgba(238, 242, 248, 0.82)');
    wg.addColorStop(1, 'rgba(148, 158, 172, 0.34)');
    ctx.fillStyle = wg;
    ctx.fillRect(wx, wy, ww, wh);
    // Window venetian slats inside the frame
    ctx.fillStyle = '#090a0d';
    const slats = 11;
    for (let i = 0; i < slats; i++) {
      ctx.fillRect(wx, wy + (wh / slats) * i, ww, (wh / slats) * 0.42);
    }
    ctx.strokeStyle = '#050608';
    ctx.lineWidth = 6;
    ctx.strokeRect(wx, wy, ww, wh);
    // Volumetric diagonal light shaft cast across the room
    const bx0 = left ? wx + ww : wx;
    const bx1 = left ? w * 0.88 : w * 0.12;
    const bg = ctx.createLinearGradient(bx0, wy, bx1, h);
    bg.addColorStop(0, 'rgba(225, 232, 242, 0.28)');
    bg.addColorStop(0.55, 'rgba(160, 170, 185, 0.1)');
    bg.addColorStop(1, 'rgba(10, 12, 16, 0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(bx0, wy);
    ctx.lineTo(bx1, h * 0.34);
    ctx.lineTo(bx1, h);
    ctx.lineTo(bx0, wy + wh);
    ctx.closePath();
    ctx.fill();
    // Slashed dark shadow stripes inside the shaft
    ctx.fillStyle = 'rgba(4, 5, 7, 0.5)';
    for (let i = 0; i < 6; i++) {
      const y0 = wy + (wh / 6) * i;
      const y1 = h * 0.36 + ((h * 0.64) / 6) * i;
      ctx.beginPath();
      ctx.moveTo(bx0, y0);
      ctx.lineTo(bx1, y1);
      ctx.lineTo(bx1, y1 + 26);
      ctx.lineTo(bx0, y0 + 18);
      ctx.closePath();
      ctx.fill();
    }
  }, { z });
}

function blinds(kit, o = {}) {
  const { alpha = 0.55, count = 10, z = 1.25 } = o;
  kit.raw((ctx) => {
    applyOcclusion(ctx, kit.size, { kind: 'blinds', alpha, count, color: '#040507' });
  }, { z });
}

function rainWindow(kit, o = {}) {
  const { alpha = 0.65, t = 0, z = 1.15 } = o;
  kit.raw((ctx) => {
    applyOcclusion(ctx, kit.size, { kind: 'rain-glass', alpha, t, seed: kit.seed ?? 0 });
  }, { z });
}

function silhouette(kit, o = {}) {
  const { kind = 'detective', x = kit.size.w * 0.42, y = kit.size.h * 0.84, h = kit.size.h * 0.46, p = 1, z = 1.0 } = o;
  const e = easeOut(p);
  kit.raw((ctx, haze) => {
    ctx.globalAlpha = (haze?.alpha ?? 1) * e;
    if (kind === 'lamp') {
      // Hanging noir interrogation lamp casting a stark white light cone
      const ly = y - h;
      ctx.strokeStyle = '#9aa2ae';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, ly);
      ctx.stroke();
      const cone = ctx.createLinearGradient(x, ly + 22, x, y);
      cone.addColorStop(0, 'rgba(242, 245, 250, 0.48)');
      cone.addColorStop(0.7, 'rgba(180, 188, 200, 0.14)');
      cone.addColorStop(1, 'rgba(10, 12, 16, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(x - 38, ly + 24);
      ctx.lineTo(x + 38, ly + 24);
      ctx.lineTo(x + h * 0.55, y);
      ctx.lineTo(x - h * 0.55, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0a0c10';
      ctx.beginPath();
      ctx.moveTo(x - 46, ly + 26);
      ctx.quadraticCurveTo(x, ly - 14, x + 46, ly + 26);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(235, 240, 248, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      return;
    }
    if (kind === 'streetlamp') {
      const topY = y - h;
      const halo = ctx.createRadialGradient(x, topY + 18, 6, x, topY + 18, h * 0.42);
      halo.addColorStop(0, 'rgba(244, 246, 250, 0.72)');
      halo.addColorStop(0.35, 'rgba(190, 198, 210, 0.22)');
      halo.addColorStop(1, 'rgba(8, 10, 14, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(x - h * 0.45, topY - h * 0.25, h * 0.9, h * 0.9);
      ctx.fillStyle = '#07090c';
      ctx.fillRect(x - 5, topY + 24, 10, h - 24);
      ctx.fillRect(x - 18, topY + 4, 36, 12);
      return;
    }
    // Classic fedora + trenchcoat detective silhouette with silver rim light
    const headY = y - h * 0.82;
    const headR = h * 0.095;
    // Rim highlight behind shoulder & fedora brim
    ctx.strokeStyle = 'rgba(236, 240, 248, 0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - h * 0.22, y - h * 0.6);
    ctx.quadraticCurveTo(x - h * 0.08, y - h * 0.72, x, y - h * 0.72);
    ctx.stroke();
    // Dark trenchcoat body
    ctx.fillStyle = '#06070a';
    ctx.beginPath();
    ctx.moveTo(x - h * 0.24, y);
    ctx.lineTo(x - h * 0.19, y - h * 0.64);
    ctx.lineTo(x - h * 0.09, y - h * 0.72);
    ctx.lineTo(x + h * 0.09, y - h * 0.72);
    ctx.lineTo(x + h * 0.19, y - h * 0.64);
    ctx.lineTo(x + h * 0.24, y);
    ctx.closePath();
    ctx.fill();
    // Head
    ctx.beginPath();
    ctx.arc(x, headY, headR, 0, Math.PI * 2);
    ctx.fill();
    // Fedora crown & tilted brim
    ctx.save();
    ctx.translate(x, headY - headR * 0.55);
    ctx.rotate(-0.08);
    ctx.fillStyle = '#06070a';
    ctx.fillRect(-headR * 0.95, -headR * 0.9, headR * 1.9, headR * 0.92);
    ctx.beginPath();
    ctx.ellipse(0, 0, headR * 1.85, headR * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(232, 238, 246, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-headR * 1.8, -1);
    ctx.lineTo(headR * 0.4, -headR * 0.25);
    ctx.stroke();
    ctx.restore();
  }, { z });
}

function dossier(kit, o = {}) {
  const { key, header = 'CASE FILE', lines = [], stamp = '', x = kit.safe.x + kit.safe.w * 0.68, y = kit.size.h * 0.48, w = Math.min(kit.safe.w * 0.46, 540), h = Math.min(kit.safe.h * 0.56, 400), p = 1, z = 0.65 } = o;
  if (!key) throw new Error('kit.dossier needs a key');
  const e = easeOut(p);
  kit.raw((ctx, haze) => {
    ctx.globalAlpha = (haze?.alpha ?? 1) * e;
    // Hard chiaroscuro drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
    ctx.fillRect(x - w / 2 + 12, y - h / 2 + 14, w, h);
    // Silver-white illuminated paper card
    ctx.fillStyle = '#ebedf0';
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.strokeStyle = '#181b20';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - w / 2 + 10, y - h / 2 + 10, w - 20, h - 20);
    // Header divider line
    ctx.beginPath();
    ctx.moveTo(x - w / 2 + 26, y - h / 2 + 74);
    ctx.lineTo(x + w / 2 - 26, y - h / 2 + 74);
    ctx.stroke();
  }, { z: z + 0.04 });
  const pad = 30;
  const lx = x - w / 2 + pad;
  const hSz = Math.max(24, h * 0.072);
  const bSz = Math.max(22, h * 0.06);
  kit.text(`${key}:h`, header.toUpperCase(), { x: lx, y: y - h / 2 + 48, size: hSz, role: 'label', align: 'left', z, weight: 700, color: '#0d0f12', maxWidth: w - pad * 2, alpha: e });
  lines.slice(0, 5).forEach((line, i) => {
    kit.text(`${key}:l${i}`, line, { x: lx, y: y - h / 2 + 114 + i * (bSz * 1.55), size: bSz, role: 'label', align: 'left', z, color: '#1a1e24', maxWidth: w - pad * 2, alpha: clamp01((p - i * 0.1) / 0.6) });
  });
  if (stamp) {
    const sx = x + w / 2 - pad - 12;
    const sy = y + h / 2 - 44;
    kit.text(`${key}:st`, `[ ${stamp.toUpperCase()} ]`, { x: sx, y: sy, size: Math.max(22, h * 0.062), role: 'label', align: 'right', z, weight: 700, color: '#111418', alpha: clamp01((p - 0.35) / 0.65) });
  }
}

function monologue(kit, o = {}) {
  const { key, text = '', attribution = '', x = kit.size.w / 2, y = kit.safe.y + kit.safe.h * 0.8, p = 1, z = 0.6 } = o;
  if (!key) throw new Error('kit.monologue needs a key');
  const e = easeOut(p);
  const sz = o.size ?? Math.max(28, kit.size.h * 0.04);
  const boxW = Math.min(kit.safe.w * 0.84, 1120);
  const boxH = attribution ? sz * 3.1 : sz * 2.1;
  kit.raw((ctx) => {
    ctx.globalAlpha = e * 0.78;
    ctx.fillStyle = '#050608';
    ctx.fillRect(x - boxW / 2, y - sz * 0.95, boxW, boxH);
  }, { z: z + 0.04 });
  kit.text(`${key}:t`, text, { x, y, size: sz, role: 'title', align: 'center', z, color: kit.tokens.ink, maxWidth: boxW - 48, alpha: e });
  if (attribution) {
    kit.text(`${key}:a`, attribution.toUpperCase(), { x, y: y + sz * 1.35, size: Math.max(22, sz * 0.56), role: 'label', align: 'center', z, color: kit.tokens.ink2, alpha: clamp01((p - 0.3) / 0.7) });
  }
}

/** @param {{ palette?: object, letterbox?: boolean | number, grain?: number }} [options] */
export function filmNoir(options = {}) {
  const letterbox = options.letterbox ?? 1.85;
  const grain = options.grain ?? 0.065;
  return sheetStyle(
    {
      slug: 'film-noir',
      name: 'Film noir chiaroscuro',
      json: new URL('../style.json', import.meta.url),
      fixedPaper: true,
      paper: { make: () => ({}), draw: drawNoir },
      stroke: paintStroke,
      mark: paintMark,
      subtitle: (tokens) => ({ color: tokens.ink, halo: tokens.shadow }),
      transition: { state: (tr, p) => ({ kind: tr.kind, p, e: easeInOut(p) }), compose: composeTransition },
      grade: (ctx, { t, size, seed }) => applyGrade(ctx, size, { preset: 'noir', grain, vignette: 0.42, letterbox: size.w > size.h ? letterbox : false, t, seed }),
      helpers(kit) {
        kit.shadowRoom = (o) => shadowRoom(kit, o);
        kit.blinds = (o) => blinds(kit, o);
        kit.rainWindow = (o) => rainWindow(kit, o);
        kit.silhouette = (o) => silhouette(kit, o);
        kit.dossier = (o) => dossier(kit, o);
        kit.monologue = (o) => monologue(kit, o);
      },
    },
    options,
  );
}

export default filmNoir;
