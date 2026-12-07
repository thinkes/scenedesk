// Symmetry diorama cinema style (Wes Anderson aesthetic): dead-center pastel dollhouse rooms,
// brass-ruled chapter cards, overhead flat-lay inventories, whip-pan room transitions and 35mm warmth.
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
  ctx.strokeStyle = tint(tokens, o.color, tokens.frame);
  ctx.lineWidth = o.width ?? 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  trace(ctx, pts);
  ctx.stroke();
  ctx.restore();
}

function paintMark(ctx, kind, o, tokens, fontFamily) {
  const p = clamp01(o.p ?? 1);
  const { x = 0, y = 0 } = o;
  if (kind === 'circle') return paintStroke(ctx, ring(x, y, o.r ?? 44, o.ry ?? (o.r ?? 44), { turns: 1 }), { width: o.width ?? 2.4, color: tint(tokens, o.color, tokens.crimson), progress: p }, tokens);
  if (kind === 'underline') return paintStroke(ctx, [[x, y], [o.x2 ?? x + 160, o.y2 ?? y]], { width: o.width ?? 2.2, color: tint(tokens, o.color, tokens.frame), progress: p }, tokens);
  if (kind === 'dot' && p > 0) {
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.fillStyle = tint(tokens, o.color, tokens.crimson);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(1, (o.r ?? 7) * p), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (kind === 'seal' && p > 0) {
    const sz = o.size ?? 44;
    const word = String(o.text ?? '').toUpperCase().slice(0, 8);
    ctx.save();
    ctx.globalAlpha *= p;
    ctx.fillStyle = tokens.white;
    ctx.strokeStyle = tokens.crimson;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, sz * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = tokens.crimson;
    ctx.font = `700 ${sz * 0.42}px "${fontFamily}", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(word, x, y + 1);
    ctx.restore();
  }
}

function drawBackdrop(ctx, _paper, size, _cam, tokens) {
  const { w, h } = size;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = tokens.paper;
  ctx.fillRect(0, 0, w, h);
  // subtle centered theatrical vignette wash so even frame 0 has depth
  const g = ctx.createRadialGradient(w / 2, h * 0.48, Math.min(w, h) * 0.14, w / 2, h * 0.5, Math.hypot(w, h) * 0.58);
  g.addColorStop(0, 'rgba(255, 250, 240, 0.28)');
  g.addColorStop(1, 'rgba(138, 100, 67, 0.14)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function composeTransition(ctx, a, b, tr, size, tokens) {
  const { w, h } = size;
  const { e } = tr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (tr.kind === 'whip-slide') {
    const shift = Math.round(e * w);
    ctx.drawImage(a, -shift, 0);
    ctx.drawImage(b, w - shift, 0);
    // subtle horizontal whip-pan motion smear at mid-swing
    const smear = Math.sin(e * Math.PI);
    if (smear > 0.05) {
      ctx.globalAlpha = smear * 0.22;
      ctx.drawImage(a, -shift - 26, 0);
      ctx.drawImage(b, w - shift + 26, 0);
      ctx.globalAlpha = 1;
    }
    return;
  }
  if (tr.kind === 'film-dissolve') {
    ctx.drawImage(a, 0, 0);
    ctx.globalAlpha = e;
    ctx.drawImage(b, 0, 0);
    ctx.globalAlpha = 1;
    return;
  }
  if (tr.kind === 'fade-black') {
    ctx.fillStyle = '#141210';
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = e < 0.5 ? 1 - e * 2 : (e - 0.5) * 2;
    ctx.drawImage(e < 0.5 ? a : b, 0, 0);
    ctx.globalAlpha = 1;
    return;
  }
  composeShared(ctx, a, b, tr, size, tokens);
}

function stage(kit, o = {}) {
  const { wall = 'blush', floor = '#e3d0b8', arch = true, lamp = true, p = 1, z = 1.6 } = o;
  const { w, h } = kit.size;
  const wallColor = tint(kit.tokens, wall, kit.tokens.blush);
  const floorY = h * 0.78;
  const dadoY = h * 0.58;
  kit.raw((ctx, haze) => {
    ctx.globalAlpha = (haze?.alpha ?? 1) * clamp01(p);
    // Upper pastel wall + vertical wallpaper stripes
    ctx.fillStyle = wallColor;
    ctx.fillRect(0, 0, w, floorY);
    ctx.fillStyle = 'rgba(255, 252, 245, 0.22)';
    const stripeW = Math.max(28, Math.round(w / 24));
    for (let x = 0; x < w; x += stripeW * 2) ctx.fillRect(x, 0, stripeW, dadoY);
    // Lower wainscotting
    ctx.fillStyle = 'rgba(138, 100, 67, 0.14)';
    ctx.fillRect(0, dadoY, w, floorY - dadoY);
    ctx.fillStyle = kit.tokens.frame;
    ctx.fillRect(0, dadoY - 4, w, 6);
    ctx.fillRect(0, floorY - 5, w, 7);
    // Floor tiles
    ctx.fillStyle = floor;
    ctx.fillRect(0, floorY, w, h - floorY);
    ctx.strokeStyle = 'rgba(138, 100, 67, 0.28)';
    ctx.lineWidth = 1.5;
    for (let i = -5; i <= 5; i++) {
      ctx.beginPath();
      ctx.moveTo(w / 2 + i * (w * 0.085), floorY);
      ctx.lineTo(w / 2 + i * (w * 0.14), h);
      ctx.stroke();
    }
    // Dead-center architectural arch / window
    if (arch) {
      const aw = Math.min(w * 0.34, h * 0.46);
      const ah = h * 0.52;
      const ax = w / 2 - aw / 2;
      const ay = floorY - ah;
      const r = aw / 2;
      ctx.fillStyle = kit.tokens.slate;
      ctx.beginPath();
      ctx.moveTo(ax, floorY);
      ctx.lineTo(ax, ay + r);
      ctx.arc(w / 2, ay + r, r, Math.PI, 0);
      ctx.lineTo(ax + aw, floorY);
      ctx.closePath();
      ctx.fill();
      // Symmetrical leaded mullions
      ctx.strokeStyle = 'rgba(251, 247, 240, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w / 2, ay);
      ctx.lineTo(w / 2, floorY);
      ctx.moveTo(ax, ay + r);
      ctx.lineTo(ax + aw, ay + r);
      ctx.moveTo(ax, ay + r + (floorY - ay - r) * 0.5);
      ctx.lineTo(ax + aw, ay + r + (floorY - ay - r) * 0.5);
      ctx.stroke();
      // Outer arch molding
      ctx.strokeStyle = kit.tokens.frame;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(ax, floorY);
      ctx.lineTo(ax, ay + r);
      ctx.arc(w / 2, ay + r, r, Math.PI, 0);
      ctx.lineTo(ax + aw, floorY);
      ctx.stroke();
    }
    // Symmetrical brass pendant lamp at center top
    if (lamp) {
      const ly = h * 0.14;
      ctx.strokeStyle = kit.tokens.frame;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, ly);
      ctx.stroke();
      ctx.fillStyle = kit.tokens.mustard;
      ctx.beginPath();
      ctx.moveTo(w / 2 - 42, ly + 26);
      ctx.quadraticCurveTo(w / 2, ly - 10, w / 2 + 42, ly + 26);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = kit.tokens.frame;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // Proscenium thin frame border
    ctx.strokeStyle = kit.tokens.frame;
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, w - 36, h - 36);
  }, { z });
}

function chapterCard(kit, o = {}) {
  const { key, number = 'CHAPTER I', title = '', subtitle = '', x = kit.size.w / 2, y = kit.size.h * 0.48, w = Math.min(kit.safe.w * 0.68, 860), h = Math.min(kit.safe.h * 0.42, 310), p = 1, z = 0.65 } = o;
  if (!key) throw new Error('kit.chapterCard needs a key');
  const e = easeOut(p);
  const scale = 0.94 + 0.06 * e;
  const cw = w * scale;
  const ch = h * scale;
  kit.raw((ctx, haze) => {
    ctx.globalAlpha = (haze?.alpha ?? 1) * e;
    ctx.fillStyle = 'rgba(27, 31, 35, 0.12)';
    ctx.fillRect(x - cw / 2 + 8, y - ch / 2 + 10, cw, ch);
    ctx.fillStyle = kit.tokens.white;
    ctx.fillRect(x - cw / 2, y - ch / 2, cw, ch);
    ctx.strokeStyle = kit.tokens.crimson;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x - cw / 2 + 8, y - ch / 2 + 8, cw - 16, ch - 16);
    ctx.strokeStyle = kit.tokens.frame;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x - cw / 2 + 16, y - ch / 2 + 16, cw - 32, ch - 32);
    // Symmetrical center diamond divider
    const ry = y + ch * 0.14;
    ctx.strokeStyle = kit.tokens.frame;
    ctx.beginPath();
    ctx.moveTo(x - cw * 0.28, ry);
    ctx.lineTo(x - 10, ry);
    ctx.moveTo(x + 10, ry);
    ctx.lineTo(x + cw * 0.28, ry);
    ctx.stroke();
    ctx.fillStyle = kit.tokens.crimson;
    ctx.beginPath();
    ctx.moveTo(x, ry - 5);
    ctx.lineTo(x + 6, ry);
    ctx.lineTo(x, ry + 5);
    ctx.lineTo(x - 6, ry);
    ctx.closePath();
    ctx.fill();
  }, { z: z + 0.05 });
  const numSz = Math.max(22, ch * 0.1);
  const titSz = Math.max(36, ch * 0.21);
  const subSz = Math.max(22, ch * 0.095);
  kit.text(`${key}:n`, String(number).toUpperCase(), { x, y: y - ch * 0.26, size: numSz, role: 'label', align: 'center', z, weight: 700, color: kit.tokens.crimson, alpha: e });
  kit.text(`${key}:t`, title, { x, y: y - ch * 0.04, size: titSz, role: 'title', align: 'center', z, weight: 700, color: kit.tokens.ink, maxWidth: cw * 0.84, alpha: e });
  if (subtitle) kit.text(`${key}:s`, subtitle, { x, y: y + ch * 0.28, size: subSz, role: 'label', align: 'center', z, color: kit.tokens.ink2, maxWidth: cw * 0.82, alpha: clamp01((p - 0.25) / 0.75) });
}

function placard(kit, o = {}) {
  const { key, label = '', value = '', x = kit.size.w / 2, y = kit.safe.y + kit.safe.h * 0.16, w = Math.min(kit.safe.w * 0.42, 480), h = 92, accent = 'crimson', p = 1, z = 0.7 } = o;
  if (!key) throw new Error('kit.placard needs a key');
  const e = easeOut(p);
  const col = tint(kit.tokens, accent, kit.tokens.crimson);
  kit.raw((ctx, haze) => {
    ctx.globalAlpha = (haze?.alpha ?? 1) * e;
    ctx.fillStyle = kit.tokens.white;
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - w / 2 + 5, y - h / 2 + 5, w - 10, h - 10);
    // Brass corner rivets
    ctx.fillStyle = kit.tokens.mustard;
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.beginPath();
      ctx.arc(x + dx * (w / 2 - 14), y + dy * (h / 2 - 14), 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }, { z: z + 0.04 });
  const sz = Math.max(22, h * 0.24);
  if (label) kit.text(`${key}:l`, label.toUpperCase(), { x, y: y - h * 0.18, size: sz * 0.9, role: 'label', align: 'center', z, weight: 700, color: col, alpha: e });
  if (value) kit.text(`${key}:v`, value, { x, y: y + h * 0.16, size: sz * 1.15, role: 'title', align: 'center', z, weight: 700, color: kit.tokens.ink, maxWidth: w - 44, alpha: e });
}

function flatlay(kit, o = {}) {
  const { key, items = [], y = kit.size.h * 0.54, p = 1, z = 0.75 } = o;
  if (!key) throw new Error('kit.flatlay needs a key');
  if (!items.length) return;
  const e = easeOut(p);
  const n = items.length;
  const span = Math.min(kit.safe.w * 0.88, n * 290);
  const cellW = span / n;
  const startX = kit.size.w / 2 - span / 2;
  const boxH = Math.min(kit.safe.h * 0.34, 240);
  kit.raw((ctx, haze) => {
    ctx.globalAlpha = (haze?.alpha ?? 1) * e;
    items.forEach((item, i) => {
      const cx = startX + cellW * (i + 0.5);
      const bw = Math.min(cellW * 0.74, 180);
      const bh = boxH * 0.76;
      const by = y - bh / 2;
      // Tidy recessed cream tray
      ctx.fillStyle = kit.tokens.white;
      ctx.fillRect(cx - bw / 2, by, bw, bh);
      ctx.strokeStyle = kit.tokens.frame;
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - bw / 2, by, bw, bh);
      // Flat minimalist diorama icon inside tray
      const fill = tint(kit.tokens, item.color, [kit.tokens.crimson, kit.tokens.mustard, kit.tokens.slate, kit.tokens.mint][i % 4]);
      const kind = item.kind ?? 'parcel';
      ctx.fillStyle = fill;
      if (kind === 'key') {
        ctx.strokeStyle = fill;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(cx, y - bh * 0.16, 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx, y - bh * 0.16 + 18);
        ctx.lineTo(cx, y + bh * 0.28);
        ctx.moveTo(cx, y + bh * 0.14);
        ctx.lineTo(cx + 14, y + bh * 0.14);
        ctx.moveTo(cx, y + bh * 0.24);
        ctx.lineTo(cx + 12, y + bh * 0.24);
        ctx.stroke();
      } else if (kind === 'compass') {
        ctx.beginPath();
        ctx.arc(cx, y, Math.min(bw, bh) * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = kit.tokens.white;
        ctx.beginPath();
        ctx.moveTo(cx, y - 22);
        ctx.lineTo(cx + 7, y);
        ctx.lineTo(cx, y + 22);
        ctx.lineTo(cx - 7, y);
        ctx.closePath();
        ctx.fill();
      } else {
        // Passport / parcel / ticket block with centered band
        const ow = bw * 0.54;
        const oh = bh * 0.6;
        ctx.fillRect(cx - ow / 2, y - oh / 2, ow, oh);
        ctx.strokeStyle = kit.tokens.white;
        ctx.lineWidth = 2;
        ctx.strokeRect(cx - ow / 2 + 8, y - oh / 2 + 8, ow - 16, oh - 16);
      }
    });
  }, { z: z + 0.04 });
  const sz = Math.max(22, kit.size.h * 0.024);
  items.forEach((item, i) => {
    const cx = startX + cellW * (i + 0.5);
    const label = `${String(i + 1).padStart(2, '0')} · ${item.label ?? ''}`.toUpperCase();
    kit.text(`${key}:i${i}`, label, { x: cx, y: y + boxH * 0.52, size: sz, role: 'label', align: 'center', z, weight: 700, color: kit.tokens.ink, maxWidth: cellW * 0.9, alpha: e });
  });
}

function figure(kit, o = {}) {
  const { x = kit.size.w / 2, y = kit.size.h * 0.78, h = kit.size.h * 0.42, coat = 'crimson', hat = true, p = 1, z = 1.0 } = o;
  const e = easeOut(p);
  const col = tint(kit.tokens, coat, kit.tokens.crimson);
  kit.raw((ctx, haze) => {
    ctx.globalAlpha = (haze?.alpha ?? 1) * e;
    const headR = h * 0.1;
    const headY = y - h + headR * 1.4;
    // Symmetrical bellhop / curator silhouette
    ctx.fillStyle = kit.tokens.ink;
    ctx.fillRect(x - h * 0.075, y - h * 0.34, h * 0.055, h * 0.34);
    ctx.fillRect(x + h * 0.02, y - h * 0.34, h * 0.055, h * 0.34);
    // Coat
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x - h * 0.14, y - h * 0.74);
    ctx.lineTo(x + h * 0.14, y - h * 0.74);
    ctx.lineTo(x + h * 0.17, y - h * 0.32);
    ctx.lineTo(x - h * 0.17, y - h * 0.32);
    ctx.closePath();
    ctx.fill();
    // Double-breasted brass buttons
    ctx.fillStyle = kit.tokens.mustard;
    for (let i = 0; i < 3; i++) {
      const by = y - h * (0.64 - i * 0.09);
      ctx.beginPath();
      ctx.arc(x - h * 0.04, by, 3.2, 0, Math.PI * 2);
      ctx.arc(x + h * 0.04, by, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Head
    ctx.fillStyle = '#e8c4a6';
    ctx.beginPath();
    ctx.arc(x, headY, headR, 0, Math.PI * 2);
    ctx.fill();
    // Symmetrical pillbox hat
    if (hat) {
      ctx.fillStyle = col;
      ctx.fillRect(x - headR * 0.85, headY - headR * 1.45, headR * 1.7, headR * 0.72);
      ctx.fillStyle = kit.tokens.mustard;
      ctx.fillRect(x - headR * 0.85, headY - headR * 0.85, headR * 1.7, headR * 0.18);
    }
  }, { z });
}

/** @param {{ palette?: object, grain?: number, letterbox?: boolean | number }} [options] */
export function diorama(options = {}) {
  const grain = options.grain ?? 0.035;
  const letterbox = options.letterbox ?? false;
  return sheetStyle(
    {
      slug: 'diorama',
      name: 'Symmetry diorama',
      json: new URL('../style.json', import.meta.url),
      fixedPaper: true,
      paper: { make: () => ({}), draw: drawBackdrop },
      stroke: paintStroke,
      mark: paintMark,
      subtitle: (tokens) => ({ color: tokens.ink, halo: tokens.white }),
      transition: { state: (tr, p) => ({ kind: tr.kind, p, e: easeInOut(p) }), compose: composeTransition },
      grade: (ctx, { t, size, seed }) => applyGrade(ctx, size, { preset: 'editorial-35mm', grain, vignette: 0.14, letterbox: size.w > size.h ? letterbox : false, t, seed }),
      helpers(kit) {
        kit.stage = (o) => stage(kit, o);
        kit.chapterCard = (o) => chapterCard(kit, o);
        kit.placard = (o) => placard(kit, o);
        kit.flatlay = (o) => flatlay(kit, o);
        kit.figure = (o) => figure(kit, o);
      },
    },
    options,
  );
}

export default diorama;
