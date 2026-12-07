// The coloured-pencil style's transitions: the camera sinks to the next layer down (a place under this one, or a
// smaller scale), a band of colour is laid across the page and the next drawing is behind it (time, or a new
// chapter), and a smudge, the old drawing rubbed soft as the next comes up (time, or a link). Plus the sheet's
// shared ones.
import { composeShared, easeInOut } from '../../../engine/runtime/sheet.js';
import { hatch } from './pencil.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);

/** What a transition needs: its kind, p (linear) and e (eased). */
export function transitionState(tr, p) {
  const eased = tr.kind === 'sink' || tr.kind === 'zoom-through' || tr.kind === 'colour-wash' ? easeInOut(p) : p;
  return { kind: tr.kind, p, e: eased };
}

/** Draw the two shots of a transition onto ctx. `a` leaves, `b` arrives (each on its own paper). */
export function composeTransition(ctx, a, b, tr, size, tokens) {
  const { w, h } = size;
  const { e, p } = tr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  switch (tr.kind) {
    case 'sink': {
      // down through the ground, or into the body: this layer rises out of the frame, the one below comes up
      ctx.drawImage(a, 0, -h * e);
      ctx.drawImage(b, 0, h * (1 - e));
      // the edge between them, a pencil line
      ctx.strokeStyle = tokens.ink;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = Math.max(2, h * 0.004);
      ctx.beginPath();
      ctx.moveTo(0, h * (1 - e));
      ctx.lineTo(w, h * (1 - e));
      ctx.stroke();
      ctx.globalAlpha = 1;
      return;
    }
    case 'colour-wash': {
      // a broad, slanted band of hatching crosses the page; behind it, the next drawing
      const band = w * 0.24;
      const slope = h * 0.2;
      const x = -band - slope + (w + 2 * band + 2 * slope) * e;
      const edge = (dx) => [[x + dx + slope, 0], [x + dx - slope, h]];
      ctx.drawImage(a, 0, 0);
      ctx.save();
      const [t0, b0] = edge(-band / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(t0[0], 0);
      ctx.lineTo(b0[0], h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(b, 0, 0);
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = clamp01(Math.sin(Math.PI * clamp01(p)) * 3);
      const [t1, b1] = edge(band / 2);
      hatch(ctx, [t0, t1, b1, b0], { color: tokens.wash ?? tokens.accent, gap: Math.max(3, h * 0.008), p: 1, alpha: 0.55, angle: 62, key: 'colour-wash' }, tokens);
      ctx.restore();
      return;
    }
    case 'smudge': {
      // the old drawing is rubbed soft as the next one comes up through it
      const blur = Math.max(0, Math.sin(Math.PI * p) * h * 0.008);
      ctx.drawImage(e < 0.5 ? a : b, 0, 0);
      ctx.save();
      ctx.filter = `blur(${blur.toFixed(1)}px)`;
      ctx.drawImage(a, 0, 0);
      ctx.globalAlpha = clamp01(e);
      ctx.drawImage(b, 0, 0);
      ctx.restore();
      return;
    }
    default:
      composeShared(ctx, a, b, tr, size, tokens);
  }
}
