// `scenedesk timeline <film>`: timeline.json from the voice (and mix/voice.wav for the preview). Lines without
// word times from their provider are aligned with speech recognition. `--estimate` makes a draft from reading
// speed before any voice exists, so shots can be laid out and previewed early.
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { beatTimeline, buildBeatGrid } from '../../audio/beats.mjs';
import { makeTimeline } from '../../audio/timeline.mjs';
import { hookCheck } from '../../checks/hook.mjs';
import { writeCheck } from '../../lib/checks.mjs';
import { loadFilm } from '../../lib/film.mjs';
import { command, UsageError } from '../command.mjs';

const USAGE = 'usage: scenedesk timeline <film> [--estimate] [--model small|medium] [--bpm <n>] [--duration <sec>] [--beats-per-bar <n>]';

export const summary = 'timeline.json from the voice, from reading speed, or from a beat grid';

export const run = command(
  'timeline',
  USAGE,
  {
    positionals: [1, 1],
    options: {
      estimate: { type: 'boolean' },
      model: { type: 'string' },
      bpm: { type: 'string' },
      duration: { type: 'string' },
      'beats-per-bar': { type: 'string' },
    },
  },
  async ({ values, positionals }, { stdout }) => {
    if (values.model && !['small', 'medium'].includes(values.model)) throw new UsageError('--model must be small or medium');
    const bpm = values.bpm !== undefined ? Number(values.bpm) : undefined;
    const duration = values.duration !== undefined ? Number(values.duration) : undefined;
    const beatsPerBar = values['beats-per-bar'] !== undefined ? Number(values['beats-per-bar']) : 4;
    if (bpm !== undefined && (!Number.isFinite(bpm) || bpm <= 0)) throw new UsageError('--bpm must be a positive number');
    if (duration !== undefined && (!Number.isFinite(duration) || duration <= 0)) throw new UsageError('--duration must be a positive number');

    const loaded = loadFilm(positionals[0]);
    let timeline;
    if (bpm !== undefined && duration !== undefined && !(loaded.script?.lines?.length > 0)) {
      timeline = beatTimeline({ bpm, duration, beatsPerBar });
      await writeFile(join(loaded.dir, 'timeline.json'), `${JSON.stringify(timeline, null, 2)}\n`);
      stdout.write(`timeline: beat grid ${bpm} bpm, ${timeline.beats.length} beats, ${timeline.duration.toFixed(2)} s\n`);
    } else {
      timeline = await makeTimeline(loaded, { estimate: values.estimate, model: values.model, onProgress: (t) => stdout.write(`${t}\n`) });
      if (bpm !== undefined) {
        Object.assign(timeline, buildBeatGrid({ bpm, duration: duration ?? timeline.duration, beatsPerBar }));
        await writeFile(join(loaded.dir, 'timeline.json'), `${JSON.stringify(timeline, null, 2)}\n`);
      }
      stdout.write(`timeline: ${timeline.lines.length} lines, ${timeline.duration.toFixed(2)} s${timeline.draft ? ' (draft from reading speed)' : ''}${bpm ? ` (${bpm} bpm grid)` : ''}\n`);
    }
    const film = loadFilm(positionals[0]);
    const hook = hookCheck(film);
    await writeCheck(film.dir, hook);
    stdout.write(`hook: ${hook.summary}\n`);
    return hook.status === 'fail' ? 1 : 0;
  },
);
