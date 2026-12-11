// The listening checklist (out/LISTENING.md, §6.12): the moments a person should listen to on a phone before the
// film goes out, as `mm:ss — what to listen for`, in order: the end of the hook and each chapter start; each music
// cue in and out; each transition sound; each bed in and out; each line the speech check flagged or judged to sound
// as written; the last 5 s.
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { resolveAnchor } from '../engine/runtime/anchors.js';

const readJson = (file, fallback) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : fallback);
export const mmss = (t) => `${String(Math.floor(Math.max(0, t) / 60)).padStart(2, '0')}:${String(Math.floor(Math.max(0, t) % 60)).padStart(2, '0')}`;

/** The checklist's moments: [{ t, what }], in order. */
export function listeningMoments(film) {
  const tl = film.timeline;
  if (!tl) throw new Error('the film has no timeline yet');
  const at = (spec) => (typeof spec === 'number' ? spec : resolveAnchor(spec, tl));
  const out = [];
  const hook = (tl.marks ?? []).find((m) => m.kind === 'hook');
  if (hook) out.push({ t: hook.end, what: `the hook ends ("${hook.phrase}"): has the viewer been given a reason to stay?` });
  for (const c of tl.chapters ?? []) out.push({ t: c.start, what: `chapter ${c.title ? `"${c.title}"` : c.id} begins: does the sound mark the turn?` });
  for (const cue of readJson(join(film.dir, 'music', 'cues.json'), [])) {
    out.push({ t: at(cue.from ?? cue.at ?? 0), what: `music in (${cue.id}): ${cue.meaning ?? cue.why ?? ''}; is the voice clear over it?` });
    out.push({ t: at(cue.to ?? 'film.end'), what: `music out (${cue.id}): does it end, not stop?` });
  }
  for (const p of readJson(join(film.dir, 'sound', 'foley.json'), []).filter((x) => String(x.type).startsWith('transition:') || x.layer === 'sting')) {
    out.push({ t: p.t, what: `${p.type.replace('transition:', '')} (${p.sound}): in time with the picture, and not too loud?` });
  }
  for (const b of readJson(join(film.dir, 'sound', 'beds.plan.json'), [])) {
    out.push({ t: at(b.from), what: `bed in: ${b.id} (${b.sound}): ${b.why ?? ''}` });
    out.push({ t: at(b.to), what: `bed out: ${b.id}: does it leave smoothly?` });
  }
  const speech = readJson(join(film.dir, 'review', 'checks', 'speech.json'), null);
  for (const item of speech?.items ?? []) {
    const line = tl.lines.find((l) => l.id === item.line);
    if (line) out.push({ t: line.start, what: `line ${item.line}: the speech check expected "${item.expected}" and heard "${item.medium ?? item.small}"; is it said right?` });
  }
  // a difference the check judged to sound as written is not a warning, but a person still hears it once
  for (const item of speech?.soundAlike ?? []) {
    const line = tl.lines.find((l) => l.id === item.line);
    if (line) out.push({ t: line.start, what: `line ${item.line}: written "${item.expected}", transcribed "${item.heard}", which the speech check judged to sound the same; does it?` });
  }
  out.push({ t: Math.max(0, tl.duration - 5), what: 'the last 5 s: does the film end where the sound ends, without a cut-off?' });
  return out.filter((m) => Number.isFinite(m.t)).sort((a, b) => a.t - b.t);
}

export async function writeListening(film) {
  const lines = [
    `# Listening: ${film.json.title}`,
    '',
    'Listen on a phone, at a normal volume, then on headphones. Tick each line, or write what to change next to it.',
    '',
    ...listeningMoments(film).map((m) => `- [ ] ${mmss(m.t)} — ${m.what}`),
  ];
  await mkdir(join(film.dir, 'out'), { recursive: true });
  const file = join(film.dir, 'out', 'LISTENING.md');
  await writeFile(file, `${lines.join('\n')}\n`);
  return file;
}
