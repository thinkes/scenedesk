// Eye trace across a hard cut (Phase 4C): warns when the main subject jumps across most of the frame between
// adjacent shots joined by a hard cut that does not mean `contrast`.
import { pageFactsFor } from './page.mjs';

const JUMP_THRESHOLD = 0.55; // fraction of frame diagonal

/** Whether a box's centre is inside the frame: a picture or a word still sliding in from outside is not yet seen. */
const inFrame = (x, y, w, h, size) => x + w / 2 >= 0 && x + w / 2 <= size.w && y + h / 2 >= 0 && y + h / 2 <= size.h;

function subjectCenter(frame, textSamples, textHz, size = { w: 1920, h: 1080 }) {
  const assets = (frame?.assets ?? []).filter((a) => typeof a.x === 'number' && typeof a.y === 'number' && inFrame(a.x, a.y, a.w ?? 0, a.h ?? 0, size)); // measured, and on screen
  if (assets.length > 0) {
    let best = assets[0];
    let bestArea = (best.w ?? 0) * (best.h ?? 0);
    for (const a of assets.slice(1)) {
      const area = (a.w ?? 0) * (a.h ?? 0);
      if (area > bestArea) {
        best = a;
        bestArea = area;
      }
    }
    if (typeof best.x === 'number' && typeof best.y === 'number') {
      return { x: best.x + (best.w ?? 0) / 2, y: best.y + (best.h ?? 0) / 2, name: best.name };
    }
  }
  // Fallback when a shot draws code typography without assets: largest non-subtitle text box near frame.t
  if (frame && textSamples?.length) {
    const tol = 1.5 / Math.max(1, textHz ?? 10);
    let sample = null;
    let bestDiff = Infinity;
    for (const s of textSamples) {
      const d = Math.abs(s.t - frame.t);
      if (d < bestDiff) {
        bestDiff = d;
        sample = s;
      }
    }
    // the words a viewer can see: not subtitles, not invisible, not still outside the frame
    const seen = (it) => it.role !== 'subtitle' && it.box && (it.alpha ?? 1) > 0.05 && inFrame(it.box.x, it.box.y, it.box.w, it.box.h, size);
    const items = bestDiff <= tol ? (sample?.items ?? []).filter(seen) : [];
    if (items.length > 0) {
      let best = items[0];
      for (const it of items.slice(1)) {
        if (it.box.w * it.box.h > best.box.w * best.box.h) best = it;
      }
      return { x: best.box.x + best.box.w / 2, y: best.box.y + best.box.h / 2, name: best.id ?? best.text };
    }
  }
  return null;
}

export function eyeTraceCheck(film, facts) {
  const shots = facts?.shots ?? [];
  const size = facts?.size ?? { w: 1920, h: 1080 };
  const diag = Math.hypot(size.w, size.h) || 1;
  const maxJump = film?.settings?.checks?.eyeTrace?.maxJump ?? JUMP_THRESHOLD;
  const warns = [];
  let checked = 0;

  for (let i = 1; i < shots.length; i++) {
    const a = shots[i - 1];
    const b = shots[i];
    const tr = b.transition;
    if (tr && tr.kind !== 'cut') continue;
    // a hard cut's meaning is published as `cut` ({ kind: 'cut', means: 'contrast', why } in film.js)
    if ((b.cut ?? tr)?.means === 'contrast') continue;
    const before = [...(facts.frames ?? [])].reverse().find((f) => f.shot === a.id);
    const after = (facts.frames ?? []).find((f) => f.shot === b.id);
    const ca = subjectCenter(before, facts.texts, facts.textHz, size);
    const cb = subjectCenter(after, facts.texts, facts.textHz, size);
    if (!ca || !cb) continue;
    checked++;
    const jump = Math.hypot(cb.x - ca.x, cb.y - ca.y) / diag;
    if (jump > maxJump) {
      const cut = `${a.id} → ${b.id}`;
      warns.push({
        cut,
        jump: Math.round(jump * 100) / 100,
        from: [Math.round(ca.x), Math.round(ca.y)],
        to: [Math.round(cb.x), Math.round(cb.y)],
        message: `${cut}: subject jumps ${Math.round(jump * 100)}% of the frame across a hard cut (${ca.name} → ${cb.name}); keep what matters near where the eye already is, or, if the jump is the point, give the cut means: 'contrast'`,
      });
    }
  }

  return {
    name: 'eye-trace',
    status: warns.length ? 'warn' : 'pass',
    summary: warns.length ? warns.map((w) => w.message).join('; ') : `${checked} hard cut(s) checked, eye trace holds`,
    items: warns,
  };
}

export async function run(film, ctx = {}) {
  return eyeTraceCheck(film, ctx.facts ?? (await pageFactsFor(film)));
}
