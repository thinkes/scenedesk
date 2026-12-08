// The hook check (§6.12): when the line marked as the hook has finished, from word times. A limit from the
// profile or film.json fails when exceeded; the explainer genre's 8 s ceiling warns (unless the profile sets a
// stricter limit).
export function hookCheck(film) {
  const timeline = film.timeline;
  const mark = timeline?.marks?.find((m) => m.kind === 'hook');
  if (!timeline) return { name: 'hook', status: 'info', summary: 'no timeline yet', items: [] };
  if (!mark) return { name: 'hook', status: 'info', summary: 'no line is marked as the hook', items: [] };
  const ends = Math.round(mark.end * 10) / 10;
  const cfg = film.settings?.checks?.hook;
  const explicitLimit =
    typeof film.profile?.json?.checks?.hook?.maxSeconds === 'number' ||
    typeof film.json?.checks?.hook?.maxSeconds === 'number';
  const max = typeof cfg?.maxSeconds === 'number' ? cfg.maxSeconds : undefined;
  const warnOnly = !explicitLimit && Boolean(cfg?.warn);
  const item = { line: mark.line, phrase: mark.phrase, ends, maxSeconds: max ?? null, warnOnly };
  if (typeof max !== 'number') return { name: 'hook', status: 'info', summary: `hook ends at ${ends.toFixed(1)} s`, items: [item] };
  const ok = mark.end <= max;
  const status = ok ? 'pass' : warnOnly ? 'warn' : 'fail';
  const whose = explicitLimit ? 'the profile or film.json allows' : warnOnly ? 'suggested for this genre' : 'this genre allows';
  return { name: 'hook', status, summary: `hook ends at ${ends.toFixed(1)} s (${ok ? 'within' : 'over'} the ${max} s ${whose})`, items: [item] };
}

export async function run(film) {
  return hookCheck(film);
}
