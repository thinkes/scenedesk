// The light table of the archive style, and its transitions. The table is a frosted, evenly lit surface: a fine
// grain that moves with the camera (it belongs to the table) under a gentle fall-off of its light toward the
// frame's edges. Inside a transition the table stays put and only what lies on it changes (sheet `fixedPaper`):
// the documents slide off and the next ones slide on (a new place, or a link), the table's light dims and comes
// back (time, a new chapter), or a loupe ring opens onto the next detail (scale).
import { makeCanvas } from '../../../engine/runtime/canvas.js';
import { rngSeeded } from '../../../engine/runtime/random.js';
import { composeShared, easeInOut } from '../../../engine/runtime/sheet.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);

/** The table's tile: its colour and a frosted grain. */
export function makeTable({ seed, tokens }) {
  const g = makeCanvas(256, 256);
  g.ctx.fillStyle = tokens.paper;
  g.ctx.fillRect(0, 0, 256, 256);
  const img = g.ctx.getImageData(0, 0, 256, 256);
  const r = rngSeeded(seed, 'table');
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.round((r.next() - 0.5) * 7);
    img.data[i] += v;
    img.data[i + 1] += v;
    img.data[i + 2] += v;
  }
  g.ctx.putImageData(img, 0, 0);
  return { grain: g.canvas, patterns: new WeakMap() };
}

/** Lay the table over the frame as the camera sees it, and its light's gentle fall-off to the edges. */
export function drawTable(ctx, table, size, cam) {
  const { w, h } = size;
  let pat = table.patterns.get(ctx);
  if (!pat) {
    pat = ctx.createPattern(table.grain, 'repeat');
    table.patterns.set(ctx, pat);
  }
  const s = cam?.scale ?? 1;
  pat.setTransform(new DOMMatrix([s, 0, 0, s, w / 2 - (w / 2) * s + (cam?.dx ?? 0), h / 2 - (h / 2) * s + (cam?.dy ?? 0)]));
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'multiply';
  const g = ctx.createRadialGradient(w / 2, h * 0.46, Math.min(w, h) * 0.25, w / 2, h / 2, Math.hypot(w, h) * 0.6);
  g.addColorStop(0, 'rgb(255,255,255)');
  g.addColorStop(1, 'rgb(226,222,212)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** What a transition needs: its kind, p (linear) and e (eased). */
export function transitionState(tr, p) {
  const eased = tr.kind === 'slide-change' || tr.kind === 'zoom-through' || tr.kind === 'loupe-zoom' ? easeInOut(p) : p;
  return { kind: tr.kind, p, e: eased };
}

function drawTurned(ctx, img, dx, dy, angle, size) {
  const { w, h } = size;
  ctx.save();
  ctx.translate(w / 2 + dx, h / 2 + dy);
  ctx.rotate(angle);
  ctx.drawImage(img, -w / 2, -h / 2);
  ctx.restore();
}

/** Draw the two shots of a transition onto the table on ctx. `a` leaves, `b` arrives (transparent drawings). */
export function composeTransition(ctx, a, b, tr, size, tokens) {
  const { w, h } = size;
  const { e, p } = tr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  switch (tr.kind) {
    case 'slide-change': {
      // the papers are slid off the table to the left as the next ones are slid on from the right
      drawTurned(ctx, a, -w * 1.08 * e, h * 0.04 * e, -0.05 * e, size);
      drawTurned(ctx, b, w * 1.08 * (1 - e), h * 0.04 * (1 - e), 0.05 * (1 - e), size);
      return;
    }
    case 'light-dim': {
      // the table's light goes down and comes up again on the next papers: time has passed
      ctx.drawImage(p < 0.5 ? a : b, 0, 0);
      const dim = 0.55 * Math.sin(Math.PI * clamp01(p));
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      const k = Math.round(255 * (1 - dim));
      ctx.fillStyle = `rgb(${k},${Math.round(k * 0.98)},${Math.round(k * 0.94)})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
      return;
    }
    case 'loupe-zoom': {
      // a loupe ring opens from the middle of the table onto the next detail, larger than the frame at the end
      const reach = Math.hypot(w, h) / 2;
      const r = Math.max(1, reach * e * 1.05);
      ctx.drawImage(a, 0, 0);
      ctx.save();
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = tokens.paper;
      ctx.fillRect(0, 0, w, h);
      const s = 1.35 - 0.35 * e;
      ctx.drawImage(b, (w - w * s) / 2, (h - h * s) / 2, w * s, h * s);
      ctx.restore();
      if (r < reach && r > h * 0.02) {
        ctx.save();
        ctx.strokeStyle = tokens.ink;
        ctx.lineWidth = Math.max(4, h * 0.02);
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = Math.max(1, h * 0.004);
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, r - h * 0.006, -2.4, -1.2);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }
    default:
      composeShared(ctx, a, b, tr, size, tokens);
  }
}
