// Atmosphere: weather and air drawn by code on the camera's depth layers (§6.14). Pure; runs in Node and in
// the page.
//
// A shot's `atmosphere` is a list of
//   { kind, layers: [z…], keys: [{ at, density 0–1, wind (scene units a second), why }], seed?, item?, source? }
// kind: snow | rain | petals (item 'petal' | 'leaf') | mist | smoke (source { x, y }) | dust
//
// Every particle's path is a closed-form function of the shot's clock and its own keyed numbers, so any frame
// renders on its own. Positions wrap only outside the frame and its margin, so nothing appears or vanishes in
// view; a change of density fades particles rather than adding them. Near layers (z < 1) are drawn larger and
// move faster, through the camera's projection, and hold at most a quarter of a shot's particles.
import { resolveAnchor } from './anchors.js';
import { project } from './camera.js';
import { rngSeeded } from './random.js';
import { evalKeys, resolveKeys, validateKeys } from './tracks.js';

export const KINDS = ['snow', 'rain', 'petals', 'mist', 'smoke', 'dust'];

/** How many particles each kind has at density 1 (my call), within the shot budget of 2,000. */
export const COUNTS = { snow: 520, rain: 760, petals: 90, mist: 9, smoke: 70, dust: 140 };
export const BUDGET = 2000;
export const NEAR_SHARE = 0.25;

const MARGIN = 0.12; // of the frame's larger side, beyond each edge, where particles wrap

const seedOf = (spec, shotId) => (spec.seed ?? 0) + 7919 * hashText(`${shotId}/${spec.kind}`);
function hashText(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0) % 100003;
}

/** Check one atmosphere entry of a shot, naming the shot. */
export function checkAtmosphere(spec, shotId, timeline) {
  if (!spec || typeof spec !== 'object') throw new Error(`shot ${shotId}: an atmosphere entry must be an object`);
  if (!KINDS.includes(spec.kind)) throw new Error(`shot ${shotId}: unknown atmosphere '${spec.kind}' (${KINDS.join(', ')})`);
  if (!Array.isArray(spec.layers) || spec.layers.length === 0 || !spec.layers.every((z) => z > 0)) {
    throw new Error(`shot ${shotId}: atmosphere ${spec.kind} needs layers, a list of depths z > 0`);
  }
  if (!Array.isArray(spec.keys) || spec.keys.length === 0) {
    throw new Error(`shot ${shotId}: atmosphere ${spec.kind} needs keys [{ at, density, wind, why }]`);
  }
  validateKeys(spec.keys, 'atmosphere', shotId, timeline);
  for (const key of spec.keys) {
    if (key.density !== undefined && !(key.density >= 0 && key.density <= 1)) {
      throw new Error(`shot ${shotId}: atmosphere ${spec.kind} density is 0 to 1`);
    }
  }
  if (spec.kind === 'smoke' && !(spec.source && Number.isFinite(spec.source.x) && Number.isFinite(spec.source.y))) {
    throw new Error(`shot ${shotId}: smoke needs a source { x, y }`);
  }
}

// Which layer particle i is on: near layers (z < 1) get at most a quarter of the particles.
function layerOf(layers, i, count) {
  const near = layers.filter((z) => z < 1);
  const far = layers.filter((z) => z >= 1);
  if (near.length === 0) return far[i % far.length];
  if (far.length === 0) return near[i % near.length];
  const nearCount = Math.floor(count * NEAR_SHARE);
  return i < nearCount ? near[i % near.length] : far[(i - nearCount) % far.length];
}

