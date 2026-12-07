// The shared camera, modelled on the multiplane camera (§6.14). Pure; runs in Node and in the page.
//
// Every drawn element sits on a layer at depth z; 1 is the subject plane, larger is farther. The camera is at
// (x, y) in scene units with a push p toward the layers. A layer at depth z is scaled by z / (z − p) about the
// frame's centre and shifted by −(x, y) / (z − p). At rest (0, 0, 0) every layer appears as drawn, a pan moves
// near layers more than far ones, and a push enlarges near layers more than far ones.
import { resolveAnchor } from './anchors.js';
import { rand } from './random.js';
import { evalKeys } from './tracks.js';

/** The camera at rest. */
export const REST = Object.freeze({ x: 0, y: 0, push: 0 });

/**
 * How a layer at depth z appears from the camera.
 * @param {number} z
 * @param {{ x: number, y: number, push: number }} cam
 * @returns {{ scale: number, dx: number, dy: number }}
 */
export function project(z, cam = REST) {
  const push = cam.push ?? 0;
  const distance = z - push;
  if (!(distance > 0)) throw new Error(`the camera has pushed past the layer at z = ${z} (push ${push})`);
  return { scale: z / distance, dx: -(cam.x ?? 0) / distance, dy: -(cam.y ?? 0) / distance };
}

/**
 * Where a scene point on layer z lands in the frame.
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {{ x: number, y: number, push: number }} cam
 * @param {{ w: number, h: number }} size the frame
 */
export function toScreen(x, y, z, cam, size) {
  const { scale, dx, dy } = project(z, cam);
  const cx = size.w / 2;
  const cy = size.h / 2;
  return { x: cx + (x - cx) * scale + dx, y: cy + (y - cy) * scale + dy, scale };
}

/**
 * The 2D-canvas transform that draws scene units of layer z into the frame: [a, b, c, d, e, f].
 */
export function layerTransform(z, cam, size) {
  const { scale, dx, dy } = project(z, cam);
  const cx = size.w / 2;
  const cy = size.h / 2;
  return [scale, 0, 0, scale, cx - cx * scale + dx, cy - cy * scale + dy];
}

// A slow, bounded wander: two sines with keyed phases, weighted so the sum never exceeds the amplitude.
function wander(t, amp, period, keys) {
  const w = (axis) => {
    const a = rand('drift', ...keys, axis, 'a') * Math.PI * 2;
    const b = rand('drift', ...keys, axis, 'b') * Math.PI * 2;
    return amp * (0.62 * Math.sin((2 * Math.PI * t) / period + a) + 0.38 * Math.sin((2 * Math.PI * t) / (period * 0.618) + b));
  };
  return { x: w('x'), y: w('y') * 0.6 };
}

/**
 * The camera of a shot at film time t, from its keys. A key may carry `drift: { amp, period }`: a faint keyed
 * wander while the camera holds still, eased in and out over half a second so it never jumps.
 * @param {object[] | undefined} keys
 * @param {number} t
 * @param {object} timeline
 * @param {string} shotId
 * @returns {{ x: number, y: number, push: number, moving: boolean, why: string | null, follow: boolean }}
 */
export function cameraAt(keys, t, timeline, shotId) {
  const v = evalKeys(keys, t, timeline, REST);
  const cam = { x: v.x ?? 0, y: v.y ?? 0, push: v.push ?? 0 };
  const drift = v.drift;
  if (drift && !v._moving && drift.amp > 0) {
    const period = drift.period ?? 9;
    const ramp = holdRamp(keys, t, timeline);
    const d = wander(t, drift.amp, period, [shotId]);
    cam.x += d.x * ramp;
    cam.y += d.y * ramp;
  }
  return { ...cam, moving: v._moving, why: v._key?.why ?? null, follow: Boolean(v._key?.follow) };
}

// 0 → 1 over the first half second of a hold, and back to 0 over the last half second before a move.
function holdRamp(keys, t, timeline) {
  if (!Array.isArray(keys) || keys.length === 0) return 1;
  let start = -Infinity;
  let end = Infinity;
  for (const key of keys) {
    const time = resolveAnchor(key.at, timeline);
    if (time <= t) start = time;
    else {
      end = time;
      break;
    }
  }
  const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
  const rampIn = start === -Infinity ? 1 : smooth((t - start) / 0.5);
  const rampOut = end === Infinity ? 1 : smooth((end - t) / 0.5);
  return Math.min(rampIn, rampOut);
}
