// Data chronicle animated chart primitives (Dark Fintech Terminal Cinema):
//   dataHook     3-second contrast hook with start-vs-end numeric impact & miniature preview bars
//   barRace      silky 30fps horizontal bar chart race with smooth ranks, dynamic ticks, region legend,
//                giant watermark year, live aggregate counter, milestone ticker & lead-change glow
//   bumpChart    animated cubic-bezier rank-trajectory ribbons (perfect for Act III rise/fall recap!)
//   bubbleDrift  2D quadrant bubble drift (two axes, area, time) with glowing motion trails
//   streamShare  100% stacked composition stream flow over time
import { fontString } from '../../../engine/runtime/text.js';
import { dynamicTicks, formatParts, formatValue, interpolatedYear, interpolationNote, smoothRankingAtYear, snapshotAtYear, valueAtYear } from './series.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const easeOutCubic = (t) => 1 - (1 - clamp01(t)) ** 3;

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, Math.max(0, w / 2), Math.max(0, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function barRightRoundPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, Math.max(0, w), Math.max(0, h / 2));
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.max(0, w - rad), y);
  ctx.arcTo(x + w, y, x + w, y + rad, rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.arcTo(x + w, y + h, x + Math.max(0, w - rad), y + h, rad);
  ctx.lineTo(x, y + h);
  ctx.closePath();
}