const wrap = (v, lo, hi) => {
  const span = hi - lo;
  return lo + ((((v - lo) % span) + span) % span);
};
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// The keyed values of one entry at a time, and how far its wind has carried the air by then (scene units).
const windTables = new WeakMap();
function stateAt(spec, clock, ctx) {
  if (!ctx) {
    // no film context (Node tests, previews): keys are on the clock itself, and the wind is taken as steady
    const v = evalKeys(spec.keys, clock, { lines: [], duration: Infinity });
    return { density: v.density ?? 0, wind: v.wind ?? 0, drift: (v.wind ?? 0) * clock };
  }
  const v = evalKeys(spec.keys, ctx.t, ctx.timeline);
  // drift = ∫ wind · d(clock), tabulated at fixed film-time steps from the shot's start
  let table = windTables.get(spec);
  if (!table || table.timeline !== ctx.timeline || table.start !== ctx.shot.start) {
    table = { timeline: ctx.timeline, start: ctx.shot.start, resolved: resolveKeys(spec.keys, ctx.timeline), sums: [0], clocks: [0] };
    windTables.set(spec, table);
  }
  const STEP = 1 / 96;
  const n = Math.max(0, Math.floor((ctx.t - table.start) / STEP));
  for (let i = table.sums.length; i <= n; i++) {
    const t1 = table.start + i * STEP;
    const c1 = ctx.clockAt(t1);
    const wind = evalKeys(table.resolved, t1 - STEP / 2, ctx.timeline).wind ?? 0;
    table.sums.push(table.sums[i - 1] + wind * (c1 - table.clocks[i - 1]));
    table.clocks.push(c1);
  }
  const rest = clock - (table.clocks[n] ?? 0);
  return { density: v.density ?? 0, wind: v.wind ?? 0, drift: (table.sums[n] ?? 0) + (v.wind ?? 0) * rest };
}

/**
 * The particles of a shot's atmosphere at a clock time, in frame pixels.
 * @param {object[]} specs the shot's atmosphere list
 * @param {number} clock the shot's clock
 * @param {{ size: { w: number, h: number }, camera?: object, pools?: object[] }} view
 * @param {string} [shotId]
 * @param {object} [timeline]
 * @param {object} [shot] the resolved shot (start, time keys): with it, keys follow film time and the wind is
 *   integrated over the shot's clock
 * @returns {{ kind, z, x, y, size, angle, alpha, item?, len? }[]}
 */
export function airAt(specs, clock, view, shotId = 'shot', timeline, shot) {
  if (!specs || specs.length === 0) return [];
  const { w, h } = view.size;
  const camera = view.camera ?? { x: 0, y: 0, push: 0 };
  const m = MARGIN * Math.max(w, h);
  const ctx = shot && timeline
    ? {
        t: shot.start + 0, // replaced below
        timeline,
        shot,
        clockAt: (t) => (shot.clockAt ? shot.clockAt(t) : t - shot.start),
      }
    : null;
  if (ctx) ctx.t = view.t ?? shot.start + clock;
  const out = [];
  let budget = BUDGET;
  for (const spec of specs) {
    const state = stateAt(spec, clock, ctx);
    const { density } = state;
    const count = Math.min(COUNTS[spec.kind], budget);
    budget -= count;
    const seed = seedOf(spec, shotId);
    for (let i = 0; i < count; i++) {
      const r = rngSeeded(seed, spec.kind, i);
      const threshold = r.next();
      const alphaDensity = smooth(threshold - 0.04, threshold + 0.04, density);
      if (alphaDensity <= 0) continue;
      const z = layerOf(spec.layers, i, count);
      const { scale, dx, dy } = project(z, camera);
      const p = particle(spec, r, clock, state, { w, h, m });
      if (!p) continue;
      // layer space → frame, then wrap outside the frame and its margin
      let x = w / 2 + (p.x - w / 2) * scale + dx;
      let y = h / 2 + (p.y - h / 2) * scale + dy;
      if (p.wrap !== false) {
        x = wrap(x, -m, w + m);
        y = wrap(y, -m, h + m);
      }
      let alpha = p.alpha * alphaDensity;
      if (spec.kind === 'dust') alpha *= poolLight(x, y, view.pools ?? [], camera, view.size);
      if (alpha <= 0.002) continue;
      out.push({ kind: spec.kind, z, x, y, size: p.size * scale, angle: p.angle ?? 0, alpha, item: p.item, len: p.len ? p.len * scale : undefined, i });
    }
  }
  return out;
}

