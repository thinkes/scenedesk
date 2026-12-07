// Burned-in subtitles: the cue showing now, in the subtitle family, centred above the bottom of the safe area,
// in ink with a soft paper halo so it reads over any picture. It sits on the `over` layer, above the paper and
// the light, and is recorded with role `subtitle`.
import { drawText } from '../../../engine/runtime/text.js';

export function paintSubtitle(ctx, t, cues, env, tokens) {
  const cue = cues.find((c) => t >= c.t0 && t < c.t1);
  if (!cue) return false;
  const { w, h } = env.size;
  const size = Math.round(Math.min(w, h) * 0.046);
  const lines = cue.text.split('\n').length;
  const bottom = h * (1 - (env.safe?.bottom ?? 0.05));
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawText(ctx, {
    id: 'subtitle',
    text: cue.text,
    role: 'subtitle',
    x: w / 2,
    y: bottom - (size * 1.3 * lines) / 2 - size * 0.2,
    size,
    lineHeight: 1.3,
    family: env.fontRoles?.subtitle ?? env.fontRoles?.label ?? 'serif',
    color: tokens.ink,
    stroke: { color: tokens.paper, width: Math.max(3, size * 0.2) },
  });
  return true;
}
