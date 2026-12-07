// The stick-figure style's transitions: two shots on their own sheets of paper, and how one gives way to the other.
// The paper, the light and the weather are the shared sheet's (engine/runtime/sheet.js).
import { composeShared, easeInOut } from '../../../engine/runtime/sheet.js';

/** What a transition needs: its kind, p (linear) and e (eased). */
export function transitionState(tr, p) {
  const eased = tr.kind === 'slide' || tr.kind === 'zoom-through' || tr.kind === 'wipe' ? easeInOut(p) : p;
  return { kind: tr.kind, p, e: eased };
}

/** Draw the two shots of a transition onto ctx. `a` leaves, `b` arrives (canvases); tr from transitionState. */
export function composeTransition(ctx, a, b, tr, size, { accent, paper }) {
  const { w, h } = size;
  const { e, p } = tr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  switch (tr.kind) {
    case 'wipe': {
      // a slanted edge crosses the frame, with a band of the accent along it
      const slant = h * 0.18;
      const x = -slant + (w + 2 * slant) * e;
      ctx.drawImage(a, 0, 0);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(x + slant / 2, 0);
      ctx.lineTo(x - slant / 2, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(b, 0, 0);
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = accent;
      ctx.lineWidth = h * 0.022;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(x + slant / 2, 0);
      ctx.lineTo(x - slant / 2, h);
      ctx.stroke();
      ctx.restore();
      return;
    }
    case 'slide': {
      ctx.drawImage(a, -w * e, 0);
      ctx.drawImage(b, w * (1 - e), 0);
      return;
    }
    case 'iris': {
      // a circle opens on the next shot, ringed in the accent: time moving on
      const reach = Math.hypot(w, h) / 2;
      const r = reach * e;
      ctx.drawImage(a, 0, 0);
      ctx.save();
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.max(0.01, r), 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(b, 0, 0);
      ctx.restore();
      if (r > 1 && r < reach * 0.98) {
        ctx.strokeStyle = accent;
        ctx.lineWidth = h * 0.014;
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      return;
    }
    default:
      // zoom-through, foreground-pass, match-cut: drawn the same way on every sheet
      composeShared(ctx, a, b, tr, size, { accent, paper });
  }
}
