// Text in the picture: words and numbers are always drawn by code (§6.6), through drawText(), which also
// records what it drew so the checks can read it (reading time, contrast, glyph coverage, cover geometry).
//
// While __scenedesk.textLog is a list, every drawText() call adds
//   { id, text, box: { x, y, w, h }, role, family, size, alpha, color, align }
// with the box in frame pixels, after the context's transform (so after the camera), and `progress`: how much of it
// a reveal has written (1 when whole, or when it has no reveal).

const loading = [];

/**
 * Add a font face to the page; film.ready waits for it.
 * @param {string} family
 * @param {string} url
 * @param {FontFaceDescriptors} [descriptors]
 * @returns {Promise<FontFace>}
 */
export function registerFont(family, url, descriptors = {}) {
  const face = new FontFace(family, `url("${url}")`, { display: 'block', ...descriptors });
  document.fonts.add(face);
  const done = face.load();
  loading.push(done);
  return done;
}

/** Wait for every font registered so far. A font that fails to load is an error naming it. */
export async function fontsLoaded() {
  const results = await Promise.allSettled(loading);
  const failed = results.find((r) => r.status === 'rejected');
  if (failed) throw new Error(`a font did not load: ${failed.reason?.message ?? failed.reason}`);
}

const fontString = (size, family, weight = 400, italic = false) =>
  `${italic ? 'italic ' : ''}${weight} ${Math.max(1, size)}px "${family}", serif`;

// The four corners of a box through the context's transform, as a box again.
function transformBox(ctx, x, y, w, h) {
  const m = ctx.getTransform();
  const pts = [
    [x, y],
    [x + w, y],
    [x, y + h],
    [x + w, y + h],
  ].map(([px, py]) => [m.a * px + m.c * py + m.e, m.b * px + m.d * py + m.f]);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  return { x: left, y: top, w: Math.max(...xs) - left, h: Math.max(...ys) - top };
}

/**
 * Measure text without drawing it: its box at (x, y) for the alignment and baseline given, in the context's
 * own units (before its transform).
 */
export function measureText(ctx, { text, x = 0, y = 0, size, family, weight, italic, align = 'center', baseline = 'middle', lineHeight = 1.25 }) {
  ctx.save();
  ctx.font = fontString(size, family, weight, italic);
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  const lines = String(text).split('\n');
  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;
  const step = size * lineHeight;
  const first = y - (step * (lines.length - 1)) / 2;
  lines.forEach((line, i) => {
    const m = ctx.measureText(line);
    const ly = first + i * step;
    left = Math.min(left, x - m.actualBoundingBoxLeft);
    right = Math.max(right, x + m.actualBoundingBoxRight);
    top = Math.min(top, ly - m.actualBoundingBoxAscent);
    bottom = Math.max(bottom, ly + m.actualBoundingBoxDescent);
  });
  ctx.restore();
  if (!Number.isFinite(left)) return { x, y, w: 0, h: 0, lines, step, first };
  return { x: left, y: top, w: right - left, h: bottom - top, lines, step, first };
}

/**
 * Draw text and record it. Multi-line text ('\n') is centred on y as a block.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ id: string, text: string, x: number, y: number, size: number, family: string,
 *   align?: CanvasTextAlign, baseline?: CanvasTextBaseline, color?: string, role?: string, weight?: number,
 *   italic?: boolean, alpha?: number, lineHeight?: number, stroke?: { color: string, width: number } }} opts
 * @returns {{ x: number, y: number, w: number, h: number }} the box in frame pixels
 */
export function drawText(ctx, opts) {
  const { id, text, x, y, size, family, align = 'center', baseline = 'middle', color = '#1b1a17', role = 'label', weight = 400, italic = false, alpha = 1, lineHeight = 1.25, stroke } = opts;
  const measured = measureText(ctx, { text, x, y, size, family, weight, italic, align, baseline, lineHeight });
  const box = transformBox(ctx, measured.x, measured.y, measured.w, measured.h);
  const log = globalThis.__scenedesk?.textLog;
  if (Array.isArray(log) && String(text).trim() !== '') {
    const m = ctx.getTransform();
    log.push({ id, text: String(text), box, role, family, size: size * Math.hypot(m.a, m.b), alpha, color, align, progress: opts.progress ?? 1 });
  }
  // the contrast check draws a frame without one text, to see what is behind it
  if (alpha <= 0 || globalThis.__scenedesk?.hideTexts?.has?.(id)) return box;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.font = fontString(size, family, weight, italic);
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  measured.lines.forEach((line, i) => {
    const ly = measured.first + i * measured.step;
    if (stroke) {
      ctx.lineJoin = 'round';
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.strokeText(line, x, ly);
    }
    ctx.fillStyle = color;
    ctx.fillText(line, x, ly);
  });
  ctx.restore();
  return box;
}

/**
 * Break text into lines no wider than maxWidth, keeping words whole (CJK breaks between characters, never
 * before closing punctuation).
 */
export function wrapText(ctx, text, { size, family, weight, maxWidth }) {
  ctx.save();
  ctx.font = fontString(size, family, weight);
  const cjk = /[　-鿿豈-﫿＀-￯]/;
  const closing = /^[，。！？、；：」』）》…,.!?;:)\]]/;
  const units = [];
  for (const word of String(text).split(/(\s+)/)) {
    if (cjk.test(word)) units.push(...[...word]);
    else if (word !== '') units.push(word);
  }
  const lines = [];
  let line = '';
  for (const unit of units) {
    const next = line + unit;
    if (line !== '' && ctx.measureText(next.trim()).width > maxWidth && !closing.test(unit)) {
      lines.push(line.trim());
      line = unit.trim() === '' ? '' : unit;
    } else line = next;
  }
  if (line.trim() !== '') lines.push(line.trim());
  ctx.restore();
  return lines;
}
