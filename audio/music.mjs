// Music cues (§6.1, §6.14): music/cues.json is the spotting record, one entry per cue:
//   [{ id, file, from, to, at, fadeIn, fadeOut, gainDb, why, meaning }]
//   file  relative to the film folder;  at  where the file's start lands (an anchor or seconds);
//   from, to  the stretch of the film it plays over;  why, meaning  required: what the music is doing there
// Every file needs an entry in music/licenses.json: { <file>: { title, author, licence, url, attribution } }.
// Music steps 12 dB aside under every line.
import { existsSync, readFileSync } from 'node:fs';
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import { resolveAnchor } from '../engine/runtime/anchors.js';
import { canonicalJson, sha256 } from '../lib/hash.mjs';
import { resolveUserAudioPath, userAudioDir } from '../lib/home.mjs';
import { decodeAudio, writeWav } from '../lib/wav.mjs';
import { MOODS, WORLDS, compose } from './compose.mjs';
import { SR } from './dsp.mjs';
import { duckGain } from './ducking.mjs';

const at = (spec, timeline) => (typeof spec === 'number' ? spec : resolveAnchor(spec, timeline));

/** The film's music cues, checked: every cue says why, and every file is licensed. */
export function readMusicCues(film) {
  const file = join(film.dir, 'music', 'cues.json');
  if (!existsSync(file)) return [];
  const cues = JSON.parse(readFileSync(file, 'utf8'));
  const licFile = join(film.dir, 'music', 'licenses.json');
  const licences = existsSync(licFile) ? JSON.parse(readFileSync(licFile, 'utf8')) : {};
  for (const cue of cues) {
    if (!cue.id || !cue.file) throw new Error('every music cue needs an id and a file');
    if (!cue.why || !cue.meaning) throw new Error(`music cue ${cue.id} needs a why and a meaning: what the music does there`);
    const lic = licences[cue.file];
    if (!lic || !lic.licence) throw new Error(`music file ${cue.file} has no licence entry in music/licenses.json (title, author, licence, url, attribution)`);
    if (!existsSync(join(film.dir, cue.file))) throw new Error(`music file ${cue.file} is missing`);
  }
  return cues;
}

/**
 * The music stem, stereo.
 * @param {object} film
 * @param {object[]} cues
 * @param {object} timeline
 */
export async function renderMusic(film, cues, timeline) {
  const n = Math.round(timeline.duration * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const defaultDuck = typeof film?.settings?.sound?.music?.duck === 'number' ? film.settings.sound.music.duck : -12;
  const duckers = new Map();
  const duckerFor = (depth) => {
    const key = Number(depth);
    if (!duckers.has(key)) duckers.set(key, key === 0 ? () => 0 : duckGain(timeline, { depth: key }));
    return duckers.get(key);
  };
  for (const cue of cues) {
    const duck = duckerFor(typeof cue.duck === 'number' ? cue.duck : defaultDuck);
    const { channels } = await decodeAudio(join(film.dir, cue.file), { channels: 2 });
    const [cl, cr] = [channels[0], channels[1] ?? channels[0]];
    const start = at(cue.at ?? cue.from ?? 0, timeline);
    const from = Math.max(0, at(cue.from ?? cue.at ?? 0, timeline));
    const to = Math.min(timeline.duration, cue.to === undefined ? timeline.duration : at(cue.to, timeline));
    const g = 10 ** ((cue.gainDb ?? -8) / 20);
    const fi = Math.max(1, (cue.fadeIn ?? 1) * SR);
    const fo = Math.max(1, (cue.fadeOut ?? 2) * SR);
    const a = Math.round(from * SR);
    const b = Math.round(to * SR);
    const offset = Math.round(start * SR);
    for (let i = a; i < b; i++) {
      const k = i - offset;
      if (k < 0 || k >= cl.length) continue;
      const fade = Math.min(1, (i - a) / fi) * Math.min(1, (b - i) / fo);
      const gain = g * fade * 10 ** (duck(i / SR) / 20);
      L[i] += cl[k] * gain;
      R[i] += cr[k] * gain;
    }
  }
  return [L, R];
}

const readJson = (file, fallback) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : fallback);

async function saveCue(film, cue, licence) {
  const dir = join(film.dir, 'music');
  await mkdir(dir, { recursive: true });
  const cues = readJson(join(dir, 'cues.json'), []).filter((c) => c.id !== cue.id);
  cues.push(cue);
  const licences = readJson(join(dir, 'licenses.json'), {});
  licences[cue.file] = licence;
  await writeFile(join(dir, 'cues.json'), `${JSON.stringify(cues, null, 2)}\n`);
  await writeFile(join(dir, 'licenses.json'), `${JSON.stringify(licences, null, 2)}\n`);
}

const SCORE_MARKS = new Set(['pause', 'phase', 'portal', 'step']);

/**
 * What a composed score was made to: the timeline's length, lines, chapters, beat grid and the marks the music
 * follows, with the mood and the seed. A build composes the score again when this changes (a line said again moves
 * what follows it; a milestone moved in the data moves its chime).
 */
