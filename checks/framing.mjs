// Framing at a cut (§6.14): between two shots of one scene joined by a hard cut, the subject must change size by
// at least 1.4× either way, or the cut reads as a jump. A cut that means `link` (a match cut) is exempt. The
// subject is the tallest asset on screen (inspect); with no asset on a side, the shots' declared size and angle
// are compared instead, as a warning.
import { pageFactsFor } from './page.mjs';

const tallest = (frame) => Math.max(0, ...(frame?.assets ?? []).map((a) => a.h ?? 0));

export function framingCheck(film, facts) {
  const minRatio = film?.settings?.checks?.framing?.minRatio ?? 1.4;
  const items = [];
  const shots = facts.shots;
  for (let i = 1; i < shots.length; i++) {
    const a = shots[i - 1];
    const b = shots[i];
    if (a.scene !== b.scene) continue;
    const tr = b.transition;
    if (tr && tr.kind !== 'cut' && tr.kind !== 'match-cut') continue;
    const cut = `${a.id} → ${b.id}`;
    if (tr?.kind === 'match-cut' || (b.cut ?? tr)?.means === 'link') {
      items.push({ cut, status: 'pass', message: `${cut}: a link` });
      continue;
    }
    const before = [...facts.frames].reverse().find((f) => f.shot === a.id);
    const after = facts.frames.find((f) => f.shot === b.id);
    const ha = tallest(before);
    const hb = tallest(after);
    if (ha > 0 && hb > 0) {
      const ratio = Math.max(ha, hb) / Math.min(ha, hb);
      const ok = ratio >= minRatio;
      items.push({ cut, status: ok ? 'pass' : 'fail', ratio: Math.round(ratio * 100) / 100, message: ok ? `${cut}: the subject changes size ×${ratio.toFixed(2)}` : `${cut}: the subject is ${ha.toFixed(0)} px then ${hb.toFixed(0)} px tall (×${ratio.toFixed(2)}); between shots of one scene change the size by at least ${minRatio}×, or make the cut a link` });
    } else if (a.size === b.size && a.angle === b.angle) {
      items.push({ cut, status: 'warn', message: `${cut}: one scene, the same size (${a.size}) and angle (${a.angle}) on both sides of a cut: it may read as a jump` });
    } else {
      items.push({ cut, status: 'n/a', message: `${cut}: no asset to compare; the size changes from ${a.size} to ${b.size}` });
    }
  }
  const fails = items.filter((i) => i.status === 'fail');
  const warns = items.filter((i) => i.status === 'warn');
  return {
    name: 'framing',
    status: fails.length ? 'fail' : warns.length ? 'warn' : 'pass',
    summary: fails.length ? fails.map((i) => i.message).join('; ') : warns.length ? warns.map((i) => i.message).join('; ') : `${items.length} cut(s) within a scene, none a jump`,
    items: [...fails, ...warns, ...items.filter((i) => i.status !== 'fail' && i.status !== 'warn')],
  };
}

export async function run(film, ctx = {}) {
  return framingCheck(film, ctx.facts ?? (await pageFactsFor(film)));
}
