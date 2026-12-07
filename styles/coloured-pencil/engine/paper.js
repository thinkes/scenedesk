// The paper of the coloured-pencil style: a cream drawing paper with a tooth. The tooth is the whole look: pencil
// pigment catches on its peaks and skips its valleys, so every line and every patch of colour is grainy, and the
// grain belongs to the paper (it stays put on it under any pan or push). Two tiles are made from one keyed noise:
// the paper itself, and a mask of its valleys that takes pigment out of what a shot drew (toothMask).
import { makeCanvas } from '../../../engine/runtime/canvas.js';
import { rngSeeded } from '../../../engine/runtime/random.js';

const N = 256;
const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);

/** Smooth value noise on an n × n lattice that tiles over N pixels. */
function lattice(r, n) {
  const g = Float32Array.from({ length: n * n }, () => r.next());
  const at = (i, j) => g[((j % n) + n) % n * n + (((i % n) + n) % n)];
  const s = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const fx = (x / N) * n;
    const fy = (y / N) * n;
    const i = Math.floor(fx);
    const j = Math.floor(fy);
    const u = s(fx - i);
    const v = s(fy - j);
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
}

/** The paper's tile and the mask of its valleys. */
export function makePaper({ seed, tokens }) {
  const r = rngSeeded(seed, 'tooth');
  const coarse = lattice(r, 32);
  const fine = lattice(r, 96);
  // fibres: a faint pull along one direction
  const fibre = lattice(r, 16);
  const paper = makeCanvas(N, N);
  const mask = makeCanvas(N, N);
  paper.ctx.fillStyle = tokens.paper;
  paper.ctx.fillRect(0, 0, N, N);
  const pi = paper.ctx.getImageData(0, 0, N, N);
  const mi = mask.ctx.createImageData(N, N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const t = 0.5 * coarse(x, y) + 0.35 * fine(x, y) + 0.15 * fibre(x, y * 4) + (r.next() - 0.5) * 0.18;
      const k = (y * N + x) * 4;
      const shade = Math.round((t - 0.5) * 16);
      pi.data[k] += shade;
      pi.data[k + 1] += shade;
      pi.data[k + 2] += shade;
      // a valley: pigment does not reach it
      mi.data[k + 3] = Math.round(255 * clamp01((0.47 - t) * 3));
    }
  }
  paper.ctx.putImageData(pi, 0, 0);
  mask.ctx.putImageData(mi, 0, 0);
  return { paper: paper.canvas, mask: mask.canvas, patterns: new WeakMap() };
}

function patternsFor(ctx, sheet) {
  let p = sheet.patterns.get(ctx);
  if (!p) {
    p = { paper: ctx.createPattern(sheet.paper, 'repeat'), mask: ctx.createPattern(sheet.mask, 'repeat') };
    sheet.patterns.set(ctx, p);
  }
  return p;
}

const matrix = (size, cam) => {
  const s = cam?.scale ?? 1;
  return new DOMMatrix([s, 0, 0, s, size.w / 2 - (size.w / 2) * s + (cam?.dx ?? 0), size.h / 2 - (size.h / 2) * s + (cam?.dy ?? 0)]);
};

/** Lay the paper over the frame as the camera sees it. */
export function drawPaper(ctx, sheet, size, cam) {
  const pat = patternsFor(ctx, sheet).paper;
  pat.setTransform(matrix(size, cam));
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, size.w, size.h);
  ctx.restore();
}

/** Take pigment out of what a shot drew wherever the paper has a valley: the pencil's grain. */
export function toothMask(ctx, sheet, size, cam, strength = 0.75) {
  const pat = patternsFor(ctx, sheet).mask;
  pat.setTransform(matrix(size, cam));
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.globalAlpha = strength;
  ctx.fillStyle = pat;
  ctx.fillRect(0, 0, size.w, size.h);
  ctx.restore();
}