function hexRgb(hex) {
  const s = String(hex ?? '#38bdf8').replace('#', '');
  const full = s.length === 3 ? s.split('').map((c) => c + c).join('') : s;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return [56, 189, 248];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function isHidden(id) {
  const h = globalThis.__scenedesk?.hideTexts;
  if (!h) return false;
  return h === true || (h instanceof Set ? h.has(id) : Boolean(h));
}

function drawDeltaTriangle(ctx, x, y, up, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  if (up) {
    ctx.moveTo(x, y - 5);
    ctx.lineTo(x + 5, y + 4);
    ctx.lineTo(x - 5, y + 4);
  } else {
    ctx.moveTo(x, y + 5);
    ctx.lineTo(x + 5, y - 4);
    ctx.lineTo(x - 5, y - 4);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Draw a numeric string with true fixed-width tabular digits (zero horizontal jitter at 60 fps!). */
function measureTabular(ctx, str) {
  const digitW = Math.max(ctx.measureText('0').width, ctx.measureText('8').width);
  let w = 0;
  for (const ch of str) w += ch >= '0' && ch <= '9' ? digitW : ctx.measureText(ch).width;
  return { w, digitW };
}

function fillTabular(ctx, str, x, y, align = 'left') {
  const { w, digitW } = measureTabular(ctx, str);
  let cx = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
  ctx.save();
  for (const ch of str) {
    if (ch >= '0' && ch <= '9') {
      ctx.textAlign = 'center';
      ctx.fillText(ch, cx + digitW / 2, y);
      cx += digitW;
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(ch, cx, y);
      cx += ctx.measureText(ch).width;
    }
  }
  ctx.restore();
  return w;
}

/** Draw a numeric value with uniform tabular Barlow digits + localized CJK unit, preventing horizontal jitter. */
// A number and its unit; `prefix` (约, ~) goes before the number in the text face, marking an estimate.
function drawNumberUnit(ctx, parts, x, y, { numSize, unitSize, familyNum, familyText, color, align = 'left', weight = 600, prefix = '' }) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  const textFont = fontString(unitSize ?? Math.round(numSize * 0.84), familyText, 500);
  ctx.font = textFont;
  const pw = prefix ? ctx.measureText(prefix).width + Math.round(numSize * 0.12) : 0;
  ctx.font = fontString(numSize, familyNum, weight);
  const { w: nw } = measureTabular(ctx, parts.num);
  const gap = parts.unit ? Math.round(numSize * 0.22) : 0;
  ctx.font = textFont;
  const uw = parts.unit ? ctx.measureText(parts.unit).width : 0;
  const totalW = pw + nw + gap + uw;
  const startX = align === 'right' ? x - totalW : align === 'center' ? x - totalW / 2 : x;

  if (prefix) {
    ctx.textAlign = 'left';
    ctx.font = textFont;
    ctx.fillText(prefix, startX, y + 1);
  }
  ctx.font = fontString(numSize, familyNum, weight);
  fillTabular(ctx, parts.num, startX + pw, y, 'left');
  if (parts.unit) {
    ctx.textAlign = 'left';
    ctx.font = textFont;
    ctx.fillText(parts.unit, startX + pw + nw + gap, y + 1);
  }
  ctx.restore();
  return totalW;
}

/** Evaluate cubic Bezier point at t in [0, 1] for glowing leading comet dots on bumpChart ribbons. */
function evalCubic(x0, y0, cx1, cy1, cx2, cy2, x1, y1, t) {
  const mt = 1 - t;
  const x = mt * mt * mt * x0 + 3 * mt * mt * t * cx1 + 3 * mt * t * t * cx2 + t * t * t * x1;
  const y = mt * mt * mt * y0 + 3 * mt * mt * t * cy1 + 3 * mt * t * t * cy2 + t * t * t * y1;
  return { x, y };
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

// --------------------------------------------------------------------------------------- 1. dataHook

/**
 * 3-Second Contrast Hook: immediately visible from frame 0 (stops a thumb, zero black-span).
 * Presents an eyebrow tag, two-line contrast hook headline, and glowing start -> end stat cards.
 */
export function dataHook(kit, o = {}) {
  const { w, h } = kit.size;
  const p = clamp01(o.p ?? 1);
  const familyTitle = kit.fonts?.title ?? 'LXGW WenKai';
  const familyNum = kit.fonts?.seal ?? 'Barlow Semi Condensed';
  const lang = o.lang ?? kit.language ?? 'zh';
  const hideTexts = Boolean(globalThis.__scenedesk?.hideTexts);
  const loggingOnly = Array.isArray(globalThis.__scenedesk?.textLog) || Array.isArray(globalThis.__scenedesk?.assetLog);

  const pHead = 0.72 + 0.28 * easeOutCubic(clamp01(p / 0.32));
  const pCards = 0.64 + 0.36 * easeOutCubic(clamp01((p - 0.05) / 0.38));
  const pCount = easeOutCubic(clamp01(p / 0.84));
  const driftY = (0.5 - p) * 14; // subtle continuous upward living float across the whole hook

  const eyebrow = o.eyebrow ?? 'DATA CHRONICLE';
  const line1 = o.line1 ?? '';
  const line2 = o.line2 ?? '';
  const stats = o.stats ?? []; // [{ label, value, accent, countFrom?, countTo?, decimals?, prefix?, suffix? }]
  const footer = o.footer ?? '';

  kit.raw((ctx) => {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Subtle ambient rising preview bars in background so the hook feels kinetic and alive from frame 0
    if (!loggingOnly) {
      const bgCols = ['#fb7185', '#38bdf8', '#34d399', '#a78bfa'];
      const bgLens = [0.68, 0.56, 0.44, 0.34];
      ctx.save();
      ctx.globalAlpha = 0.085;
      for (let i = 0; i < 4; i++) {
        const bw = w * bgLens[i] * (0.45 + 0.55 * easeOutCubic(clamp01((p + i * 0.06) / 0.9)));
        const by = h * (0.76 + i * 0.042);
        const g = ctx.createLinearGradient(0, 0, bw, 0);
        g.addColorStop(0, bgCols[i]);
        g.addColorStop(1, 'rgba(5, 10, 20, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, by, bw, Math.round(h * 0.018));
      }
      ctx.restore();
    }

    // Eyebrow pill
    const eyeY = h * 0.165 + driftY * 0.4;
    const eyeSize = Math.round(h * 0.025);
    ctx.font = fontString(eyeSize, familyTitle, 600);
    const eyeW = ctx.measureText(eyebrow).width + 52;
    if (!loggingOnly) {
      ctx.save();
      ctx.globalAlpha = pHead;
      roundRectPath(ctx, w / 2 - eyeW / 2, eyeY - 22, eyeW, 44, 22);
      ctx.fillStyle = 'rgba(12, 21, 38, 0.9)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.48)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(w / 2 - eyeW / 2 + 20, eyeY, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    logText(ctx, 'dh-eyebrow', eyebrow, w / 2 - eyeW / 2 + 28, eyeY - 15, eyeW - 40, 30, eyeSize, 'label', '#bae6fd', familyTitle, 1);
    if (!isHidden('dh-eyebrow') && !loggingOnly) {
      ctx.save();
      ctx.globalAlpha = pHead;
      ctx.fillStyle = '#bae6fd';
      ctx.fillText(eyebrow, w / 2 + 8, eyeY + 1);
      ctx.restore();
    }

    // Two-line contrast hook headline
    const hSize = Math.round(h * 0.078);
    const y1 = h * 0.315 + driftY * 0.6;
    const y2 = h * 0.43 + driftY * 0.6;
    ctx.font = fontString(hSize, familyTitle, 700);
    const w1 = ctx.measureText(line1).width;
    const w2 = ctx.measureText(line2).width;
    logText(ctx, 'dh-line1', line1, w / 2 - w1 / 2, y1 - hSize * 0.5, w1, hSize, hSize, 'title', '#f3f7fd', familyTitle, 1);
    logText(ctx, 'dh-line2', line2, w / 2 - w2 / 2, y2 - hSize * 0.5, w2, hSize, hSize, 'title', '#38bdf8', familyTitle, 1);
    if (!loggingOnly) {
      ctx.save();
      ctx.globalAlpha = pHead;
      if (!isHidden('dh-line1')) {
        ctx.fillStyle = '#f3f7fd';
        ctx.fillText(line1, w / 2, y1);
      }
      if (!isHidden('dh-line2')) {
        const tg = ctx.createLinearGradient(w / 2 - w2 / 2, 0, w / 2 + w2 / 2, 0);
        tg.addColorStop(0, '#38bdf8');
        tg.addColorStop(0.55, '#fbbf24');
        tg.addColorStop(1, '#fb7185');
        ctx.fillStyle = tg;
        ctx.fillText(line2, w / 2, y2);
      }
      ctx.restore();
    }

    // Glowing stat contrast cards (e.g. 1978 Start -> 2025 Finish -> Multiplier)
    if (stats.length > 0) {
      const cardW = Math.min(w * 0.25, (w * 0.82 - (stats.length - 1) * 28) / stats.length);
      const cardH = h * 0.21;
      const totalW = stats.length * cardW + (stats.length - 1) * 28;
      const startX = (w - totalW) / 2;
      const cardY = h * 0.565 + driftY * 0.8;
      stats.forEach((st, i) => {
        const cx = startX + i * (cardW + 28);
        const col = st.accent ?? '#38bdf8';
        const [r, g, b] = hexRgb(col);
        // Live rolling counter when countFrom/countTo are provided (preserves numeric shape for reading check!)
        let displayVal = st.value;
        if (typeof st.countFrom === 'number' && typeof st.countTo === 'number') {
          const cur = st.countFrom + (st.countTo - st.countFrom) * pCount;
          const dec = st.decimals ?? 0;
          const numStr = dec > 0 ? cur.toFixed(dec) : Math.round(cur).toLocaleString('en-US');
          displayVal = `${st.prefix ?? ''}${numStr}${st.suffix ?? ''}`;
        }
        if (!loggingOnly) {
          ctx.save();
          ctx.globalAlpha = pCards;
          roundRectPath(ctx, cx, cardY, cardW, cardH, 16);
          ctx.fillStyle = 'rgba(12, 21, 38, 0.92)';
          ctx.fill();
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.48)`;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          // Animated top glowing progress bar across the card header
          ctx.save();
          roundRectPath(ctx, cx, cardY, cardW, cardH, 16);
          ctx.clip();
          ctx.fillStyle = col;
          ctx.fillRect(cx, cardY, cardW * (0.28 + 0.72 * pCount), 4);
          ctx.restore();
          ctx.restore();
        }
        const labS = Math.round(h * 0.024);
        const valS = Math.round(h * 0.056);
        const isAsciiVal = /^[\x20-\x7e]+$/.test(displayVal);
        const valFam = isAsciiVal ? familyNum : familyTitle;
        ctx.font = fontString(labS, familyTitle, 500);
        const lw = ctx.measureText(st.label).width;
        logText(ctx, `dh-st-l-${i}`, st.label, cx + cardW / 2 - lw / 2, cardY + cardH * 0.2, lw, labS * 1.2, labS, 'label', '#cbd5e1', familyTitle, 1);
        ctx.font = fontString(valS, valFam, 700);
        const vw = ctx.measureText(displayVal).width;
        logText(ctx, `dh-st-v-${i}`, displayVal, cx + cardW / 2 - vw / 2, cardY + cardH * 0.48, vw, valS * 1.15, valS, 'title', col, valFam, 1);
        if (!loggingOnly) {
          ctx.save();
          ctx.globalAlpha = pCards;
          if (!isHidden(`dh-st-l-${i}`)) {
            ctx.font = fontString(labS, familyTitle, 500);
            ctx.fillStyle = '#cbd5e1';
            ctx.fillText(st.label, cx + cardW / 2, cardY + cardH * 0.31);
          }
          if (!isHidden(`dh-st-v-${i}`)) {
            ctx.font = fontString(valS, valFam, 700);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(displayVal, cx + cardW / 2, cardY + cardH * 0.68);
          }
          ctx.restore();
        }
      });
    }

    // Bottom subtle source / premise line
    if (footer) {
      const fy = h * 0.875;
      const fs = Math.round(h * 0.022);
      ctx.font = fontString(fs, familyTitle, 400);
      const fw = ctx.measureText(footer).width;
      logText(ctx, 'dh-footer', footer, w / 2 - fw / 2, fy - fs * 0.6, fw, fs * 1.2, fs, 'label', '#94a3b8', familyTitle, 1);
      if (!isHidden('dh-footer') && !loggingOnly) {
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(footer, w / 2, fy);
        ctx.restore();
      }
    }
    ctx.restore();
  }, { z: o.z ?? 1 });
}

// --------------------------------------------------------------------------------------- 2. barRace

/**
 * Flagship 30fps Horizontal Bar Chart Race with smooth spline interpolation, continuous rank gliding,
 * dynamic auto-scaling vertical gridlines, region color legend, giant watermark year, live total counter,
 * and historical milestone banner.
 */
export function barRace(kit, o = {}) {
  const { w, h } = kit.size;
  const data = o.data;
  if (!data) throw new Error('kit.barRace needs data');
  const year = o.year ?? data.years[0];
  const topN = o.topN ?? 10;
  const lang = o.lang ?? kit.language ?? 'zh';
  const familyTitle = kit.fonts?.title ?? 'LXGW WenKai';
  const familyNum = kit.fonts?.seal ?? 'Barlow Semi Condensed';
  const hideTexts = Boolean(globalThis.__scenedesk?.hideTexts);
  const loggingOnly = Array.isArray(globalThis.__scenedesk?.textLog) || Array.isArray(globalThis.__scenedesk?.assetLog);

  const { rows, maxVal } = smoothRankingAtYear(data, year, { window: o.rankWindow ?? 0.34, samples: 33 });
  const visible = rows.filter((r) => r.smoothRank < topN - 0.02);
  const ticks = dynamicTicks(maxVal, 4);

  // Active historical milestone (closest within +-2.2 years with smooth glide fade)
  const milestones = data.milestones ?? [];
  let activeMilestone = null;
  let milestoneAlpha = 0;
  for (const m of milestones) {
    const d = Math.abs(year - m.year);
    if (d < 2.2) {
      const a = Math.cos((d / 2.2) * (Math.PI / 2)) ** 1.25;
      if (a > milestoneAlpha) {
        milestoneAlpha = a;
        activeMilestone = m;
      }
    }
  }

  // Layout geometry (clean 16:9 margins with dedicated bottom timeline rail)
  const padL = w * 0.135;
  const padR = w * 0.12;
  const chartW = w - padL - padR;
  const topY = h * 0.17;
  const botY = h * 0.875;
  const rowPitch = (botY - topY) / topN;
  const barH = Math.round(rowPitch * 0.72);

  // National / total sum at current year
  const totalVal = data.totals
    ? valueAtYear(data.years, data.totals, year, 'log')
    : rows.reduce((acc, r) => acc + r.value, 0);
  // Between data years more than a year apart the values are interpolated, not data: they are marked as estimates,
  // and the source line names those years, so no number on screen passes for a statistic it is not.
  const estimate = interpolatedYear(data.years, year) ? (lang === 'zh' ? '约' : '~') : '';
  const gapNote = interpolationNote(data.years, lang);

  kit.raw((ctx) => {
    ctx.save();

    // 1. Top Title & Category Legend
    const title = o.title ?? data.title ?? '';
    const sub = o.subtitle ?? data.subtitle ?? '';
    const titleSize = Math.round(h * 0.042);
    ctx.font = fontString(titleSize, familyTitle, 700);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(title).width;
    logText(ctx, 'br-title', title, w * 0.04, h * 0.042, tw, titleSize * 1.1, titleSize, 'title', '#f3f7fd', familyTitle, 1);
    if (!isHidden('br-title') && !loggingOnly) {
      ctx.fillStyle = '#f3f7fd';
      ctx.fillText(title, w * 0.04, h * 0.062);
    }

    if (sub) {
      const subS = Math.round(h * 0.022);
      ctx.font = fontString(subS, familyTitle, 400);
      const sw = ctx.measureText(sub).width;
      logText(ctx, 'br-sub', sub, w * 0.04, h * 0.098, sw, subS * 1.2, subS, 'label', '#94a3b8', familyTitle, 1);
      if (!isHidden('br-sub') && !loggingOnly) {
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(sub, w * 0.04, h * 0.11);
      }
    }

    // Region / Category color legend on top-right
    const legend = data.legend ?? [];
    if (legend.length > 0 && !loggingOnly) {
      const legS = Math.round(h * 0.02);
      ctx.font = fontString(legS, familyTitle, 500);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      let lx = w * 0.96;
      const items = [...legend].reverse();
      for (const item of items) {
        const iw = ctx.measureText(item.label).width + 26;
        lx -= iw;
        ctx.fillStyle = item.color;
        roundRectPath(ctx, lx, h * 0.062 - 6, 12, 12, 3);
        ctx.fill();
        if (!hideTexts) {
          ctx.fillStyle = '#cbd5e1';
          ctx.fillText(item.label, lx + 18, h * 0.063);
        }
        lx -= 14;
      }
    }

    // 2. Dynamic vertical gridlines & top axis tick labels
    if (!loggingOnly) {
      const axisY = topY - 12;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, axisY);
      ctx.lineTo(padL, botY);
      ctx.stroke();

      const tickS = Math.round(h * 0.018);
      ctx.font = fontString(tickS, familyNum, 500);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      for (const tk of ticks) {
        const tx = padL + chartW * tk.ratio;
        if (tx > padL + chartW + 24) continue;
        ctx.save();
        ctx.globalAlpha = tk.alpha * 0.45;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.moveTo(tx, topY - 4);
        ctx.lineTo(tx, botY);
        ctx.stroke();
        ctx.setLineDash([]);
        if (!hideTexts) {
          ctx.globalAlpha = tk.alpha * 0.78;
          const tkParts = formatParts(tk.value, { unit: data.unit ?? '', lang, compactWan: true });
          drawNumberUnit(ctx, tkParts, tx, topY - 22, {
            numSize: Math.round(h * 0.02),
            unitSize: Math.round(h * 0.017),
            familyNum,
            familyText: familyTitle,
            color: '#94a3b8',
            align: 'center',
            weight: 600,
          });
        }
        ctx.restore();
      }
    }

    // 3. Giant Watermark Year + Live Total + Milestone Card in Clean Bottom-Right Space
    const yearStr = String(Math.round(year));
    const yrSize = Math.round(h * 0.15);
    const yrX = w * 0.958;
    const yrY = h * 0.742;
    ctx.font = fontString(yrSize, familyNum, 700);
    const { w: yw } = measureTabular(ctx, yearStr);
    logText(ctx, 'br-year', yearStr, yrX - yw, yrY - yrSize * 0.5, yw, yrSize, yrSize, 'title', '#cbd5e1', familyNum, 1);
    if (!isHidden('br-year') && !loggingOnly) {
      ctx.save();
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(226, 232, 240, 0.48)';
      fillTabular(ctx, yearStr, yrX, yrY, 'right');
      ctx.restore();
    }

    // Live total readout right beneath watermark year (crisp tabular Barlow digits + localized label/unit)
    const totPrefix = data.totalLabel ?? (lang === 'zh' ? '合计' : 'Total');
    const totParts = formatParts(totalVal, { unit: data.unit ?? '', lang, compactWan: true });
    const totalLabel = `${totPrefix}  ${estimate}${totParts.num}${totParts.unit ? ` ${totParts.unit}` : ''}`;
    const totS = Math.round(h * 0.026);
    const totNumS = Math.round(h * 0.032);
    ctx.font = fontString(totS, familyTitle, 600);
    const preW = ctx.measureText(`${totPrefix}  `).width;
    ctx.font = fontString(totNumS, familyNum, 700);
    const numW = ctx.measureText(totParts.num).width;
    ctx.font = fontString(totS, familyTitle, 500);
    const uniW = totParts.unit ? ctx.measureText(` ${totParts.unit}`).width : 0;
    const estW = estimate ? ctx.measureText(estimate).width + Math.round(totNumS * 0.12) : 0;
    const totW = preW + estW + numW + uniW;
    const totY = h * 0.842;
    logText(ctx, 'br-total', totalLabel, yrX - totW, totY - totNumS * 0.55, totW, totNumS * 1.1, totS, 'label', '#e2e8f0', familyTitle, 1);
    if (!isHidden('br-total') && !loggingOnly) {
      ctx.save();
      const valW = drawNumberUnit(ctx, totParts, yrX, totY, {
        numSize: totNumS,
        unitSize: totS,
        familyNum,
        familyText: familyTitle,
        color: '#f1f5f9',
        align: 'right',
        weight: 700,
        prefix: estimate,
      });
      ctx.font = fontString(totS, familyTitle, 600);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(totPrefix, yrX - valW - 14, totY + 1);
      ctx.restore();
    }

    // Historical Milestone Card above watermark year (glides gently vertically on fade-in/out)
    if (activeMilestone && milestoneAlpha > 0.08 && !loggingOnly) {
      const mText = `${activeMilestone.year} · ${activeMilestone.text}`;
      const mS = Math.round(h * 0.023);
      ctx.font = fontString(mS, familyTitle, 600);
      const mw = ctx.measureText(mText).width + 38;
      const mx = yrX - mw;
      const my = h * 0.585 + (1 - milestoneAlpha) * 10;
      ctx.save();
      ctx.globalAlpha = milestoneAlpha;
      roundRectPath(ctx, mx, my - 22, mw, 44, 10);
      ctx.fillStyle = 'rgba(15, 25, 45, 0.92)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(mx + 16, my, 4.5, 0, Math.PI * 2);
      ctx.fill();
      if (!hideTexts) {
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fef3c7';
        ctx.fillText(mText, mx + 28, my + 1);
      }
      ctx.restore();
    }

    // 4. Smoothly Gliding Ranked Bars (clipped strictly above source footer; fixed rank indices 1..topN on left rail)
    if (!loggingOnly) {
      if (!hideTexts) {
        ctx.save();
        ctx.font = fontString(Math.round(h * 0.021), familyNum, 700);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let slot = 0; slot < topN; slot++) {
          const sy = topY + slot * rowPitch + rowPitch * 0.5 + 1;
          ctx.fillStyle = slot === 0 ? '#fbbf24' : '#64748b';
          ctx.fillText(String(slot + 1), w * 0.044, sy);
        }
        ctx.restore();
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, topY - 6, w, botY - topY + 10);
      ctx.clip();
      const labelS = Math.round(h * 0.028);
      for (const r of visible) {
        const rowAlpha = r.smoothRank > topN - 0.85 ? clamp01((topN - 0.02 - r.smoothRank) / 0.83) : 1;
        if (rowAlpha <= 0.02) continue;
        const ry = topY + r.smoothRank * rowPitch + (rowPitch - barH) * 0.5;
        const bw = Math.max(8, (r.value / Math.max(1e-6, maxVal)) * chartW);
        const col = r.color ?? '#38bdf8';
        const [cr, cg, cb] = hexRgb(col);
        const isLeader = r.rank === 0;

        ctx.save();
        ctx.globalAlpha = rowAlpha;

        // Subtle dark track guide behind active bar
        ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.fillRect(padL, ry, chartW, barH);

        // Luminous gradient bar (subtle gold rim glow on #1 champion!)
        if (isLeader) {
          ctx.shadowColor = `rgba(${cr}, ${cg}, ${cb}, 0.42)`;
          ctx.shadowBlur = 18;
        }
        const bg = ctx.createLinearGradient(padL, 0, padL + bw, 0);
        bg.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, 0.72)`);
        bg.addColorStop(1, col);
        ctx.fillStyle = bg;
        barRightRoundPath(ctx, padL, ry, bw, barH, 8);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Crisp specular top highlight strip
        ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.fillRect(padL, ry, Math.max(0, bw - 6), 2.2);

        if (!hideTexts) {
          // Entity name right-aligned cleanly before axis
          ctx.font = fontString(labelS, familyTitle, isLeader ? 700 : 600);
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = isLeader ? '#ffffff' : '#e2e8f0';
          ctx.fillText(r.name, padL - 16, ry + barH / 2 + 1);

          // Live rolling value directly outside bar tip (uniform Barlow numerals + localized unit -> zero jitter!)
          const valParts = formatParts(r.value, { unit: data.unit ?? '', lang, compactWan: true });
          drawNumberUnit(ctx, valParts, padL + bw + 14, ry + barH / 2 + 1, {
            numSize: Math.round(h * 0.027),
            unitSize: Math.round(h * 0.021),
            familyNum,
            familyText: familyTitle,
            color: isLeader ? '#fef08a' : '#dbeafe',
            align: 'left',
            weight: isLeader ? 700 : 600,
            prefix: estimate,
          });
        }
        ctx.restore();
      }
      ctx.restore();
    }

    // 4b. Continuous glowing timeline scrubber rail beneath the bars so forward motion feels fluid & unbroken
    if (!loggingOnly && data.years.length >= 2) {
      const railX0 = padL;
      const railX1 = w * 0.958;
      const railY = h * 0.908;
      const yMin = data.years[0];
      const yMax = data.years[data.years.length - 1];
      const prog = clamp01((year - yMin) / Math.max(1e-6, yMax - yMin));
      const headX = railX0 + (railX1 - railX0) * prog;
      ctx.save();
      // Background track
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(railX0, railY);
      ctx.lineTo(railX1, railY);
      ctx.stroke();
      // Active luminous fill
      const rg = ctx.createLinearGradient(railX0, 0, headX, 0);
      rg.addColorStop(0, '#38bdf8');
      rg.addColorStop(1, '#fb7185');
      ctx.strokeStyle = rg;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(railX0, railY);
      ctx.lineTo(headX, railY);
      ctx.stroke();
      // Milestone ticks along rail
      for (const m of milestones) {
        const mp = clamp01((m.year - yMin) / Math.max(1e-6, yMax - yMin));
        const mx = railX0 + (railX1 - railX0) * mp;
        const passed = year >= m.year - 0.25;
        ctx.fillStyle = passed ? '#fbbf24' : 'rgba(148, 163, 184, 0.45)';
        ctx.beginPath();
        ctx.arc(mx, railY, passed ? 4 : 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      // Glowing live frontier dot
      ctx.shadowColor = 'rgba(56, 189, 248, 0.8)';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(headX, railY, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.restore();
    }

    // 5. Honest Data Source Footer, naming the years that are interpolated
    const src = [o.source ?? data.source ?? '', gapNote].filter(Boolean).join(lang === 'zh' ? '；' : '; ');
    if (src) {
      const sS = Math.round(h * 0.018);
      ctx.font = fontString(sS, familyTitle, 400);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      const sw = ctx.measureText(src).width;
      logText(ctx, 'br-source', src, w * 0.04, h * 0.955 - sS * 0.6, sw, sS * 1.2, sS, 'label', '#94a3b8', familyTitle, 1);
      if (!isHidden('br-source') && !loggingOnly) {
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(src, w * 0.04, h * 0.955);
      }
    }
    ctx.restore();
  }, { z: o.z ?? 1 });
}

// --------------------------------------------------------------------------------------- 3. bumpChart

/**
 * Animated Rank-Trajectory Ribbon Finale (`bumpChart`):
 * Draws smooth cubic-bezier rank ribbons sweeping left -> right from startYear to endYear,
 * revealing dramatic multi-decade rises and falls at a single glance, paired with a bold insight card.
 */
export function bumpChart(kit, o = {}) {
  const { w, h } = kit.size;
  const data = o.data;
  if (!data) throw new Error('kit.bumpChart needs data');
  const p = clamp01(o.p ?? 1);
  const sweep = easeOutCubic(clamp01(p / 0.58));
  const showEnd = easeOutCubic(clamp01((p - 0.5) / 0.25));
  const familyTitle = kit.fonts?.title ?? 'LXGW WenKai';
  const familyNum = kit.fonts?.seal ?? 'Barlow Semi Condensed';
  const lang = o.lang ?? kit.language ?? 'zh';
  const hideTexts = Boolean(globalThis.__scenedesk?.hideTexts);
  const loggingOnly = Array.isArray(globalThis.__scenedesk?.textLog) || Array.isArray(globalThis.__scenedesk?.assetLog);

  const years = data.years;
  const maxRankShow = o.maxRank ?? 12;
  const focusIds = o.focusIds ?? null; // optional subset of entity IDs to spotlight

  // Compute exact rank matrix for every anchor year
  const rankByYear = years.map((yr) => {
    const snap = snapshotAtYear(data, yr);
    const map = new Map();
    snap.forEach((r) => map.set(r.id, r.rank));
    return map;
  });

  const entities = focusIds
    ? data.entities.filter((e) => focusIds.includes(e.id))
    : data.entities.slice(0, maxRankShow);

  const x0 = w * 0.145;
  const x1 = w * 0.82;
  const y0 = h * 0.205;
  const y1 = h * 0.77;
  const xForIdx = (i) => x0 + ((x1 - x0) * i) / Math.max(1, years.length - 1);
  const yForRank = (rk) => y0 + ((y1 - y0) * Math.min(maxRankShow - 1, rk)) / Math.max(1, maxRankShow - 1);

  kit.raw((ctx) => {
    ctx.save();

    // Header
    const title = o.title ?? (lang === 'zh' ? '排名变迁轨迹全景' : 'Rank Trajectories');
    const sub = o.subtitle ?? '';
    const tS = Math.round(h * 0.044);
    ctx.font = fontString(tS, familyTitle, 700);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(title).width;
    logText(ctx, 'bc-title', title, w * 0.045, h * 0.048, tw, tS * 1.1, tS, 'title', '#f3f7fd', familyTitle, 1);
    if (!isHidden('bc-title') && !loggingOnly) {
      ctx.fillStyle = '#f3f7fd';
      ctx.fillText(title, w * 0.045, h * 0.068);
    }
    if (sub) {
      const sS = Math.round(h * 0.023);
      ctx.font = fontString(sS, familyTitle, 400);
      const sw = ctx.measureText(sub).width;
      logText(ctx, 'bc-sub', sub, w * 0.045, h * 0.108, sw, sS * 1.2, sS, 'label', '#94a3b8', familyTitle, 1);
      if (!isHidden('bc-sub') && !loggingOnly) {
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(sub, w * 0.045, h * 0.118);
      }
    }

    if (!loggingOnly) {
      // Vertical year guides + year ticks along top
      const yTickS = Math.round(h * 0.019);
      ctx.font = fontString(yTickS, familyNum, 600);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      years.forEach((yr, i) => {
        const vx = xForIdx(i);
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(vx, y0 - 12);
        ctx.lineTo(vx, y1 + 12);
        ctx.stroke();
        if (!hideTexts) {
          ctx.fillStyle = '#94a3b8';
          ctx.fillText(String(yr), vx, y0 - 18);
        }
      });

      // Clip ribbon draw horizontally by sweep progress
      const clipW = (x1 - x0 + 24) * sweep;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0 - 12, y0 - 28, clipW, y1 - y0 + 56);
      ctx.clip();

      for (const e of entities) {
        const col = e.color ?? '#38bdf8';
        const pts = years.map((_, i) => ({ x: xForIdx(i), y: yForRank(rankByYear[i].get(e.id) ?? maxRankShow - 1) }));
        const endRank = rankByYear[years.length - 1].get(e.id) ?? maxRankShow;
        const isHero = endRank < 4 || (rankByYear[0].get(e.id) ?? 99) < 3;

        // Dark obsidian casing stroke underneath so crossing ribbons separate with crisp 3D depth
        const tracePath = () => {
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length; i++) {
            const prev = pts[i - 1];
            const cur = pts[i];
            const mx = (prev.x + cur.x) / 2;
            ctx.bezierCurveTo(mx, prev.y, mx, cur.y, cur.x, cur.y);
          }
        };
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(5, 10, 20, 0.88)';
        ctx.lineWidth = (isHero ? 5.5 : 3.2) + 5;
        tracePath();
        ctx.stroke();

        // Luminous colored ribbon stroke
        ctx.strokeStyle = col;
        ctx.lineWidth = isHero ? 5.5 : 3.2;
        ctx.globalAlpha = isHero ? 0.96 : 0.62;
        tracePath();
        ctx.stroke();
        // Anchor dots
        for (const pt of pts) {
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, isHero ? 4.5 : 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();

      // Glowing live comet-head beads riding the leading frontier of every ribbon during the sweep!
      if (sweep > 0.02 && sweep < 0.995 && years.length >= 2) {
        const segF = sweep * (years.length - 1);
        const segI = Math.min(years.length - 2, Math.floor(segF));
        const segT = clamp01(segF - segI);
        for (const e of entities) {
          const col = e.color ?? '#38bdf8';
          const p0 = { x: xForIdx(segI), y: yForRank(rankByYear[segI].get(e.id) ?? maxRankShow - 1) };
          const p1 = { x: xForIdx(segI + 1), y: yForRank(rankByYear[segI + 1].get(e.id) ?? maxRankShow - 1) };
          const mx = (p0.x + p1.x) / 2;
          const head = evalCubic(p0.x, p0.y, mx, p0.y, mx, p1.y, p1.x, p1.y, segT);
          ctx.save();
          ctx.shadowColor = col;
          ctx.shadowBlur = 14;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(head.x, head.y, 4.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Start labels on left + End rank badges on right (de-overlapped cleanly by rank order)
      if (!hideTexts) {
        const labS = Math.round(h * 0.022);
        ctx.font = fontString(labS, familyTitle, 600);
        ctx.textBaseline = 'middle';
        const usedLeft = [];
        const usedRight = [];
        const placeY = (rawY, used, minGap = 30) => {
          let yy = rawY;
          for (const u of used) if (Math.abs(yy - u) < minGap) yy = u + minGap;
          used.push(yy);
          return yy;
        };

        const sortedStart = [...entities].sort((a, b) => (rankByYear[0].get(a.id) ?? 99) - (rankByYear[0].get(b.id) ?? 99));
        for (const e of sortedStart) {
          const r0 = rankByYear[0].get(e.id) ?? maxRankShow - 1;
          if (r0 >= maxRankShow) continue;
          const yy = placeY(yForRank(r0), usedLeft, 28);
          ctx.textAlign = 'right';
          ctx.fillStyle = e.color ?? '#e2e8f0';
          ctx.fillText(`#${r0 + 1} ${e.name}`, x0 - 16, yy);
        }

        const sortedEnd = [...entities].sort((a, b) => (rankByYear[years.length - 1].get(a.id) ?? 99) - (rankByYear[years.length - 1].get(b.id) ?? 99));
        const slideX = (1 - showEnd) * 18;
        ctx.save();
        ctx.globalAlpha = showEnd;
        for (const e of sortedEnd) {
          const r0 = rankByYear[0].get(e.id) ?? maxRankShow - 1;
          const r1 = rankByYear[years.length - 1].get(e.id) ?? maxRankShow - 1;
          const yy = placeY(yForRank(r1), usedRight, 30);
          const delta = r0 - r1;
          ctx.textAlign = 'left';
          ctx.font = fontString(labS, familyTitle, 600);
          ctx.fillStyle = '#ffffff';
          const lbl = `#${r1 + 1} ${e.name}`;
          ctx.fillText(lbl, x1 + 16 + slideX, yy);
          const nw = ctx.measureText(`${lbl} `).width;
          const badgeX = x1 + 16 + slideX + nw + 8;
          if (delta !== 0) {
            const dCol = delta > 0 ? '#34d399' : '#fb7185';
            drawDeltaTriangle(ctx, badgeX + 4, yy, delta > 0, dCol);
            ctx.font = fontString(Math.round(h * 0.02), familyNum, 700);
            ctx.fillStyle = dCol;
            ctx.fillText(String(Math.abs(delta)), badgeX + 14, yy + 1);
          } else {
            ctx.font = fontString(Math.round(h * 0.02), familyNum, 600);
            ctx.fillStyle = '#94a3b8';
            ctx.fillText('=', badgeX, yy + 1);
          }
        }
        ctx.restore();
      }
    }

    // Bottom Closing Insight Card + Source
    const insight = o.insight ?? '';
    if (insight) {
      const iy = h * 0.865;
      const iS = Math.round(h * 0.03);
      ctx.font = fontString(iS, familyTitle, 700);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const iw = ctx.measureText(insight).width + 64;
      if (!loggingOnly) {
        ctx.save();
        ctx.globalAlpha = 0.6 + 0.4 * showEnd;
        roundRectPath(ctx, w / 2 - iw / 2, iy - 28, iw, 56, 14);
        ctx.fillStyle = 'rgba(12, 21, 38, 0.94)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }
      logText(ctx, 'bc-insight', insight, w / 2 - iw / 2 + 24, iy - iS * 0.6, iw - 48, iS * 1.2, iS, 'title', '#f8fafc', familyTitle, 1);
      if (!isHidden('bc-insight') && !loggingOnly) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(insight, w / 2, iy + 1);
      }
    }

    const src = o.source ?? data.source ?? '';
    if (src) {
      const sS = Math.round(h * 0.018);
      ctx.font = fontString(sS, familyTitle, 400);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const sw = ctx.measureText(src).width;
      logText(ctx, 'bc-source', src, w / 2 - sw / 2, h * 0.952 - sS * 0.6, sw, sS * 1.2, sS, 'label', '#94a3b8', familyTitle, 1);
      if (!isHidden('bc-source') && !loggingOnly) {
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(src, w / 2, h * 0.952);
      }
    }
    ctx.restore();
  }, { z: o.z ?? 1 });
}

// --------------------------------------------------------------------------------------- 4. bubbleDrift

/**
 * 2D Quadrant Bubble Drift (`bubbleDrift`): a scatter that moves through time:
 * Plots entities with { xValues, yValues, sizeValues, color, name } gliding over time with glowing trails.
 */
export function bubbleDrift(kit, o = {}) {
  const { w, h } = kit.size;
  const data = o.data;
  if (!data) throw new Error('kit.bubbleDrift needs data');
  const year = o.year ?? data.years[0];
  const familyTitle = kit.fonts?.title ?? 'LXGW WenKai';
  const familyNum = kit.fonts?.seal ?? 'Barlow Semi Condensed';
  const lang = o.lang ?? kit.language ?? 'zh';
  const hideTexts = Boolean(globalThis.__scenedesk?.hideTexts);
  const loggingOnly = Array.isArray(globalThis.__scenedesk?.textLog) || Array.isArray(globalThis.__scenedesk?.assetLog);

  const px0 = w * 0.1;
  const px1 = w * 0.92;
  const py0 = h * 0.18;
  const py1 = h * 0.86;
  const [xMin, xMax] = o.xDomain ?? [0, 100];
  const [yMin, yMax] = o.yDomain ?? [0, 100];
  const maxR = o.maxRadius ?? Math.min(w, h) * 0.068;
  const mapX = (v) => px0 + clamp01((v - xMin) / Math.max(1e-6, xMax - xMin)) * (px1 - px0);
  const mapY = (v) => py1 - clamp01((v - yMin) / Math.max(1e-6, yMax - yMin)) * (py1 - py0);

  kit.raw((ctx) => {
    ctx.save();
    const title = o.title ?? data.title ?? '';
    const tS = Math.round(h * 0.042);
    ctx.font = fontString(tS, familyTitle, 700);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(title).width;
    logText(ctx, 'bd-title', title, w * 0.05, h * 0.052, tw, tS * 1.1, tS, 'title', '#f3f7fd', familyTitle, 1);
    if (!isHidden('bd-title') && !loggingOnly) {
      ctx.fillStyle = '#f3f7fd';
      ctx.fillText(title, w * 0.05, h * 0.072);
    }

    if (!loggingOnly) {
      // Quadrant gridlines
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(px0, py0, px1 - px0, py1 - py0);
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo((px0 + px1) / 2, py0);
      ctx.lineTo((px0 + px1) / 2, py1);
      ctx.moveTo(px0, (py0 + py1) / 2);
      ctx.lineTo(px1, (py0 + py1) / 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Watermark year
      if (!hideTexts) {
        ctx.font = fontString(Math.round(h * 0.14), familyNum, 700);
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(226, 232, 240, 0.16)';
        ctx.fillText(String(Math.round(year)), px1 - 24, py1 - 68);
      }

      // Trails & bubbles
      for (const e of data.entities ?? []) {
        const col = e.color ?? '#38bdf8';
        const [r, g, b] = hexRgb(col);
        const cx = mapX(valueAtYear(data.years, e.xValues, year, 'linear'));
        const cy = mapY(valueAtYear(data.years, e.yValues, year, 'linear'));
        const sv = valueAtYear(data.years, e.sizeValues ?? e.values, year, 'linear');
        const rad = Math.max(10, Math.sqrt(clamp01(sv / (o.maxSize ?? 100))) * maxR);

        // Motion trail over trailing 6 years
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.35)`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let k = 6; k >= 0; k--) {
          const sy = Math.max(data.years[0], year - k * 1.2);
          const tx = mapX(valueAtYear(data.years, e.xValues, sy, 'linear'));
          const ty = mapY(valueAtYear(data.years, e.yValues, sy, 'linear'));
          if (k === 6) ctx.moveTo(tx, ty);
          else ctx.lineTo(tx, ty);
        }
        ctx.stroke();

        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.72)`;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (!hideTexts) {
          ctx.font = fontString(Math.round(h * 0.022), familyTitle, 600);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#ffffff';
          ctx.fillText(e.name, cx, cy - rad - 14);
        }
      }
    }
    ctx.restore();
  }, { z: o.z ?? 1 });
}

// --------------------------------------------------------------------------------------- 5. streamShare

/**
 * Animated 100% Market-Share / Composition Stream Flow (`streamShare`):
 * Sweeps smoothly across time showing how each category's percentage share expands or contracts.
 */
export function streamShare(kit, o = {}) {
  const { w, h } = kit.size;
  const data = o.data;
  if (!data) throw new Error('kit.streamShare needs data');
  const p = clamp01(o.p ?? 1);
  const familyTitle = kit.fonts?.title ?? 'LXGW WenKai';
  const familyNum = kit.fonts?.seal ?? 'Barlow Semi Condensed';
  const lang = o.lang ?? kit.language ?? 'zh';
  const hideTexts = Boolean(globalThis.__scenedesk?.hideTexts);
  const loggingOnly = Array.isArray(globalThis.__scenedesk?.textLog) || Array.isArray(globalThis.__scenedesk?.assetLog);

  const px0 = w * 0.08;
  const px1 = w * 0.84;
  const py0 = h * 0.2;
  const py1 = h * 0.85;
  const years = data.years;
  const minY = years[0];
  const maxY = years[years.length - 1];
  const curY = minY + (maxY - minY) * p;
  const steps = 64;

  kit.raw((ctx) => {
    ctx.save();
    const title = o.title ?? data.title ?? '';
    const tS = Math.round(h * 0.042);
    ctx.font = fontString(tS, familyTitle, 700);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(title).width;
    logText(ctx, 'ss-title', title, w * 0.06, h * 0.052, tw, tS * 1.1, tS, 'title', '#f3f7fd', familyTitle, 1);
    if (!isHidden('ss-title') && !loggingOnly) {
      ctx.fillStyle = '#f3f7fd';
      ctx.fillText(title, w * 0.06, h * 0.072);
    }

    if (!loggingOnly && p > 0.01) {
      const ents = data.entities ?? [];
      const curX = px0 + (px1 - px0) * p;
      const samples = Math.max(4, Math.round(steps * p));
      const xs = [];
      const stacked = ents.map(() => []);
      for (let s = 0; s <= samples; s++) {
        const sy = minY + ((curY - minY) * s) / samples;
        xs.push(px0 + ((px1 - px0) * (sy - minY)) / Math.max(1e-6, maxY - minY));
        const vals = ents.map((e) => Math.max(0, valueAtYear(years, e.values, sy, 'linear')));
        const sum = Math.max(1e-6, vals.reduce((a, b) => a + b, 0));
        let cum = 0;
        for (let i = 0; i < ents.length; i++) {
          const yBot = py1 - cum * (py1 - py0);
          cum += vals[i] / sum;
          const yTop = py1 - cum * (py1 - py0);
          stacked[i].push([yBot, yTop, (vals[i] / sum) * 100]);
        }
      }

      for (let i = 0; i < ents.length; i++) {
        const col = ents[i].color ?? '#38bdf8';
        const [r, g, b] = hexRgb(col);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.78)`;
        ctx.beginPath();
        ctx.moveTo(xs[0], stacked[i][0][0]);
        for (let s = 1; s < xs.length; s++) ctx.lineTo(xs[s], stacked[i][s][0]);
        for (let s = xs.length - 1; s >= 0; s--) ctx.lineTo(xs[s], stacked[i][s][1]);
        ctx.closePath();
        ctx.fill();

        // Live right-edge share readout
        if (!hideTexts) {
          const last = stacked[i][stacked[i].length - 1];
          const midY = (last[0] + last[1]) / 2;
          if (Math.abs(last[0] - last[1]) > 22) {
            ctx.font = fontString(Math.round(h * 0.022), familyTitle, 600);
            ctx.textAlign = 'left';
            ctx.fillStyle = col;
            ctx.fillText(`${ents[i].name} ${last[2].toFixed(1)}%`, curX + 14, midY);
          }
        }
      }

      // Live frontier cursor
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(curX, py0);
      ctx.lineTo(curX, py1);
      ctx.stroke();

      if (!hideTexts) {
        ctx.font = fontString(Math.round(h * 0.024), familyNum, 700);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(String(Math.round(curY)), curX, py1 + 26);
      }
    }
    ctx.restore();
  }, { z: o.z ?? 1 });
}
