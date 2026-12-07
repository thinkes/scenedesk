// The hook check (§6.12): when the line marked as the hook has finished, from word times. It is reported; it
// passes or fails only when the profile sets checks.hook.maxSeconds.
export function hookCheck(film) {
  const timeline = film.timeline;
  const mark = timeline?.marks?.find((m) => m.kind === 'hook');
  if (!timeline) return { name: 'hook', status: 'info', summary: 'no timeline yet', items: [] };
  if (!mark) return { name: 'hook', status: 'info', summary: 'no line is marked as the hook', items: [] };
  const ends = Math.round(mark.end * 10) / 10;
  const max = film.settings.checks?.hook?.maxSeconds;
  const item = { line: mark.line, phrase: mark.phrase, ends, maxSeconds: max ?? null };
  if (typeof max !== 'number') return { name: 'hook', status: 'info', summary: `hook ends at ${ends.toFixed(1)} s`, items: [item] };
  const ok = mark.end <= max;
  return { name: 'hook', status: ok ? 'pass' : 'fail', summary: `hook ends at ${ends.toFixed(1)} s (${ok ? 'within' : 'over'} the ${max} s the profile allows)`, items: [item] };
}

export async function run(film) {
  return hookCheck(film);
}
