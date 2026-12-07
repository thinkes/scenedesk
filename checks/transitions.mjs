// Transitions (§6.14): at most `perMinute` (default 2, a profile may change it) non-cut transitions a minute,
// rounded up, and none running over the hook or a marked key phrase.
import { pageFactsFor } from './page.mjs';

const overlaps = (a0, a1, b0, b1) => a0 < b1 && b0 < a1;

export function transitionsCheck(film, facts) {
  const perMinute = film.settings?.checks?.transitions?.perMinute ?? 2;
  const list = facts.shots.filter((s) => s.transition && s.transition.kind !== 'cut');
  const allowed = Math.ceil((perMinute * facts.duration) / 60);
  const marks = (film.timeline?.marks ?? []).filter((m) => m.kind === 'hook' || m.kind === 'key');
  const items = [];
  for (const s of list) {
    const [a, b] = [s.start, s.start + s.transition.dur];
    for (const m of marks) {
      if (overlaps(a, b, m.start, m.end)) items.push({ kind: 'overlap', shot: s.id, message: `${s.id}: its ${s.transition.kind} (${a.toFixed(2)}–${b.toFixed(2)} s) runs over the ${m.kind} "${m.phrase}" (${m.start.toFixed(2)}–${m.end.toFixed(2)} s)` });
    }
  }
  if (list.length > allowed) items.unshift({ kind: 'count', count: list.length, allowed, message: `${list.length} transitions in ${facts.duration.toFixed(0)} s; at most ${allowed} (${perMinute} a minute)` });
  return {
    name: 'transitions',
    status: items.length ? 'fail' : 'pass',
    summary: items.length ? items.map((i) => i.message).join('; ') : `${list.length} transition(s), at most ${allowed} allowed, none over the hook or a key phrase`,
    items: [...items, ...list.map((s) => ({ kind: 'transition', shot: s.id, transition: s.transition.kind, means: s.transition.means, why: s.transition.why }))],
  };
}

export async function run(film, ctx = {}) {
  return transitionsCheck(film, ctx.facts ?? (await pageFactsFor(film)));
}
