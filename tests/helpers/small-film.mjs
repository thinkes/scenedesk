// A small delivered-film fixture shared by the delivery tests: one spoken line (a tone), a timeline and a score.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { newFilm } from '../../lib/film.mjs';
import { writeWav } from '../../lib/wav.mjs';
import { readJson, tmpDir, writeJson } from './index.mjs';

const SR = 48000;

/** A small film with one spoken line (a tone), a timeline and a score: everything but the picture. */
export async function smallFilm(name = 'film', root = tmpDir('deliver')) {
  const dir = join(root, name);
  await newFilm(dir, { style: 'ink-wash', lang: 'en' });
  const json = readJson(dir, 'film.json');
  json.size = [480, 270];
  writeJson(join(dir, 'film.json'), json);
  writeJson(join(dir, 'script.json'), { title: 'A test', language: 'en', chapters: [{ id: 'c1', title: 'One' }], lines: [{ id: 'l01', chapter: 'c1', text: 'A horse ran away.', marks: [{ kind: 'hook', phrase: 'ran away' }] }] });
  mkdirSync(join(dir, 'voice'), { recursive: true });
  const line = new Float32Array(2 * SR);
  for (let i = 0; i < line.length; i++) line[i] = 0.1 * Math.sin((2 * Math.PI * 180 * i) / SR + 3 * Math.sin((2 * Math.PI * 5 * i) / SR));
  writeWav(join(dir, 'voice', 'l01.wav'), [line]);
  writeJson(join(dir, 'voice', 'voice.json'), { l01: { provider: 'recording', model: 'recording', words: null, sampleRate: SR, duration: 2, text: 'A horse ran away.' } });
  writeJson(join(dir, 'timeline.json'), {
    version: 1, duration: 4, gaps: { lead: 0.5, line: 0.25, chapter: 0.8, tail: 1.5 },
    lines: [{ id: 'l01', chapter: 'c1', text: 'A horse ran away.', start: 0.5, end: 2.5, in: 0, audio: 'voice/l01.wav', words: [{ text: 'A', start: 0.5, end: 0.7 }, { text: 'horse', start: 0.7, end: 1.3 }, { text: 'ran', start: 1.3, end: 1.8 }, { text: 'away', start: 1.8, end: 2.5 }] }],
    chapters: [{ id: 'c1', title: 'One', start: 0.5, end: 2.5 }],
    marks: [{ kind: 'hook', line: 'l01', phrase: 'ran away', start: 1.3, end: 2.5 }],
  });
  writeJson(join(dir, 'music', 'cues.json'), [{ id: 'theme', file: 'music/theme.wav', from: 0, to: 'film.end', at: 0, gainDb: -8, why: 'a test', meaning: 'calm' }]);
  writeJson(join(dir, 'music', 'licenses.json'), { 'music/theme.wav': { title: 'Theme', author: 'scenedesk contributors', licence: 'CC0-1.0', url: '', attribution: '' } });
  const theme = new Float32Array(4 * SR);
  for (let i = 0; i < theme.length; i++) theme[i] = 0.05 * Math.sin((2 * Math.PI * 220 * i) / SR);
  writeWav(join(dir, 'music', 'theme.wav'), [theme, theme]);
  return dir;
}