export function scoreBasis(timeline, mood, seed, world = 'pentatonic') {
  return sha256(canonicalJson({
    duration: timeline.duration,
    lines: (timeline.lines ?? []).map((l) => [l.id, l.start, l.end, l.chapter ?? null]),
    chapters: (timeline.chapters ?? []).map((c) => [c.id, c.start, c.end]),
    grid: [timeline.bpm ?? null, timeline.beatsPerBar ?? null, timeline.beats ?? null],
    // the marks a world follows: a pause (silence), a phase (an act of the anthem), a portal or a step (the arc and
    // the chimes of chrono-pulse); a pause keeps its old form, so a score composed before steps counted stays valid
    marks: (timeline.marks ?? []).filter((m) => SCORE_MARKS.has(m.kind)).map((m) => (m.kind === 'pause' ? [m.start, m.end] : [m.kind, m.name ?? null, m.start, m.end])),
    mood,
    world,
    seed,
  }));
}

/**
 * Compose the film's score in code, to its timeline, and spot it: music/score.wav, a cue covering the film,
 * and its licence (the film's own, CC0).
 * @param {object} film from loadFilm(), with a timeline
 * @param {{ mood?: string, world?: string, seed?: number, gainDb?: number }} [options] the mood & world default
 *   to the film's sound.music, then the style's
 */
export async function composeScore(film, { mood, world, seed, gainDb } = {}) {
  if (!film.timeline) throw new Error('the film has no timeline yet: run `scenedesk timeline` (or `--estimate` for a draft)');
  const chosen = mood ?? film.settings.sound?.music?.mood ?? 'calm';
  const chosenWorld = world ?? film.settings.sound?.music?.world ?? 'pentatonic';
  if (!MOODS[chosen]) throw new Error(`no mood called '${chosen}'; there are ${Object.keys(MOODS).join(', ')}`);
  if (!WORLDS[chosenWorld]) throw new Error(`no sound world called '${chosenWorld}'; there are ${Object.keys(WORLDS).join(', ')}`);
  const s = seed ?? film.json.seed ?? 1;
  const score = compose(film.timeline, { mood: chosen, world: chosenWorld, seed: s });
  await mkdir(join(film.dir, 'music'), { recursive: true });
  writeWav(join(film.dir, 'music', 'score.wav'), [score.left, score.right]);
  // composed again (a new mood, or a fresh build): the span, the fades and the level a film gave its cue stay
  const prev = readMusicCues(film).find((c) => c.id === 'score' && c.file === 'music/score.wav');
  const cue = {
    id: 'score', file: 'music/score.wav', at: prev?.at ?? 0, from: prev?.from ?? 0, to: prev?.to ?? 'film.end',
    fadeIn: prev?.fadeIn ?? 0, fadeOut: prev?.fadeOut ?? 0, gainDb: gainDb ?? prev?.gainDb ?? -5,
    why: `a ${chosenWorld} score written to this film's timeline (${score.plan.length} sections), shaped to its pacing`,
    meaning: `${chosen} (${chosenWorld}): ${WORLDS[chosenWorld]}`,
    composed: { mood: chosen, world: chosenWorld, seed: s, plan: score.plan, basis: scoreBasis(film.timeline, chosen, s, chosenWorld) },
  };
  await saveCue(film, cue, {
    title: `${film.json.title} (score)`,
    author: 'scenedesk (composed in code for this film)',
    licence: 'CC0-1.0',
    url: '',
    attribution: '',
  });
  return { file: join(film.dir, cue.file), cue };
}

/**
 * Add a music file the user brings, with its licence, as a cue.
 * @param {object} film
 * @param {string} source the audio file
 * @param {{ id?: string, title: string, author: string, licence: string, url?: string, attribution?: string,
 *   from?: string | number, to?: string | number, at?: string | number, gainDb?: number, fadeIn?: number,
 *   fadeOut?: number, why: string, meaning: string }} o
 */
export async function addMusic(film, source, o) {
  for (const k of ['title', 'author', 'licence', 'why', 'meaning']) if (!o[k]) throw new Error(`adding music needs --${k}`);
  let resolvedSource = source;
  if (String(source).startsWith('user:')) {
    const extRoot = userAudioDir();
    if (!extRoot) throw new Error(`no local audio folder configured for '${source}'; set one with \`scenedesk library audio-dir <folder>\``);
    resolvedSource = resolveUserAudioPath(extRoot, String(source).slice(5));
  }
  if (!existsSync(resolvedSource)) throw new Error(`${resolvedSource} does not exist`);
  const id = o.id ?? (basename(resolvedSource, extname(resolvedSource)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'track');
  const file = `music/${id}${extname(resolvedSource).toLowerCase()}`;
  await mkdir(join(film.dir, 'music'), { recursive: true });
  await copyFile(resolvedSource, join(film.dir, file));
  const num = (v) => (v === undefined ? undefined : Number.isFinite(Number(v)) ? Number(v) : v);
  const cue = {
    id, file, at: num(o.at ?? o.from ?? 0), from: num(o.from ?? 0), to: num(o.to ?? 'film.end'),
    fadeIn: o.fadeIn ?? 1, fadeOut: o.fadeOut ?? 2, gainDb: o.gainDb ?? -8,
    ...(typeof o.duck === 'number' ? { duck: o.duck } : {}),
    why: o.why, meaning: o.meaning,
  };
  await saveCue(film, cue, { title: o.title, author: o.author, licence: o.licence, url: o.url ?? '', attribution: o.attribution ?? '' });
  return { file: join(film.dir, file), cue };
}
