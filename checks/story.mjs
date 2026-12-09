// Story: the script's craft notes (lib/script.mjs scriptNotes, docs/directing.md § The narration pre-check), so that
// what `scenedesk script <film> check` told the writer is still in sight at delivery. A note is for a person to
// weigh, so the check warns and never fails.
import { scriptNotes } from '../lib/script.mjs';

export function storyCheck(film) {
  const script = film.script;
  if (!script || !Array.isArray(script.lines)) return { name: 'story', status: 'info', summary: 'no script yet', items: [] };
  if (!script.lines.length) return { name: 'story', status: 'info', summary: 'no narration: a voiceless film is told by its pictures', items: [] };
  const items = scriptNotes(script, { genre: film.settings?.genre });
  return {
    name: 'story',
    status: items.length ? 'warn' : 'pass',
    summary: items.length
      ? `${items.length} note(s) for the writer: ${items.map((n) => `${n.line ?? 'film'} ${n.kind}`).join(', ')}`
      : `${script.lines.length} lines: the hook is marked and early, no line runs past a breath, the ending does not sum up`,
    items,
  };
}

export async function run(film) {
  return storyCheck(film);
}
