// `scenedesk preview <film>`: the scrub preview in your own browser, with the voice or the mix, and notes taken
// with N (§6.9). It runs until Ctrl-C.
import { execFile } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { filmServer } from '../../engine/render/page-settings.mjs';
import { loadFilm } from '../../lib/film.mjs';
import { subsetFonts } from '../../lib/fonts.mjs';
import { addNote } from '../../lib/notes.mjs';
import { command } from '../command.mjs';

const USAGE = 'usage: scenedesk preview <film> [--open]';

/** Start the preview server for a film. Resolves with { url, close }. */
export async function startPreview(dir) {
  const film = loadFilm(dir);
  await subsetFonts(film);
  const timelineFile = join(film.dir, 'timeline.json');
  const duration = () => (existsSync(timelineFile) ? JSON.parse(readFileSync(timelineFile, 'utf8')).duration : 0);
  const server = await filmServer(film.dir, { onNote: (note) => addNote(film.dir, note, { duration: duration(), fps: film.json.fps }) });
  return { url: `${server.url}/@scenedesk/engine/preview/`, close: server.close, server };
}

export const summary = 'the scrub preview in your own browser';

export const run = command('preview', USAGE, { positionals: [1, 1], options: { open: { type: 'boolean' } } }, async ({ values, positionals }, { stdout }) => {
  const preview = await startPreview(positionals[0]);
  stdout.write(`preview: ${preview.url}\nPress N in the preview to note a moment. Ctrl-C stops the preview.\n`);
  if (values.open) {
    if (process.platform === 'darwin') execFile('open', [preview.url], () => {});
    else if (process.platform === 'win32') execFile('cmd', ['/c', 'start', '', preview.url], () => {});
    else execFile('xdg-open', [preview.url], () => {});
  }
  await new Promise((resolve) => {
    const stop = () => resolve();
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  });
  await preview.close();
  return 0;
});
