// Speech (§6.12): each line is cut from the master (from 0.1 s before it to 0.1 s after), transcribed offline
// with faster-whisper small, and compared with its script; a line that differs is heard again with medium
// (when it is installed). Differences are warnings for a person to listen to: a mispronounced name, a number
// read wrong, a word the music covers. Chinese is compared by sound (pinyin), so a homophone the recogniser wrote
// is not a difference; without pypinyin in the Python environment it is compared by characters, and says so. The
// script is never edited to match what was heard.
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { libRoot } from '../lib/home.mjs';
import { runPython } from '../lib/py.mjs';
import { readWav, writeWav } from '../lib/wav.mjs';

const SCRIPT = join(libRoot(), 'audio', 'py', 'speech_check.py');
const SR = 48000;

export async function speechCheck(film, { audio, models = ['small', 'medium'] } = {}) {
  const file = audio ?? [join(film.dir, 'mix', 'master.wav'), join(film.dir, 'mix', 'premaster.wav'), join(film.dir, 'mix', 'voice.wav')].find(existsSync);
  const lines = (film.timeline?.lines ?? []).filter((l) => l.audio && String(l.text ?? '').trim());
  if (!file || lines.length === 0) return { name: 'speech', status: 'info', summary: 'no narration to check yet', items: [] };
  const { channels } = readWav(file);
  const mono = Float32Array.from(channels[0], (v, i) => (channels.length > 1 ? (v + channels[1][i]) / 2 : v));
  const language = String(film.json.language ?? 'en').split('-')[0];
  const temp = mkdtempSync(join(tmpdir(), 'scenedesk-speech-'));
  try {
    const items = lines.map((l, k) => {
      const a = Math.max(0, Math.round((l.start - 0.1) * SR));
      const b = Math.min(mono.length, Math.round((l.end + 0.1) * SR));
      const path = join(temp, `${k}.wav`);
      writeWav(path, [mono.slice(a, b)]);
      return { audio: path, expected: l.text };
    });
    const available = models.filter((m) => existsSync(join(libRoot(), 'models', 'whisper', m)));
    if (available.length === 0) return { name: 'speech', status: 'info', summary: 'no speech model installed (`scenedesk setup`)', items: [] };
    const first = (await runPython(SCRIPT, { op: 'compare', lib: libRoot(), language, model: available[0], items })).results;
    const differing = first.map((r, k) => ({ r, k })).filter(({ r }) => r.differences.length > 0);
    let second = [];
    if (differing.length && available[1]) second = (await runPython(SCRIPT, { op: 'compare', lib: libRoot(), language, model: available[1], items: differing.map(({ k }) => items[k]) })).results;
    const marks = film.timeline?.marks ?? [];
    const out = [];
    differing.forEach(({ r, k }, j) => {
      const line = lines[k];
      const again = second[j];
      if (again && again.differences.length === 0) return; // medium heard it as written: small misheard
      const diffs = (again ?? r).differences;
      const phrases = marks.filter((m) => m.line === line.id).map((m) => String(m.phrase));
      out.push({
        line: line.id,
        expected: diffs.map((d) => d.expected).filter(Boolean).join(' / '),
        small: r.differences.map((d) => d.heard).filter(Boolean).join(' / '),
        medium: again ? again.differences.map((d) => d.heard).filter(Boolean).join(' / ') : null,
        inKeyPhrase: diffs.some((d) => d.expected && phrases.some((p) => p.includes(d.expected) || d.expected.includes(p))),
      });
    });
    const by = first[0]?.by ?? 'words';
    const note = by === 'characters' ? ' (compared character by character, so a homophone counts: run `scenedesk setup` to compare Chinese by sound)' : '';
    return {
      name: 'speech',
      status: out.length ? 'warn' : 'pass',
      summary: (out.length ? `listen to ${out.length} line(s): ${out.map((o) => `${o.line} expected "${o.expected}", heard "${o.medium ?? o.small}"${o.inKeyPhrase ? ' (a key phrase)' : ''}`).join('; ')}` : `${lines.length} line(s) heard as written`) + note,
      compared: by,
      items: out,
    };
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

export const run = (film) => speechCheck(film);
