// The cutaway style's transitions: a detail view (a circle on the drawing grows into the next, enlarged drawing:
// scale), a scan line (a ruled line sweeps across and leaves the next drawing behind it: time, or a new chapter),
// and a split (the drawing opens along its middle and the next one is inside it: a place within). Plus the sheet's
// shared ones.
import { composeShared, easeInOut } from '../../../engine/runtime/sheet.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);

/** What a transition needs: its kind, p (linear), e (eased), and for a detail view the point it opens from. */
export function transitionState(tr, p) {
  const eased = tr.kind === 'detail-view' || tr.kind === 'split' || tr.kind === 'zoom-through' ? easeInOut(p) : p;
  return { kind: tr.kind, p, e: eased, at: Array.isArray(tr.at) ? tr.at : null };
}

/** Draw the two shots of a transition onto ctx. `a` leaves, `b` arrives (each on its own sheet). */
export function composeTransition(ctx, a, b, tr, size, tokens) {
  const { w, h } = size;
  const { e, p } = tr;
  const line = Math.max(2, h * 0.003);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  switch (tr.kind) {
    case 'detail-view': {
      // a ring on the drawing grows, moving to the centre, and inside it is the enlarged drawing
      const [u, v] = tr.at ?? [0.5, 0.5];
      const [x0, y0] = [w * u, h * v];
      const cx = x0 + (w / 2 - x0) * e;
      const cy = y0 + (h / 2 - y0) * e;
      const r = h * 0.1 + (Math.hypot(w, h) / 2 + line * 4 - h * 0.1) * e;
      ctx.drawImage(a, 0, 0);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(b, 0, 0);
      ctx.restore();
      // the ring, a double line, gone by the end
      ctx.globalAlpha = clamp01((1 - e) * 3);
      ctx.strokeStyle = tokens.accent;
      ctx.lineWidth = line;
      for (const k of [0, line * 2.5]) {
        ctx.beginPath();
        ctx.arc(cx, cy, r + k, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      return;
    }
    case 'scan-line': {
      // a ruled line sweeps left to right; behind it, the next drawing
      const x = (w + line * 8) * p;
      ctx.drawImage(a, 0, 0);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, x, h);
      ctx.clip();
      ctx.drawImage(b, 0, 0);
      ctx.restore();
      ctx.strokeStyle = tokens.accent;
      ctx.globalAlpha = clamp01(Math.sin(Math.PI * clamp01(p)) * 5);
      ctx.lineWidth = line;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      // its scale: a tick every fortieth of the height, longer every fifth
      const step = h / 40;
      for (let i = 0, y = 0; y <= h; i++, y += step) {
        ctx.moveTo(x, y);
        ctx.lineTo(x - (i % 5 === 0 ? line * 7 : line * 3.5), y);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
      return;
    }
    case 'split': {
      // the drawing opens along its middle, the halves parting; the cut edges are lined like a section
      const gap = (h / 2) * e;
      const band = h * 0.022;
      ctx.drawImage(b, 0, 0);
      ctx.drawImage(a, 0, 0, a.width, a.height / 2, 0, -gap, w, h / 2);
      ctx.drawImage(a, 0, a.height / 2, a.width, a.height / 2, 0, h / 2 + gap, w, h / 2);
      if (e > 0 && e < 1) {
        for (const [y0, y1] of [[h / 2 - gap - band, h / 2 - gap], [h / 2 + gap, h / 2 + gap + band]]) {
          ctx.save();
          ctx.fillStyle = tokens.paper;
          ctx.fillRect(0, y0, w, y1 - y0);
          ctx.beginPath();
          ctx.rect(0, y0, w, y1 - y0);
          ctx.clip();
          ctx.strokeStyle = tokens.ink;
          ctx.lineWidth = line * 0.6;
          ctx.beginPath();
          for (let x = -band; x < w + band; x += band * 0.45) {
            ctx.moveTo(x, y1);
            ctx.lineTo(x + band, y0);
          }
          ctx.stroke();
          ctx.lineWidth = line;
          ctx.beginPath();
          ctx.moveTo(0, y0);
          ctx.lineTo(w, y0);
          ctx.moveTo(0, y1);
          ctx.lineTo(w, y1);
          ctx.stroke();
          ctx.restore();
        }
      }
      return;
    }
    default:
      composeShared(ctx, a, b, tr, size, tokens);
  }
}
