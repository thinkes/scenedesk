// Evolution arena kit helpers:
//   coldOpen3D   16:9 Apple-Keynote split-hero opening (left dual-line aurora title + neutral faction pills;
//                right CSS-3D-tilted frosted glass code/blueprint window running a live self-drawing canvas)
//   timelineBar  minimal evenly-spaced milestone header strip (zero micro-text clutter)
//   arenaLanes   clean 2/3/4-lane synchronous evolution arena with 3D spring-flip version headers,
//                glass sheen sweep, left-to-right generation wipe, and 100% uncluttered live viewports
import { fontString } from '../../../engine/runtime/text.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const easeOutCubic = (t) => 1 - (1 - clamp01(t)) ** 3;
const easeInOutCubic = (t) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
};

/** Damped physical spring curve (0 -> 1 with crisp natural settle). */
export function springOut(p, { damping = 7.5, freq = 10.5 } = {}) {
  const t = clamp01(p);
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return 1 - Math.exp(-damping * t) * Math.cos(freq * t);
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function logText(ctx, key, text, x, y, w, h, size, role, color, family, progress = 1) {
  const log = globalThis.__scenedesk?.textLog;
  if (!Array.isArray(log)) return;
  const m = ctx.getTransform();
  const pts = [
    [x, y],
    [x + w, y],
    [x, y + h],
    [x + w, y + h],
  ].map(([px, py]) => [m.a * px + m.c * py + m.e, m.b * px + m.d * py + m.f]);
  const xs = pts.map((pt) => pt[0]);
  const ys = pts.map((pt) => pt[1]);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  log.push({
    id: key,
    text,
    role,
    family,
    size: size * Math.hypot(m.a, m.b),
    color,
    progress,
    box: { x: left, y: top, w: Math.max(1, Math.max(...xs) - left), h: Math.max(1, Math.max(...ys) - top) },
  });
}

function hexRgb(hex) {
  const s = String(hex ?? '#2dd4bf').replace('#', '');
  const full = s.length === 3 ? s.split('').map((c) => c + c).join('') : s;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [45, 212, 191];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * 16:9 Split-Hero 3D Cold Open:
 * Left: eyebrow pill, dual-line aurora hero title, crisp subtitle, equal-weight neutral faction pills.
 * Right: pseudo-3D tilted macOS glass blueprint window calling `drawPreview(ctx, box, p, t)`.
 */
export function coldOpen3D(kit, o = {}) {
  const { w, h } = kit.size;
  const t = o.t ?? 0;
  const p = clamp01(o.p ?? 1);
  const familyTitle = kit.fonts?.title ?? 'Barlow Semi Condensed';
  const familyLabel = kit.fonts?.label ?? familyTitle;
  const familyMono = kit.fonts?.seal ?? 'Courier Prime';
  const hideTexts = Boolean(globalThis.__scenedesk?.hideTexts);
  const loggingOnly = Array.isArray(globalThis.__scenedesk?.textLog) || Array.isArray(globalThis.__scenedesk?.assetLog);

  const leftX = w * 0.068;
  const titleY = h * 0.38;
  const titleSize = Math.round(h * 0.088);
  const subSize = Math.round(h * 0.03);
  const pillSize = Math.round(h * 0.024);

  const pHead = 0.52 + 0.48 * easeOutCubic(clamp01(p / 0.28));
  const pSub = 0.42 + 0.58 * easeOutCubic(clamp01((p - 0.04) / 0.3));
  const pPills = 0.35 + 0.65 * easeOutCubic(clamp01((p - 0.1) / 0.3));
  const pWin = 0.6 + 0.4 * springOut(clamp01(p / 0.38));

  const eyebrow = o.eyebrow ?? 'LIVE BENCHMARK · 2024 – 2026';
  const titleTop = o.titleTop ?? '60 Seconds';
  const titleAccent = o.titleAccent ?? '3 Labs · 6 Eras';
  const subtitle = o.subtitle ?? '';
  const factions = o.factions ?? [];
  const winTitle = o.windowTitle ?? 'benchmark.svg';
  const winBadge = o.windowBadge ?? 'PURE CODE';
  const promptText = o.prompt ?? '> <svg> live benchmark';
  const accentA = o.accentA ?? '#2dd4bf';
  const accentB = o.accentB ?? '#60a5fa';

  kit.raw((ctx) => {
    // 1. Left Hero Column
    ctx.save();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    // Eyebrow pill
    const eyeY = titleY - titleSize * 1.15;
    ctx.font = fontString(Math.round(h * 0.02), familyMono, 600);
    const eyeW = ctx.measureText(eyebrow).width + 44;
    if (!loggingOnly) {
      ctx.save();
      ctx.globalAlpha = pHead;
      roundRectPath(ctx, leftX, eyeY - 19, eyeW, 38, 19);
      ctx.fillStyle = 'rgba(14, 21, 38, 0.85)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.38)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = accentA;
      ctx.beginPath();
      ctx.arc(leftX + 18, eyeY, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    logText(ctx, 'co-eyebrow', eyebrow, leftX + 30, eyeY - 14, eyeW - 36, 28, h * 0.02, 'label', '#c7d5e8', familyMono, pHead);
    if (!hideTexts && !loggingOnly) {
      ctx.save();
      ctx.globalAlpha = pHead;
      ctx.fillStyle = '#c7d5e8';
      ctx.fillText(eyebrow, leftX + 32, eyeY + 1);
      ctx.restore();
    }

    // Dual-line hero display title
    const dyHead = (1 - pHead) * 28;
    ctx.font = fontString(titleSize, familyTitle, 700);
    const wTop = ctx.measureText(titleTop).width;
    const wAcc = ctx.measureText(titleAccent).width;
    logText(ctx, 'co-title-top', titleTop, leftX, titleY + dyHead - titleSize * 0.5, wTop, titleSize, titleSize, 'title', '#f4f7fc', familyTitle, pHead);
    logText(ctx, 'co-title-acc', titleAccent, leftX, titleY + titleSize * 1.12 + dyHead - titleSize * 0.5, wAcc, titleSize, titleSize, 'title', accentA, familyTitle, pHead);
    if (!hideTexts && !loggingOnly) {
      ctx.save();
      ctx.globalAlpha = pHead;
      ctx.fillStyle = '#f4f7fc';
      ctx.fillText(titleTop, leftX, titleY + dyHead);

      const tg = ctx.createLinearGradient(leftX, 0, leftX + Math.max(320, wAcc), 0);
      tg.addColorStop(0, accentA);
      tg.addColorStop(0.55, '#a7f3d0');
      tg.addColorStop(1, accentB);
      ctx.fillStyle = tg;
      ctx.fillText(titleAccent, leftX, titleY + titleSize * 1.12 + dyHead);
      ctx.restore();
    }

    // Subtitle
    if (subtitle) {
      const sy = titleY + titleSize * 2.15 + (1 - pSub) * 18;
      ctx.font = fontString(subSize, familyLabel, 500);
      const sw = ctx.measureText(subtitle).width;
      logText(ctx, 'co-sub', subtitle, leftX, sy - subSize * 0.55, sw, subSize * 1.1, subSize, 'label', '#b7c5d8', familyLabel, pSub);
      if (!hideTexts && !loggingOnly) {
        ctx.save();
        ctx.globalAlpha = pSub;
        ctx.fillStyle = '#b7c5d8';
        ctx.fillText(subtitle, leftX, sy);
        ctx.restore();
      }
    }

    // Neutral equal-weight faction pills
    if (factions.length > 0) {
      const py = titleY + titleSize * 2.95 + (1 - pPills) * 16;
      let cx = leftX;
      ctx.font = fontString(pillSize, familyLabel, 600);
      factions.forEach((f, idx) => {
        const label = f.label ?? f.name ?? '';
        const col = f.color ?? accentA;
        const [r, g, b] = hexRgb(col);
        const pw = ctx.measureText(label).width + 44;
        if (!loggingOnly) {
          ctx.save();
          ctx.globalAlpha = pPills;
          roundRectPath(ctx, cx, py - 22, pw, 44, 12);
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.12)`;
          ctx.fill();
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.52)`;
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(cx + 18, py, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        logText(ctx, `co-pill-${idx}`, label, cx + 28, py - 14, pw - 34, 28, pillSize, 'label', '#eef4fc', familyLabel, pPills);
        if (!hideTexts && !loggingOnly) {
          ctx.save();
          ctx.globalAlpha = pPills;
          ctx.fillStyle = '#eef4fc';
          ctx.fillText(label, cx + 30, py + 1);
          ctx.restore();
        }
        cx += pw + 14;
      });
    }
    ctx.restore();

    // 2. Right Pseudo-3D Tilted macOS Frosted-Glass Blueprint Window
    const wx = w * 0.535;
    const wy = h * 0.17;
    const ww = w * 0.405;
    const wh = h * 0.65;
    const cx = wx + ww / 2;
    const cy = wy + wh / 2;
    const bob = Math.sin(t * 2.0) * 5;
    const scale = 0.88 + 0.12 * pWin;

    ctx.save();
    ctx.globalAlpha = 0.72 + 0.28 * clamp01(p * 3.2);
    ctx.translate(cx, cy + bob);
    ctx.scale(scale, scale);
    // Crisp 3D perspective tilt via subtle shear + counter-rotation
    ctx.transform(0.97, 0.022, -0.028, 0.99, 0, 0);
    ctx.translate(-ww / 2, -wh / 2);

    if (!loggingOnly) {
      // Soft floating shadow
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 46;
      ctx.shadowOffsetX = -14;
      ctx.shadowOffsetY = 26;
      roundRectPath(ctx, 0, 0, ww, wh, 18);
      ctx.fillStyle = 'rgba(11, 17, 32, 0.94)';
      ctx.fill();
      ctx.restore();

      // Luminous top-rim glass border
      roundRectPath(ctx, 0, 0, ww, wh, 18);
      const bg = ctx.createLinearGradient(0, 0, ww, wh);
      bg.addColorStop(0, 'rgba(45, 212, 191, 0.42)');
      bg.addColorStop(0.5, 'rgba(148, 163, 184, 0.22)');
      bg.addColorStop(1, 'rgba(96, 165, 250, 0.36)');
      ctx.strokeStyle = bg;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // macOS header bar
      ctx.save();
      roundRectPath(ctx, 0, 0, ww, wh, 18);
      ctx.clip();
      ctx.fillStyle = 'rgba(20, 29, 51, 0.92)';
      ctx.fillRect(0, 0, ww, 48);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 48.5);
      ctx.lineTo(ww, 48.5);
      ctx.stroke();

      // Traffic lights
      ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((c, idx) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(24 + idx * 20, 24, 5.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // Badge on top-right
      ctx.font = fontString(15, familyMono, 600);
      const bw = ctx.measureText(winBadge).width + 20;
      roundRectPath(ctx, ww - bw - 18, 11, bw, 26, 7);
      ctx.fillStyle = 'rgba(45, 212, 191, 0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.45)';
      ctx.stroke();
      ctx.restore();
    }

    // Window filename & prompt text (logged for checks, crisp in render)
    ctx.font = fontString(17, familyMono, 500);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const wtW = ctx.measureText(winTitle).width;
    logText(ctx, 'co-wintitle', winTitle, ww / 2 - wtW / 2, 12, wtW, 24, 17, 'label', '#cbd5e1', familyMono, 1);
    if (!hideTexts && !loggingOnly) {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(winTitle, ww / 2, 24);
      ctx.font = fontString(15, familyMono, 600);
      const bw = ctx.measureText(winBadge).width + 20;
      ctx.fillStyle = accentA;
      ctx.fillText(winBadge, ww - bw / 2 - 18, 24);
    }

    // Prompt line inside code window
    const typed = promptText.slice(0, Math.max(4, Math.floor(promptText.length * clamp01(p * 2.8))));
    ctx.font = fontString(21, familyMono, 500);
    ctx.textAlign = 'left';
    const prW = ctx.measureText(promptText).width;
    logText(ctx, 'co-prompt', promptText, 26, 66, prW, 28, 21, 'label', '#7dd3fc', familyMono, 1);
    if (!hideTexts && !loggingOnly) {
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(typed, 26, 82);
      // Blinking cursor
      if (Math.floor(t * 2.4) % 2 === 0) {
        const curX = 28 + ctx.measureText(typed).width + 4;
        ctx.fillStyle = accentA;
        ctx.fillRect(curX, 71, 10, 22);
      }
    }

    // Live blueprint preview canvas area
    if (typeof o.drawPreview === 'function' && !loggingOnly) {
      const box = { x: 24, y: 112, w: ww - 48, h: wh - 136 };
      ctx.save();
      roundRectPath(ctx, box.x, box.y, box.w, box.h, 12);
      ctx.clip();
      o.drawPreview(ctx, box, p, t);
      ctx.restore();
    }

    ctx.restore();
  }, { z: o.z ?? 1 });
}

/**
 * Minimalist evenly-spaced top milestone timeline strip (zero cluttered micro-text).
 */
export function timelineBar(kit, o = {}) {
  const { w, h } = kit.size;
  const title = o.title ?? 'Evolution Chronicle';
  const startLabel = o.startLabel ?? '2024';
  const endLabel = o.endLabel ?? '2026';
  const total = Math.max(2, o.total ?? 6);
  const active = clamp01((o.active ?? 0) / Math.max(1, total - 1));
  const activeIndex = o.active ?? 0;
  const accent = o.accent ?? '#2dd4bf';
  const familyTitle = kit.fonts?.title ?? 'Barlow Semi Condensed';
  const familyMono = kit.fonts?.seal ?? 'Courier Prime';
  const hideTexts = Boolean(globalThis.__scenedesk?.hideTexts);
  const loggingOnly = Array.isArray(globalThis.__scenedesk?.textLog) || Array.isArray(globalThis.__scenedesk?.assetLog);

  const barY = h * 0.056;
  const x0 = w * 0.09;
  const x1 = w * 0.91;
  const trackY = h * 0.088;

  kit.raw((ctx) => {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const titleSize = Math.round(h * 0.028);
    ctx.font = fontString(titleSize, familyTitle, 600);
    const tw = ctx.measureText(title).width;
    logText(ctx, 'tl-title', title, w / 2 - tw / 2, barY - titleSize * 0.55, tw, titleSize * 1.1, titleSize, 'label', '#dce6f5', familyTitle, 1);
    if (!hideTexts && !loggingOnly) {
      ctx.fillStyle = '#dce6f5';
      ctx.fillText(title, w / 2, barY);
    }

    // Start & end era labels flanking the milestone rail
    const labSize = Math.round(h * 0.019);
    ctx.font = fontString(labSize, familyMono, 500);
    const sw = ctx.measureText(startLabel).width;
    const ew = ctx.measureText(endLabel).width;
    logText(ctx, 'tl-start', startLabel, w * 0.035, trackY - 12, sw, 24, labSize, 'label', '#94a3b8', familyMono, 1);
    logText(ctx, 'tl-end', endLabel, w * 0.965 - ew, trackY - 12, ew, 24, labSize, 'label', '#94a3b8', familyMono, 1);
    if (!hideTexts && !loggingOnly) {
      ctx.fillStyle = '#94a3b8';
      ctx.textAlign = 'left';
      ctx.fillText(startLabel, w * 0.032, trackY);
      ctx.textAlign = 'right';
      ctx.fillText(endLabel, w * 0.968, trackY);
    }

    if (!loggingOnly) {
      // Base rail
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0, trackY);
      ctx.lineTo(x1, trackY);
      ctx.stroke();

      // Active glowing fill rail
      const fillX = x0 + (x1 - x0) * active;
      const rg = ctx.createLinearGradient(x0, 0, x1, 0);
      rg.addColorStop(0, '#2dd4bf');
      rg.addColorStop(0.5, '#fb923c');
      rg.addColorStop(1, '#60a5fa');
      ctx.strokeStyle = rg;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(x0, trackY);
      ctx.lineTo(fillX, trackY);
      ctx.stroke();

      // Evenly spaced milestone dots
      for (let i = 0; i < total; i++) {
        const dx = x0 + ((x1 - x0) * i) / (total - 1);
        const passed = i <= activeIndex;
        const isCurrent = Math.abs(i - activeIndex) < 0.5;
        ctx.fillStyle = passed ? accent : '#334155';
        ctx.beginPath();
        ctx.arc(dx, trackY, isCurrent ? 5.5 : 3.5, 0, Math.PI * 2);
        ctx.fill();
        if (isCurrent) {
          ctx.strokeStyle = 'rgba(45, 212, 191, 0.45)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(dx, trackY, 9.5, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }, { z: o.z ?? 1 });
}

/**
 * Clean 2, 3, or 4-lane synchronous evolution arena:
 * - Fixed dual-line oversized version header above each lane (zero in-frame text overlay!)
 * - Crisp 3D spring-flip (`rotateX` cosine squash) + diagonal glass sheen on synchronous generation steps
 * - Smooth left-to-right wipe inside each 100% uncluttered clipped viewport
 */
export function arenaLanes(kit, o = {}) {
  const { w, h } = kit.size;
  const lanes = o.lanes ?? [];
  if (lanes.length === 0) return;

  const t = o.t ?? 0;
  const genIndex = Math.max(0, o.genIndex ?? 0);
  const prevGenIndex = o.prevGenIndex ?? genIndex;
  const stepP = clamp01(o.stepP ?? 1); // 0 -> 1 over the generation flip transition window (~0.65 s)
  const familyTitle = kit.fonts?.title ?? 'Barlow Semi Condensed';
  const familyLabel = kit.fonts?.label ?? familyTitle;
  const hideTexts = Boolean(globalThis.__scenedesk?.hideTexts);
  const loggingOnly = Array.isArray(globalThis.__scenedesk?.textLog) || Array.isArray(globalThis.__scenedesk?.assetLog);

  const padX = w * 0.032;
  const gap = w * 0.018;
  const laneW = (w - padX * 2 - gap * (lanes.length - 1)) / lanes.length;
  const headerY = h * 0.125;
  const headerH = h * 0.108;
  const viewY = headerY + headerH + h * 0.016;
  const viewH = h * 0.955 - viewY;

  const flipping = prevGenIndex !== genIndex && stepP < 0.999;
  const flipPhase = flipping ? clamp01(stepP / 0.62) : 1;
  // 3D rotateX spring flip: squash outgoing to 0 at 0.35, spring incoming back to 1.0
  const showNewHeader = !flipping || flipPhase >= 0.36;
  const scaleYHeader = !flipping
    ? 1
    : flipPhase < 0.36
      ? Math.max(0.06, Math.cos((flipPhase / 0.36) * (Math.PI / 2)))
      : Math.max(0.06, springOut((flipPhase - 0.36) / 0.64, { damping: 6.5, freq: 9.5 }));
  const sheenP = flipping ? clamp01((stepP - 0.18) / 0.68) : 1;
  const wipeE = flipping ? easeInOutCubic(clamp01(stepP / 0.72)) : 1;

  kit.raw((ctx) => {
    lanes.forEach((lane, idx) => {
      const lx = padX + idx * (laneW + gap);
      const col = lane.color ?? '#2dd4bf';
      const [r, g, b] = hexRgb(col);
      const gens = lane.generations ?? [];
      const curGen = gens[Math.min(genIndex, gens.length - 1)] ?? { version: '', date: '' };
      const prevGen = gens[Math.min(prevGenIndex, gens.length - 1)] ?? curGen;
      const shown = showNewHeader ? curGen : prevGen;

      // 1. Fixed Dual-Line Oversized Version Header Card (3D Spring-Flip + Diagonal Sheen)
      const hcy = headerY + headerH / 2;
      ctx.save();
      ctx.translate(lx + laneW / 2, hcy);
      ctx.scale(1, scaleYHeader);
      ctx.translate(-laneW / 2, -headerH / 2);

      const borderGlow = flipping ? 0.58 * Math.sin(Math.PI * flipPhase) : 0;
      if (!loggingOnly) {
        roundRectPath(ctx, 0, 0, laneW, headerH, 14);
        ctx.fillStyle = 'rgba(13, 20, 36, 0.92)';
        ctx.fill();
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(0.28 + borderGlow).toFixed(3)})`;
        ctx.lineWidth = 1.4 + borderGlow * 1.4;
        ctx.stroke();

        // Top subtle colored accent hairline
        ctx.save();
        roundRectPath(ctx, 0, 0, laneW, headerH, 14);
        ctx.clip();
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(0.45 + borderGlow * 0.5).toFixed(3)})`;
        ctx.fillRect(0, 0, laneW, 3);

        // Diagonal glass sheen sweep on step flip
        if (flipping && sheenP > 0 && sheenP < 1) {
          const sx = -laneW * 0.4 + laneW * 1.8 * sheenP;
          const sg = ctx.createLinearGradient(sx - 90, 0, sx + 90, headerH);
          sg.addColorStop(0, 'rgba(255,255,255,0)');
          sg.addColorStop(0.5, 'rgba(255,255,255,0.16)');
          sg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = sg;
          ctx.fillRect(0, 0, laneW, headerH);
        }
        ctx.restore();
      }

      // Meta line: "Faction · YYYY.MM"
      const shownIdx = showNewHeader ? genIndex : prevGenIndex;
      const metaText = `${lane.name ?? ''}${shown.date ? ` · ${shown.date}` : ''}`;
      const metaSize = Math.round(h * 0.022);
      ctx.font = fontString(metaSize, familyLabel, 600);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const mw = ctx.measureText(metaText).width;
      logText(ctx, `lane-${idx}-meta-g${shownIdx}`, metaText, laneW / 2 - mw / 2, headerH * 0.14, mw, metaSize * 1.15, metaSize, 'label', '#cbd5e1', familyLabel, 1);
      if (!hideTexts && !loggingOnly) {
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.92)`;
        ctx.beginPath();
        ctx.arc(laneW / 2 - mw / 2 - 12, headerH * 0.28, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(metaText, laneW / 2 + 4, headerH * 0.28);
      }

      // Version line: bold oversized 40px pure white
      const verText = shown.version ?? '';
      const verSize = Math.round(h * 0.039);
      ctx.font = fontString(verSize, familyTitle, 700);
      const vw = ctx.measureText(verText).width;
      logText(ctx, `lane-${idx}-ver-g${shownIdx}`, verText, laneW / 2 - vw / 2, headerH * 0.44, vw, verSize * 1.12, verSize, 'title', '#ffffff', familyTitle, 1);
      if (!hideTexts && !loggingOnly) {
        ctx.fillStyle = '#ffffff';
        ctx.fillText(verText, laneW / 2, headerH * 0.68);
      }
      ctx.restore();

      // 2. Clean 100% Uncluttered Clipped Live Viewport (with smooth left->right wipe on generation step)
      const vBox = { x: lx, y: viewY, w: laneW, h: viewH };
      if (!loggingOnly) {
        ctx.save();
        roundRectPath(ctx, vBox.x, vBox.y, vBox.w, vBox.h, 16);
        ctx.fillStyle = lane.bg ?? '#0b101d';
        ctx.fill();
        ctx.clip();

        if (typeof o.drawLane === 'function') {
          if (flipping && wipeE > 0.002 && wipeE < 0.998) {
            const splitX = vBox.x + vBox.w * wipeE;
            // Right side: previous generation still smoothly animating
            ctx.save();
            ctx.beginPath();
            ctx.rect(splitX, vBox.y, vBox.x + vBox.w - splitX, vBox.h);
            ctx.clip();
            o.drawLane(ctx, vBox, { lane, laneIndex: idx, genIndex: prevGenIndex, gen: prevGen, t });
            ctx.restore();

            // Left side: new generation emerging cleanly behind the wipe edge
            ctx.save();
            ctx.beginPath();
            ctx.rect(vBox.x, vBox.y, splitX - vBox.x, vBox.h);
            ctx.clip();
            o.drawLane(ctx, vBox, { lane, laneIndex: idx, genIndex, gen: curGen, t });
            ctx.restore();

            // Whisper-thin luminous hairline at the wipe frontier (vanishes cleanly at 0 and 1)
            const edgeA = Math.sin(Math.PI * wipeE) * 0.72;
            const eg = ctx.createLinearGradient(splitX - 24, 0, splitX + 4, 0);
            eg.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
            eg.addColorStop(1, `rgba(${r}, ${g}, ${b}, ${(edgeA * 0.45).toFixed(3)})`);
            ctx.fillStyle = eg;
            ctx.fillRect(splitX - 24, vBox.y, 28, vBox.h);
            ctx.strokeStyle = `rgba(255, 255, 255, ${edgeA.toFixed(3)})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(splitX, vBox.y);
            ctx.lineTo(splitX, vBox.y + vBox.h);
            ctx.stroke();
          } else {
            o.drawLane(ctx, vBox, { lane, laneIndex: idx, genIndex, gen: curGen, t });
          }
        }
        ctx.restore();

        // Crisp subtle viewport outer frame
        ctx.save();
        roundRectPath(ctx, vBox.x, vBox.y, vBox.w, vBox.h, 16);
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(0.22 + borderGlow * 0.4).toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
    });
  }, { z: o.z ?? 1 });
}
