// `scenedesk notes <film>`: the review notes taken in the preview. `--all` includes resolved ones.
// `scenedesk notes <film> resolve <id> "<how>"` marks one resolved; it is never deleted.
import { listNotes, resolveNote } from '../../lib/notes.mjs';
import { command, UsageError } from '../command.mjs';

const USAGE = 'usage: scenedesk notes <film> [--all] | scenedesk notes <film> resolve <id> "<how it was resolved>"';
const clock = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(2).padStart(5, '0')}`;

export const summary = 'the review notes taken in the preview, and resolving them';

export const run = command('notes', USAGE, { positionals: [1, 4], options: { all: { type: 'boolean' }, json: { type: 'boolean' } } }, async ({ values, positionals }, { stdout }) => {
  const [dir, action, id, how] = positionals;
  if (action === 'resolve') {
    if (!id || !how) throw new UsageError('resolve needs a note id and how it was resolved');
    const note = await resolveNote(dir, id, how);
    stdout.write(`resolved ${note.id}: ${note.resolution}\n`);
    return 0;
  }
  if (action !== undefined) throw new UsageError(`unknown action '${action}'`);
  const notes = await listNotes(dir, { all: values.all });
  if (values.json) {
    stdout.write(`${JSON.stringify(notes, null, 2)}\n`);
    return 0;
  }
  if (notes.length === 0) stdout.write(values.all ? 'no notes\n' : 'no open notes\n');
  for (const n of notes) stdout.write(`${n.id}  ${clock(n.t)}  frame ${n.frame}  ${n.shot ?? '-'}  ${n.status}  ${n.text}${n.resolution ? `  → ${n.resolution}` : ''}\n`);
  return 0;
});
