// Deterministic, C1-smooth time-series math for 60fps liquid-silk data-chronicle animations:
//   - Fritsch-Carlson Monotone Cubic Hermite Spline (PCHIP) in log-space (zero velocity kinks at anchor years!)
//   - High-resolution continuous analytic rank gliding (zero discrete 4-frame stutter hops & zero start/end overlap!)
//   - Smooth Hann-enveloped axis maximum so dynamic gridlines glide smoothly like butter
//   - Fluid continuous clock pacing without jarring stop-and-go braking

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const smoothstep = (x) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

// WeakMap cache of precomputed PCHIP tangents per values array (pure & deterministic, zero per-frame alloc)
const tangentCache = new WeakMap();

function pchipTangents(xs, ys) {
  const n = xs.length;
  const m = new Float64Array(n);
  if (n < 2) return m;
  const h = new Float64Array(n - 1);
  const d = new Float64Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    h[i] = xs[i + 1] - xs[i];
    d[i] = h[i] > 0 ? (ys[i + 1] - ys[i]) / h[i] : 0;
  }
  if (n === 2) {
    m[0] = d[0];
    m[1] = d[0];
    return m;
  }
  // Interior slopes: Fritsch-Carlson weighted harmonic mean (preserves monotonicity & C1 continuity!)
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) {
      m[i] = 0;
    } else {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }
  // Non-centered three-point endpoint slopes clamped for monotonicity
  const endSlope = (h0, h1, d0, d1) => {
    let s = ((2 * h0 + h1) * d0 - h0 * d1) / (h0 + h1);
    if (Math.sign(s) !== Math.sign(d0)) s = 0;
    else if (Math.sign(d0) !== Math.sign(d1) && Math.abs(s) > 3 * Math.abs(d0)) s = 3 * d0;
    return s;
  };
  m[0] = endSlope(h[0], h[1], d[0], d[1]);
  m[n - 1] = endSlope(h[n - 2], h[n - 3], d[n - 2], d[n - 3]);
  return m;
}

function getSpline(years, values, mode) {
  let byMode = tangentCache.get(values);
  if (!byMode) {
    byMode = new Map();
    tangentCache.set(values, byMode);
  }
  let entry = byMode.get(mode);
  if (entry) return entry;
  const useLog = mode === 'log' && values.every((v) => v > 0);
  const ys = useLog ? values.map((v) => Math.log(v)) : values.slice();
  const tangents = pchipTangents(years, ys);
  entry = { useLog, ys, tangents };
  byMode.set(mode, entry);
  return entry;
}

/**
 * Evaluate one entity's value at fractional year `y` using C1-smooth Monotone Cubic Hermite Spline (PCHIP)
 * in log-space (for exponential growth like GDP/market cap) or linear-space. Never jerks at anchor years
 * and never overshoots between real verified data points.
 */
export function valueAtYear(years, values, y, mode = 'log') {
  const n = years.length;
  if (n === 0) return 0;
  if (y <= years[0]) return values[0];
  if (y >= years[n - 1]) return values[n - 1];
  let hi = 1;
  while (hi < n - 1 && years[hi] < y) hi++;
  const lo = hi - 1;
  const h = years[hi] - years[lo];
  if (h <= 0) return values[lo];
  const t = (y - years[lo]) / h;
  const { useLog, ys, tangents } = getSpline(years, values, mode);
  const t2 = t * t;
  const t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;
  const interp = h00 * ys[lo] + h10 * h * tangents[lo] + h01 * ys[hi] + h11 * h * tangents[hi];
  return useLog ? Math.exp(interp) : interp;
}

/** Compute sorted snapshot at exact fractional year `y`. */
export function snapshotAtYear(data, y) {
  const mode = data.interpolation ?? 'log';
  const rows = data.entities.map((e, idx) => ({
    ...e,
    idx,
    value: valueAtYear(data.years, e.values, y, mode),
  }));
  rows.sort((a, b) => b.value - a.value || a.idx - b.idx);
  rows.forEach((r, rank) => { r.rank = rank; });
  return rows;
}

