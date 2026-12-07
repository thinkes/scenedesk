// The sketchnote page and its transitions. The page is dot-grid paper drawn as patterns that move with the
// camera, so the grid stays on the paper under any pan, push or pull-out (the summary at the end of a film shows
// the whole page). The transitions: a page turn (a chapter, or time), a pan along the page (the next place on
// the same sheet), and a highlighter wipe (a contrast, or a new chapter), plus the sheet's shared ones.
import { makeCanvas } from '../../../engine/runtime/canvas.js';
import { rngSeeded } from '../../../engine/runtime/random.js';
import { composeShared, easeInOut } from '../../../engine/runtime/sheet.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);

/** The grid's pitch: about five millimetres of a notebook, as a share of the frame's height. */
export const GRID = 0.042;

/** The page's tiles: a fine grain, and one cell of the dot grid. */
export function makePage({ w, h, seed, tokens }) {
  const g = makeCanvas(256, 256);
  g.ctx.fillStyle = tokens.paper;
  g.ctx.fillRect(0, 0, 256, 256);
  const img = g.ctx.getImageData(0, 0, 256, 256);
  const r = rngSeeded(seed, 'paper');
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.round((r.next() - 0.5) * 6);
    img.data[i] += v;
    img.data[i + 1] += v;
    img.data[i + 2] += v;
  }
  g.ctx.putImageData(img, 0, 0);
  const pitch = Math.max(8, Math.round(Math.min(w, h) * GRID));
  const d = makeCanvas(pitch, pitch);
  d.ctx.fillStyle = tokens.grid;
  d.ctx.beginPath();
  d.ctx.arc(pitch / 2, pitch / 2, Math.max(1, Math.min(w, h) * 0.0016), 0, Math.PI * 2);
  d.ctx.fill();
  return { grain: g.canvas, dots: d.canvas, pitch, patterns: new WeakMap() };
}

/** Lay the page over the frame as the camera sees the subject plane (cam from project(1, camera)). */
export function drawPage(ctx, page, size, cam) {
  const { w, h } = size;
  let pats = page.patterns.get(ctx);
  if (!pats) {
    pats = { grain: ctx.createPattern(page.grain, 'repeat'), dots: ctx.createPattern(page.dots, 'repeat') };
    page.patterns.set(ctx, pats);
  }
  const s = cam?.scale ?? 1;
  const m = new DOMMatrix([s, 0, 0, s, w / 2 - (w / 2) * s + (cam?.dx ?? 0), h / 2 - (h / 2) * s + (cam?.dy ?? 0)]);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  pats.grain.setTransform(m);
  ctx.fillStyle = pats.grain;
  ctx.fillRect(0, 0, w, h);
  pats.dots.setTransform(m);
  ctx.fillStyle = pats.dots;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

/** What a transition needs: its kind, p (linear), e (eased) and, for a pan, its direction. */
export function transitionState(tr, p) {
  const eased = tr.kind === 'pan-along' || tr.kind === 'zoom-through' || tr.kind === 'highlight-wipe' || tr.kind === 'page-turn' ? easeInOut(p) : p;
  return { kind: tr.kind, p, e: eased, dir: tr.dir ?? 'left' };
}

const poly = (ctx, pts) => {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
};

/** Draw the two shots of a transition onto ctx. `a` leaves, `b` arrives (canvases); tr from transitionState. */
export function composeTransition(ctx, a, b, tr, size, tokens) {
  const { w, h } = size;
  const { e } = tr;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  switch (tr.kind) {
    case 'page-turn': {
      // the page lifts at the right edge and turns over to the left; the next page is under it
      const fold = w * (1 - e) + w * 0.02 * Math.sin(Math.PI * e);
      const tilt = h * 0.14 * Math.sin(Math.PI * e);
      const top = fold + tilt;
      const bottom = fold - tilt;
      ctx.drawImage(b, 0, 0);
      // the shadow the lifted page throws on the next one
      const sg = ctx.createLinearGradient(fold, 0, fold + w * 0.08, 0);
      sg.addColorStop(0, `rgba(40,38,34,${0.22 * Math.sin(Math.PI * e)})`);
      sg.addColorStop(1, 'rgba(40,38,34,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(fold - tilt, 0, w * 0.08 + 2 * tilt, h);
      // what is still flat of the old page
      ctx.save();
      poly(ctx, [[0, 0], [top, 0], [bottom, h], [0, h]]);
      ctx.clip();
      ctx.drawImage(a, 0, 0);
      ctx.restore();
      // the turning part: the back of the page, folded over the fold line and foreshortened
      const k = 0.55 + 0.35 * Math.sin(Math.PI * e);
      const flap = [[top, 0], [top - (w - top) * k, 0], [bottom - (w - bottom) * k, h], [bottom, h]];
      ctx.save();
      poly(ctx, flap);
      ctx.fillStyle = tokens.paper;
      ctx.fill();
      const fg = ctx.createLinearGradient(fold, 0, fold - (w - fold) * k, 0);
      fg.addColorStop(0, 'rgba(60,58,52,0.16)');
      fg.addColorStop(0.5, 'rgba(60,58,52,0.04)');
      fg.addColorStop(1, 'rgba(60,58,52,0.12)');
      ctx.fillStyle = fg;
      ctx.fill();
      ctx.strokeStyle = tokens.ink4;
      ctx.lineWidth = Math.max(1, h * 0.002);
      ctx.stroke();
      ctx.restore();
      return;
    }
    case 'pan-along': {
      // the camera runs along the same sheet to the next part of the page
      const dx = tr.dir === 'left' ? -w : tr.dir === 'right' ? w : 0;
      const dy = tr.dir === 'up' ? -h : tr.dir === 'down' ? h : 0;
      ctx.drawImage(a, dx * e, dy * e);
      ctx.drawImage(b, dx * (e - 1), dy * (e - 1));
      return;
    }
    case 'highlight-wipe': {
      // a broad highlighter stroke crosses the page; behind it the page is the next one
      const band = h * 0.34;
      const slope = 0.22;
      const x = -band - h * slope + (w + 2 * band + 2 * h * slope) * e;
      ctx.drawImage(a, 0, 0);
      ctx.save();
      poly(ctx, [[0, 0], [x - band / 2 + h * slope, 0], [x - band / 2 - h * slope, h], [0, h]]);
      ctx.clip();
      ctx.drawImage(b, 0, 0);
      ctx.restore();
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.8 * clamp01(Math.sin(Math.PI * clamp01(e * 1.02)) * 3);
      ctx.fillStyle = tokens.highlight;
      poly(ctx, [[x - band / 2 + h * slope, 0], [x + band / 2 + h * slope, 0], [x + band / 2 - h * slope, h], [x - band / 2 - h * slope, h]]);
      ctx.fill();
      ctx.restore();
      return;
    }
    default:
      composeShared(ctx, a, b, tr, size, tokens);
  }
}
