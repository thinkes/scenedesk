// What the shots share: the frontier (far ranges, the wall on its ridge, the near ground), the old man's home,
// the people, and film-time anchors for marks that must move while a shot's clock is frozen.
import { resolveAnchor } from '/@scenedesk/engine/runtime/anchors.js';

let timeline = null;
/** film.js hands the timeline over once, before the film is defined. */
export function useTimeline(tl) {
  timeline = tl;
}
/** The film time of an anchor. */
export const at = (anchor) => resolveAnchor(anchor, timeline);
const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
/** 0 → 1 between two anchors in film time (unlike f.between, it runs on through a freeze). */
export const filmSpan = (f, a, b) => clamp01((f.t - at(a)) / Math.max(1e-6, at(b) - at(a)));
/** Smooth 0 → 1. */
export const ease = (x) => x * x * (3 - 2 * x);

/**
 * The frontier, as far as the eye goes: indigo ranges, the wall with its towers on the middle ridge, and the near
 * ground. `season` changes only the near ground's grass.
 */
export function frontier(f, { wall = true, grass = true, near = true } = {}) {
  const k = f.kit;
  const { w, h } = k.size;
  k.mountains({ key: 'far', x: w * 0.55, y: h * 0.6, w: w * 2.1, h: h * 0.34, z: 3.2, tone: 0.5, peaks: 6, color: k.tokens.indigo });
  k.mountains({ key: 'ridge', x: w * 0.72, y: h * 0.7, w: w * 1.5, h: h * 0.2, z: 2.2, tone: 0.62, peaks: 3, cun: 0.8 });
  if (wall) k.wall({ key: 'wall', x: w * 0.76, y: h * 0.67, w: w * 0.66, h: h * 0.2, towers: 3, z: 2.2, tone: 0.85 });
  if (near) k.mountains({ key: 'near', x: w * 0.12, y: h * 1.04, w: w * 0.9, h: h * 0.22, z: 1.25, tone: 0.8, peaks: 2, cun: 1.1 });
  if (grass) k.grass({ key: 'grass-near', x: w * 0.55, y: h * 0.985, w: w * 1.3, h: h * 0.05, n: 70, t: f.lt, sway: 0.6, z: 0.95 });
}

/** A soft wash of ground under figures that stand on bare paper, so they do not float. */
export function groundUnder(f, { x, y, w, key }) {
  f.kit.wash({ x: x - w / 2, y: y - w * 0.035, w, h: w * 0.07, shape: 'ellipse', alpha: 0.16, soft: w * 0.04, key });
}

/**
 * A grey or indigo wash over the sky, behind everything: in ink painting, snow and the moon show only against a
 * washed sky. It lies at depth 3.4, where the style's haze keeps less than half of it, hence the strong alpha.
 */
export function skyWash(f, { color, alpha = 0.3, depth = 0.75, key = 'sky' } = {}) {
  const k = f.kit;
  const { w, h } = k.size;
  k.wash({ x: -w * 0.2, y: -h * 0.2, w: w * 1.4, h: h * (depth + 0.2), color: color ?? k.tokens.ink3, alpha, fade: 'down', soft: 30, z: 3.4, key });
}

/** The old man's home on the left: the hut and a pine. */
export function home(f, { x = 0.17, s = 1 } = {}) {
  const k = f.kit;
  const { w, h } = k.size;
  k.tree({ kind: 'pine', key: 'pine', x: w * (x - 0.1), y: h * 0.95, h: h * 0.5 * s, z: 1.05 });
  k.house({ key: 'hut', kind: 'hut', x: w * x, y: h * 0.9, h: h * 0.24 * s, z: 1.1 });
}

/** The old man: white-bearded, with a staff. */
export function oldMan(f, { x, y, h, facing = 1, pose = 'stand', key = 'old-man', tone } = {}) {
  f.kit.figure({ key, x, y, h, facing, pose, t: f.lt, staff: true, beard: true, robe: 0.42, ...(tone === undefined ? {} : { tone }) });
}

/** The son: young, no beard. */
export function son(f, { x, y, h, facing = 1, pose = 'stand', key = 'son', staff = false, tone } = {}) {
  f.kit.figure({ key, x, y, h, facing, pose, t: f.lt, staff, robe: 0.55, hat: false, ...(tone === undefined ? {} : { tone }) });
}

/** A row of neighbours. */
export function neighbours(f, { x, y, h, n = 3, gap = 0.55, facing = 1, pose = 'stand', key = 'nb' } = {}) {
  for (let i = 0; i < n; i++) {
    f.kit.figure({ key: `${key}-${i}`, x: x + i * h * gap * facing * -1, y: y + (i % 2) * h * 0.03, h: h * (1 - (i % 2) * 0.06), facing, pose: typeof pose === 'function' ? pose(i) : pose, t: f.lt + i * 0.37, hat: i % 2 === 0, robe: 0.35 + 0.08 * i });
  }
}

/**
 * An inscription in the sky, as on a hand scroll: columns of vertical writing from `right` leftward (read right to
 * left), their tops at `top`, each column written with its own progress. Returns where the last column stands
 * (its axis and its foot) and the x of the next column to the left, so a seal or another column can follow.
 * @param {{ columns: { text: string, p?: number, size?: number, role?: string }[], size: number, top: number,
 *   right: number, gap?: number, alpha?: number, key?: string }} o
 */
export function inscription(f, { columns, size, top, right, gap = 1.32, alpha = 1, key = 'inscription' }) {
  const k = f.kit;
  let x = right - size / 2;
  let foot = top;
  columns.forEach((c, i) => {
    const s = c.size ?? size;
    const n = [...c.text.replace(/\s+/gu, '')].length;
    if (i > 0) x -= ((columns[i - 1].size ?? size) / 2 + s / 2) * gap;
    k.text(`${key}-${i}`, c.text, { x, y: top + (s * 1.08 * (n - 1)) / 2 + s / 2, size: s, role: c.role ?? 'title', align: 'center', vertical: true, reveal: 'write', p: c.p ?? 1, alpha });
    foot = top + s * 1.08 * (n - 1) + s;
  });
  return { last: { x, foot }, next: x - size * gap };
}