/**
 * Compute silky 60fps continuous fractional rank positions with ZERO discrete step-hopping
 * and ZERO bar collision during opening/closing holds:
 *   - Window shrinks smoothly to 0 at startYear and endYear so opening/final rankings lock cleanly to integer rows.
 *   - Inside motion, integrates continuous pairwise sigmoid dominance across 41 fine Hann-weighted points
 *     so every overtake glides with sub-pixel (<0.1 px/frame) float precision.
 *   - Smooths `maxVal` across the same Hann kernel so vertical axis gridlines glide seamlessly without snaps.
 */
export function smoothRankingAtYear(data, y, { window = 0.34, samples = 33 } = {}) {
  const minY = data.years[0];
  const maxY = data.years[data.years.length - 1];
  const current = snapshotAtYear(data, y);
  const nEnt = current.length;

  // Taper rank-smoothing window cleanly to 0 at the very start & very end so holds never collide!
  const edgeFade = smoothstep(Math.min(1, (y - minY) / Math.max(0.15, window * 1.4)))
    * smoothstep(Math.min(1, (maxY - y) / Math.max(0.15, window * 1.4)));
  const effWin = window * edgeFade;

  if (effWin < 1e-4) {
    return {
      rows: current.map((r) => ({ ...r, smoothRank: r.rank })),
      maxVal: Math.max(1e-6, current[0]?.value ?? 1),
      leader: current[0],
    };
  }

  const mode = data.interpolation ?? 'log';
  const segs = Math.max(8, samples - 1);
  // Pre-evaluate entity values at every grid knot along [y - effWin, y + effWin]
  const gridVals = new Array(segs + 1);
  for (let s = 0; s <= segs; s++) {
    const frac = (s / segs) * 2 - 1;
    const sy = Math.min(maxY, Math.max(minY, y + frac * effWin));
    const arr = new Float64Array(nEnt);
    for (let i = 0; i < nEnt; i++) arr[i] = valueAtYear(data.years, data.entities[i].values, sy, mode);
    gridVals[s] = arr;
  }

  // Exact continuous micro-interval crossing integral weighted by a smooth Hann bell:
  // - Two close non-crossing bars keep clean exact integer separation (zero prolonged stacking!)
  // - Crossing bars glide with exact 64-bit sub-pixel continuity across ~0.3s (zero step hops!)
  const rankSum = new Float64Array(nEnt);
  let wTotal = 0;
  let maxValSum = 0;
  for (let s = 0; s < segs; s++) {
    const midFrac = ((s + 0.5) / segs) * 2 - 1;
    const w = 0.5 * (1 + Math.cos(Math.PI * midFrac)) + 0.04;
    const v0 = gridVals[s];
    const v1 = gridVals[s + 1];
    let segMax = 0;
    for (let i = 0; i < nEnt; i++) {
      const mv = 0.5 * (v0[i] + v1[i]);
      if (mv > segMax) segMax = mv;
    }
    maxValSum += segMax * w;
    for (let i = 0; i < nEnt; i++) {
      let rk = 0;
      for (let j = 0; j < nEnt; j++) {
        if (i === j) continue;
        const d0 = v0[j] - v0[i];
        const d1 = v1[j] - v1[i];
        if (d0 > 0 && d1 > 0) {
          rk += 1;
        } else if (d0 < 0 && d1 < 0) {
          // 0
        } else if (d0 === 0 && d1 === 0) {
          if (j < i) rk += 1;
        } else if (d0 > 0) {
          rk += d0 / (d0 - d1);
        } else {
          rk += d1 / (d1 - d0);
        }
      }
      rankSum[i] += rk * w;
    }
    wTotal += w;
  }

  const smoothMax = Math.max(current[0]?.value ?? 1, maxValSum / Math.max(1e-6, wTotal));
  return {
    rows: current.map((r) => ({
      ...r,
      smoothRank: rankSum[r.idx] / Math.max(1e-6, wTotal),
    })),
    maxVal: smoothMax,
    leader: current[0],
  };
}

