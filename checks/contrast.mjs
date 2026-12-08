// Contrast (WCAG 1.4.3 for pictures, §6.12): at the moment each text is meant to be read, subtitles included, the
// frame is drawn with the text and without it. That moment is the middle of the longest stretch in which the text
// is whole (a text being written is measured once it is written) and no transition is passing over it; failing
// that, the middle of its time whole, then of its time on screen. The pixels the text changes most are its own; their contrast
// with what is behind them must reach 4.5:1, or 3:1 for large text: a title, or any text at least half as large again
// as the subtitles (WCAG's 18 pt against a 12 pt body).
import { withFilmPage } from '../engine/render/open.mjs';
import { collectFacts, textSpans } from './facts.mjs';

// In the page: the contrast of one text at t, from the frame drawn with it and without it.
const MEASURE = ({ spans }) => {
  const lin = (c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const lum = (d, i) => 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
  const canvas = [...document.querySelectorAll('canvas')].find((c) => c.width > 0 && c.offsetParent !== null) ?? document.querySelector('canvas');
  const grab = (box) => {
    const c = document.createElement('canvas');
    c.width = canvas.width;
    c.height = canvas.height;
    const g = c.getContext('2d');
    g.drawImage(canvas, 0, 0);
    const x = Math.max(0, Math.floor(box.x - 2));
    const y = Math.max(0, Math.floor(box.y - 2));
    const w = Math.min(c.width - x, Math.ceil(box.w + 4));
    const h = Math.min(c.height - y, Math.ceil(box.h + 4));
    return w > 0 && h > 0 ? g.getImageData(x, y, w, h).data : new Uint8ClampedArray();
  };
  const out = [];
  for (const s of spans) {
    const t = s.t;
    window.__scenedesk.setTime(t * 1000);
    // the text may have moved since the span began (camera pan, push or sink): measure where it sits at t
    const box = window.film.texts?.(t)?.find((it) => it.id === s.id && it.text === s.text)?.box ?? s.box;
    window.film.render(t);
    const a = grab(box);
    window.__scenedesk.hideTexts = new Set([s.id]);
    window.film.render(t);
    const b = grab(box);
    window.__scenedesk.hideTexts = null;
    window.film.render(t);
    let max = 0;
    const diff = [];
    for (let i = 0; i < a.length; i += 4) {
      const d = Math.abs(lum(a, i) - lum(b, i));
      diff.push(d);
      if (d > max) max = d;
    }
    if (max < 0.02) {
      out.push({ ...s, t, ratio: null });
      continue;
    }
    let la = 0;
    let lb = 0;
    let n = 0;
    for (let k = 0; k < diff.length; k++) {
      if (diff[k] >= max * 0.5) {
        la += lum(a, k * 4);
        lb += lum(b, k * 4);
        n++;
      }
    }
    la /= n;
    lb /= n;
    out.push({ ...s, t, ratio: (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05), pixels: n });
  }
  return out;
};

/** When a text span is meant to be read (see the head of this file), from the sampled frames. */
export function readingMoment(span, frames = []) {
  const [from, to] = span.whole ? [span.whole.from, span.whole.to] : [span.from, span.to];
  let best = null;
  let run = null;
  for (const fr of frames) {
    if (fr.t < from - 1e-6 || fr.t > to + 1e-6) continue;
    if (fr.transition) {
      run = null;
      continue;
    }
    if (run && fr.t - run.to < 0.1) run.to = fr.t;
    else run = { from: fr.t, to: fr.t };
    if (!best || run.to - run.from > best.to - best.from) best = { ...run };
  }
  const [a, b] = best ? [best.from, best.to] : [from, to];
  return (a + b) / 2;
}

/** The size from which a text is large (WCAG 1.4.3): 1.5× the subtitles, which are 4.6% of the frame's short side. */
export const largeTextSize = (frame) => 1.5 * Math.round(Math.min(frame?.w ?? 1920, frame?.h ?? 1080) * 0.046);

export async function contrastCheck(film, page, facts) {
  const spans = textSpans(facts).map(({ id, text, role, size, from, to, box, whole }) => ({ id, text, role, size, from, to, box, t: readingMoment({ from, to, whole }, facts.frames) }));
  const measured = await page.evaluate(MEASURE, { spans });
  const large = largeTextSize(facts.size);
  const items = measured.map((m) => {
    const need = m.role === 'title' || m.role === 'flash' || (m.size ?? 0) >= large ? 3 : 4.5;
    const ratio = m.ratio === null ? null : Math.round(m.ratio * 100) / 100;
    return { id: m.id, text: m.text, role: m.role, t: Math.round(m.t * 100) / 100, ratio, need, status: ratio === null ? 'n/a' : ratio >= need ? 'pass' : 'fail' };
  });
  const fails = items.filter((i) => i.status === 'fail');
  return {
    name: 'contrast',
    status: fails.length ? 'fail' : 'pass',
    summary: fails.length ? fails.map((i) => `${i.id} "${i.text}" at ${i.t} s: ${i.ratio}:1 (needs ${i.need}:1)`).join('; ') : `${items.length} text(s), each with enough contrast`,
    items: [...fails, ...items.filter((i) => i.status !== 'fail')],
  };
}

export async function run(film, ctx = {}) {
  if (ctx.page) return contrastCheck(film, ctx.page, ctx.facts ?? (await collectFacts(ctx.page)));
  return withFilmPage(film.dir, async (page) => contrastCheck(film, page, ctx.facts ?? (await collectFacts(page))));
}