// How lit a point is by the light's pools (pools sit on the subject plane): 0 outside them.
function poolLight(x, y, pools, camera, size) {
  let lit = 0;
  for (const pool of pools) {
    const c = project(1, camera);
    const px = size.w / 2 + (pool.x - size.w / 2) * c.scale + c.dx;
    const py = size.h / 2 + (pool.y - size.h / 2) * c.scale + c.dy;
    const d = Math.hypot(x - px, y - py) / (pool.r * c.scale);
    lit = Math.max(lit, d >= 1 ? 0 : (1 - d * d) ** 2);
  }
  return lit;
}

// One particle's path in layer space, before projection.
function particle(spec, r, c, { drift, wind }, { w, h, m }) {
  const x0 = r.range(-m, w + m);
  const y0 = r.range(-m, h + m);
  switch (spec.kind) {
    case 'snow': {
      const fall = r.range(28, 70);
      const sway = r.range(6, 22);
      const freq = r.range(0.15, 0.45);
      const phase = r.range(0, Math.PI * 2);
      return {
        x: x0 + drift * r.range(0.8, 1.2) + sway * Math.sin(phase + c * freq * Math.PI * 2),
        y: y0 + fall * c,
        size: r.range(2.2, 5.5),
        alpha: r.range(0.55, 0.95),
      };
    }
    case 'rain': {
      const fall = r.range(900, 1400);
      const len = r.range(22, 46);
      return {
        x: x0 + drift,
        y: y0 + fall * c,
        size: r.range(0.9, 1.7),
        len,
        angle: Math.atan2(wind, fall), // streaks lean with the wind
        alpha: r.range(0.25, 0.55),
      };
    }
    case 'petals': {
      const fall = r.range(22, 48);
      const sway = r.range(18, 46);
      const freq = r.range(0.08, 0.22);
      const spin = r.range(-1.4, 1.4);
      const phase = r.range(0, Math.PI * 2);
      return {
        x: x0 + drift * r.range(0.9, 1.3) + sway * Math.sin(phase + c * freq * Math.PI * 2),
        y: y0 + fall * c + 6 * Math.sin(phase * 1.7 + c * 1.3),
        size: r.range(7, 14),
        angle: phase + spin * c,
        item: spec.item ?? 'petal',
        alpha: r.range(0.65, 0.95),
      };
    }
    case 'mist': {
      // broad bands that drift and breathe; each is drawn as a soft pale wash
      return {
        x: x0 + drift * r.range(0.6, 1.1),
        y: r.range(h * 0.25, h * 0.95) + 12 * Math.sin(r.range(0, 6.28) + c * 0.07),
        size: r.range(w * 0.35, w * 0.8),
        alpha: r.range(0.35, 0.7) * (0.8 + 0.2 * Math.sin(r.range(0, 6.28) + c * 0.11)),
      };
    }
    case 'smoke': {
      const life = r.range(5, 9);
      const born = r.range(0, life);
      const age = (((c + born) % life) + life) % life;
      const k = age / life;
      const src = spec.source;
      const curl = r.range(10, 28) * Math.sin(r.range(0, 6.28) + age * r.range(0.6, 1.4));
      return {
        x: src.x + curl * k * 3 + drift * k * 0.35,
        y: src.y - age * r.range(26, 44),
        size: 8 + k * r.range(40, 80),
        alpha: Math.sin(Math.PI * k) * r.range(0.25, 0.45),
        wrap: false,
      };
    }
    case 'dust': {
      const sway = r.range(4, 14);
      const phase = r.range(0, 6.28);
      return {
        x: x0 + drift * 0.3 + sway * Math.sin(phase + c * 0.21),
        y: y0 + sway * Math.cos(phase * 1.3 + c * 0.17) - c * r.range(1, 5),
        size: r.range(1.2, 2.8),
        alpha: r.range(0.4, 0.9),
      };
    }
    default:
      return null;
  }
}

/** Whether a list of particles keeps the budgets: at most 2,000, and at most a quarter on near layers. */
export function withinBudgets(particles) {
  const near = particles.filter((p) => p.z < 1).length;
  return particles.length <= BUDGET && near <= Math.ceil(particles.length * NEAR_SHARE) + 1;
}

export { resolveAnchor };