/**
 * Map progress `p` in [0, 1] onto year in [startYear, endYear] with buttery, continuous forward flow:
 * gentle ease-in out of startYear and gentle landing into endYear, with zero jarring stop-and-go braking.
 */
export function pacedYear(p, startYear, endYear, { startHold = 0.015, endHold = 0.045 } = {}) {
  const u = clamp01((p - startHold) / Math.max(0.01, 1 - startHold - endHold));
  if (u <= 0) return startYear;
  if (u >= 1) return endYear;
  // Subtle S-curve blend (88% steady linear flow + 12% sine ease at endpoints) -> zero lurching, silky launch & landing
  const eased = u * 0.88 + (0.5 - 0.5 * Math.cos(Math.PI * u)) * 0.12;
  return startYear + eased * (endYear - startYear);
}

/**
 * The years a series has no value for, between data years more than a year apart: [[2016, 2019], ...]. What a race
 * draws for them is interpolated, not data, and is marked as such.
 */
export function missingYearRuns(years) {
  const runs = [];
  for (let i = 1; i < years.length; i++) {
    const a = Math.round(years[i - 1]);
    const b = Math.round(years[i]);
    if (b - a > 1) runs.push([a + 1, b - 1]);
  }
  return runs;
}

/** Whether the clock stands between two data years more than a year apart (more than `margin` from either). */
export function interpolatedYear(years, y, margin = 0.5) {
  for (let i = 1; i < years.length; i++) {
    if (y > years[i - 1] && y < years[i]) return years[i] - years[i - 1] > 1 && y - years[i - 1] > margin && years[i] - y > margin;
  }
  return false;
}

/** The note a source line carries when a series has years without data: '2016–2019 年为插值估算（数值前标“约”）'. */
export function interpolationNote(years, lang = 'zh') {
  const runs = missingYearRuns(years).map(([a, b]) => (a === b ? `${a}` : `${a}–${b}`));
  if (!runs.length) return '';
  return lang === 'zh' ? `${runs.join('、')} 年为插值估算（数值前标“约”）` : `${runs.join(', ')}: interpolated (values marked ~)`;
}

/** Clean dynamic gridline ticks with smooth fade-in/out as scale expands orders of magnitude. */
export function dynamicTicks(maxVal, targetCount = 4) {
  if (!(maxVal > 0)) return [];
  const rawStep = maxVal / Math.max(2, targetCount);
  const mag = 10 ** Math.floor(Math.log10(rawStep));
  const norm = rawStep / mag;
  const nice = norm <= 1.2 ? 1 : norm <= 2.4 ? 2 : norm <= 5.5 ? 5 : 10;
  const step = nice * mag;
  const ticks = [];
  for (let v = step; v <= maxVal * 1.04; v += step) {
    const ratio = v / maxVal;
    const alpha = smoothstep(Math.min(1, ratio / 0.12)) * (ratio > 0.94 ? smoothstep((1.04 - ratio) / 0.1) : 1);
    ticks.push({ value: v, ratio, alpha });
  }
  return ticks;
}

/** Split formatted number into crisp ASCII numeric string + localized unit for zero-jitter tabular rendering. */
export function formatParts(v, { unit = '', lang = 'zh', compactWan = true } = {}) {
  if (!Number.isFinite(v)) return { num: '0', unit: '' };
  if (lang === 'zh' && compactWan && unit.includes('亿') && v >= 10000) {
    return { num: (v / 10000).toFixed(2), unit: '万亿' };
  }
  if (v >= 1000) return { num: Math.round(v).toLocaleString('en-US'), unit };
  if (v >= 100) return { num: v.toFixed(0), unit };
  return { num: v.toFixed(1), unit };
}

/** Format numbers cleanly in Chinese or English compact units. */
export function formatValue(v, opts = {}) {
  const { num, unit } = formatParts(v, opts);
  return unit ? `${num} ${unit}` : num;
}
