// Layout (§6.12): at the moment each text is meant to be read (as for contrast: the middle of its longest stretch
// written in full with no transition passing over it), the text lies inside the frame, and no other text sits on it.
// A text the frame's edge cuts fails: part of it cannot be read. A text under another text warns. Where the safe area
// keeps text clear of a platform's buttons and captions (9:16 and 1:1, or any format whose `safeAreas` the film or
// its profile sets), a text outside it warns too; in 16:9 the margin is the style's to use. A counter is read at the
// value it stops on, and a text seen only while a transition passes is left to the transition.
import { presets } from '../engine/render/page-settings.mjs';
import { readingMoment } from './contrast.mjs';
import { textSpans } from './facts.mjs';
import { pageFactsFor } from './page.mjs';

/** Share of a text's box that may fall outside the frame (anti-aliasing, italics, a descender) before it is cut. */
const CUT = 0.03;
/** Share of a text's box that may fall outside the safe area before it warns. */
const UNSAFE = 0.1;
/** Share of the smaller of two boxes that another text may cover before the two are on top of each other. */
const OVERLAP = 0.2;
/** A text fainter than this is fading in or out, and is not read against another. */
const FAINT = 0.3;

const area = (b) => Math.max(0, b.w) * Math.max(0, b.h);
const shared = (a, b) => area({
  x: 0, y: 0,
  w: Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x),
  h: Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y),
});
const round = (x) => Math.round(x * 100) / 100;

/** The format's safe area in frame pixels: the preset's margins, with the film's own (`safeAreas`) over them. */
export function safeBox(film, size, libDir) {
  const name = film.json?.preset ?? '16:9';
  let margins = {};
  try {
    margins = presets(libDir)[name]?.safe ?? {};
  } catch {
    margins = {};
  }
  const m = { top: 0.05, bottom: 0.05, left: 0.05, right: 0.05, ...margins, ...(film.settings?.safeAreas?.[name] ?? {}) };
  return { x: size.w * m.left, y: size.h * m.top, w: size.w * (1 - m.left - m.right), h: size.h * (1 - m.top - m.bottom) };
}

/** Whether the safe area guards against something on top of the picture (a feed's buttons and captions). */
export function guardsSafeArea(film) {
  const name = film.json?.preset ?? '16:9';
  return name !== '16:9' || Boolean(film.settings?.safeAreas?.[name]);
}

/** The sampled texts nearest to t. */
function sampleAt(facts, t) {
  const k = Math.round(t * facts.textHz);
  return facts.texts[Math.min(facts.texts.length - 1, Math.max(0, k))];
}

/** The frame nearest to t, whose `transition` says whether one is passing. */
function frameAt(facts, t) {
  const k = Math.round(t * facts.fps);
  return facts.frames[Math.min(facts.frames.length - 1, Math.max(0, k))];
}

/** A counter's passing values (one id, the same text with other numbers, the next straight after): read only the last. */
function passing(spans) {
  const shape = (text) => String(text).replace(/\d[\d.,\u00a0\u202f]*/g, '#');
  return new Set(spans.filter((s) => /\d/.test(s.text) && spans.some((n) => n !== s && n.id === s.id && n.text !== s.text && shape(n.text) === shape(s.text) && n.from >= s.from && n.from - s.to <= 0.25)));
}

export function layoutCheck(film, facts, { safe = safeBox(film, facts.size), guarded = guardsSafeArea(film) } = {}) {
  const frame = { x: 0, y: 0, w: facts.size.w, h: facts.size.h };
  const items = [];
  const pairs = new Set();
  const spans = textSpans(facts);
  const skip = passing(spans);
  for (const span of spans) {
    if (skip.has(span)) continue;
    const t = readingMoment(span, facts.frames);
    if (frameAt(facts, t)?.transition) continue;
    const sample = sampleAt(facts, t);
    const self = sample?.items.find((it) => it.id === span.id && it.text === span.text);
    const box = self?.box ?? span.box;
    if (!box || area(box) < 1 || (self?.alpha ?? 1) < FAINT) continue;
    const at = round(sample?.t ?? t);
    const outside = 1 - shared(box, frame) / area(box);
    if (outside > CUT) items.push({ kind: 'cut', status: 'fail', id: span.id, text: span.text, t: at, outside: round(outside) });
    else if (guarded) {
      const unsafe = 1 - shared(box, safe) / area(box);
      if (unsafe > UNSAFE) items.push({ kind: 'unsafe', status: 'warn', id: span.id, text: span.text, t: at, outside: round(unsafe) });
    }
    for (const other of sample?.items ?? []) {
      if (other.id === span.id || (other.alpha ?? 1) < FAINT || !other.box || area(other.box) < 1) continue;
      const covered = shared(box, other.box) / Math.min(area(box), area(other.box));
      const key = [span.id, other.id].sort().join('\0');
      if (covered < OVERLAP || pairs.has(key)) continue;
      pairs.add(key);
      items.push({ kind: 'overlap', status: 'warn', id: span.id, text: span.text, with: other.id, withText: other.text, t: at, covered: round(covered) });
    }
  }
  const says = (i) => (i.kind === 'cut'
    ? `${i.id} "${i.text}" is cut by the frame's edge at ${i.t} s (${Math.round(i.outside * 100)} % outside)`
    : i.kind === 'unsafe'
      ? `${i.id} "${i.text}" runs out of the safe area at ${i.t} s (${Math.round(i.outside * 100)} % outside)`
      : `${i.id} "${i.text}" and ${i.with} "${i.withText}" sit on each other at ${i.t} s`);
  const status = items.some((i) => i.status === 'fail') ? 'fail' : items.length ? 'warn' : 'pass';
  return {
    name: 'layout',
    status,
    summary: items.length ? items.map(says).join('; ') : `${spans.length} text(s), each inside the frame${guarded ? ' and its safe area' : ''}, none on another`,
    items,
  };
}

export async function run(film, ctx = {}) {
  return layoutCheck(film, ctx.facts ?? (await pageFactsFor(film)));
}
