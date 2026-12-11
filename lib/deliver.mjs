// Delivery and rebuilding (§6.13).
//
// deliver(film): the credits, subtitles and covers are written; every check runs, and delivery stops on a
// failure; then out/ holds <name>.mp4 (the master re-encoded for delivery), <name>.srt, the covers, CREDITS.md,
// LISTENING.md, TREATMENT.md and
// review/ (notes, gates, checks), and build.sh rebuilds it all with one command. In one-sentence mode the four
// gates are recorded as skipped, and the last line says no person has watched or listened.
//
// build(film, { offline }): timeline, render, mix, master, subtitles, covers, checks, from what is cached:
// voice and pictures are never made here. Offline, it stops before any network call, naming the first line or
// picture that is not cached.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { copyFile, cp, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { mix } from '../audio/mix.mjs';
import { composeScore, scoreBasis } from '../audio/music.mjs';
import { encodeFlac, readWav } from '../lib/wav.mjs';
import { masterAndMux } from '../audio/master.mjs';
import { makeTimeline } from '../audio/timeline.mjs';
import { materialize, voicePlan } from '../audio/voice/index.mjs';
import { filmCues } from '../checks/subtitles.mjs';
import { runChecks } from '../checks/index.mjs';
import { renderCovers } from '../engine/render/still.mjs';
import { makeStoryboard } from '../engine/render/storyboard.mjs';
import { encodeDelivery } from '../engine/render/encode.mjs';
import { renderFilm } from '../engine/render/queue.mjs';
import { writeSrt } from '../engine/subtitles/srt.mjs';
import { getAsset, readManifest } from '../images/library.mjs';
import { writeCredits } from './credits.mjs';
import { loadFilm } from './film.mjs';
import { subsetFonts } from './fonts.mjs';
import { gate, SKIPPED, STANDARD_GATES } from './gates.mjs';
import { writeListening } from './listening.mjs';

export const GATE4_PENDING = 'Gate 4 is pending: watch and listen on a phone using out/LISTENING.md';
export const EXPRESS_NOTICE = 'Express mode: no person has watched or listened to this film. Gates 1–4 were skipped. Watch it with out/LISTENING.md before you publish it.';

const COVER_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>scenedesk cover</title>
<link rel="icon" href="data:,">
<script src="/@scenedesk/engine/runtime/clock.js"></script>
<style>html, body { margin: 0; background: #000; overflow: hidden; }</style>
</head>
<body>
<script type="module" src="./cover.js"></script>
</body>
</html>
`;

export const BUILD_SH = `#!/bin/sh
# Rebuild this film from its sources and the cached voice and pictures: scenedesk build "$(dirname "$0")".
# SCENEDESK points at the scenedesk library (by default, the copy the skill keeps in the user's scenedesk folder).
exec node "\${SCENEDESK:-$HOME/.scenedesk/lib}/cli/scenedesk.mjs" build "$(dirname "$0")" "$@"
`;

const readJsonFile = (file, fallback) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : fallback);

/** The voice as FLAC beside its WAVs (lossless, a third of the size), so a film folder can be kept with its voice.
 *  Apple macOS `say` voices are skipped: Apple's macOS SLA forbids public sharing or redistribution of System Voices. */
async function keepVoice(film) {
  const index = readJsonFile(join(film.dir, 'voice', 'voice.json'), {});
  for (const [id, entry] of Object.entries(index)) {
    if (entry?.provider === 'system' && String(entry?.model ?? '').startsWith('say:')) continue;
    const wav = join(film.dir, 'voice', `${id}.wav`);
    if (existsSync(wav)) await encodeFlac(wav, join(film.dir, 'voice', `${id}.flac`));
  }
}

/** The cover page, when the film has a cover.js and no cover.html of its own. */
function ensureCoverPage(film) {
  if (existsSync(join(film.dir, 'cover.js')) && !existsSync(join(film.dir, 'cover.html'))) writeFileSync(join(film.dir, 'cover.html'), COVER_HTML);
}

async function writeSubtitles(film) {
  // a voiceless film has nothing to subtitle
  if (!film.timeline?.lines?.length) return null;
  await mkdir(join(film.dir, 'subtitles'), { recursive: true });
  return writeSrt(join(film.dir, 'subtitles', `${film.json.language}.srt`), filmCues(film));
}

/** Whether a composed score must be made again: missing, or made to another timeline, mood or seed. */
function scoreIsStale(film, cue) {
  const file = join(film.dir, cue.file);
  if (!existsSync(file)) return true;
  if (cue.composed.basis) return cue.composed.basis !== scoreBasis(film.timeline, cue.composed.mood, cue.composed.seed, cue.composed.world ?? 'pentatonic');
  // composed before the basis was kept: a score as long as the timeline still fits it
  const { channels, sampleRate } = readWav(file);
  return Math.abs(channels[0].length / sampleRate - film.timeline.duration) > 0.01;
}

/**
 * @param {string} filmDir
 * @param {{ onStep?: (step: string) => void, raster?: string }} [options]
 * @returns {Promise<{ files: string[], results: object[], gates: object[], lastLine: string }>}
 */
export async function deliver(filmDir, { onStep = () => {}, raster } = {}) {
  let film = loadFilm(filmDir);
  const out = join(film.dir, 'out');
  const mp4 = join(out, 'film.mp4');
  if (!existsSync(mp4)) throw new Error('there is no out/film.mp4 yet: render, mix and master it first (`scenedesk build <film>` does all of it)');
  onStep('credits');
  await writeCredits(film);
  onStep('subtitles');
  const srt = await writeSubtitles(film);
  if (existsSync(join(film.dir, 'cover.js'))) {
    onStep('covers');
    ensureCoverPage(film);
    await renderCovers(film.dir, { raster });
  }
  if (film.timeline) {
    // the shot list travels with the film in out/review/; a page that cannot be opened is a check's business, not this step's
    onStep('storyboard');
    await makeStoryboard(film, { raster }).catch(() => null);
  }
  onStep('checks');
  film = loadFilm(filmDir);
  const results = await runChecks(film);
  const failed = results.filter((r) => r.status === 'fail');
  if (failed.length) {
    const err = new Error(`delivery stopped: ${failed.length} check(s) failed: ${failed.map((r) => `${r.name} (${r.summary})`).join('; ')}`);
    err.results = results;
    throw err;
  }
  onStep('package');
  await keepVoice(film);
  const name = film.json.name;
  const files = [join(out, `${name}.mp4`)];
  await encodeDelivery(mp4, files[0]);
  if (srt) {
    files.push(join(out, `${name}.srt`));
    await copyFile(srt, files.at(-1));
  }
  if (existsSync(join(film.dir, 'TREATMENT.md'))) {
    files.push(join(out, 'TREATMENT.md'));
    copyFileSync(join(film.dir, 'TREATMENT.md'), files.at(-1));
  }
  files.push(await writeListening(film), join(out, 'CREDITS.md'));
  const buildSh = join(film.dir, 'build.sh');
  writeFileSync(buildSh, BUILD_SH);
  chmodSync(buildSh, 0o755);
  let lastLine = GATE4_PENDING;
  if ((film.settings.mode ?? 'express') !== 'gated') {
    const names = [...STANDARD_GATES, ...(film.settings.gates ?? []).map((g) => g.name)];
    const done = existsSync(join(film.dir, 'review', 'gates.json')) ? JSON.parse(readFileSync(join(film.dir, 'review', 'gates.json'), 'utf8')) : [];
    for (const g of names.filter((n) => STANDARD_GATES.includes(n))) {
      if (!done.some((d) => d.gate === g)) await gate(film.dir, g, SKIPPED, 'express mode', { express: true });
    }
    lastLine = EXPRESS_NOTICE;
  }
  if (existsSync(join(film.dir, 'review'))) {
    mkdirSync(join(out, 'review'), { recursive: true });
    // fs.promises.cp, not a recursive cpSync: on Windows that copies nothing, or crashes, on a path outside ASCII
    // (a film in a folder named in Chinese; nodejs/node#61878)
    await cp(join(film.dir, 'review'), join(out, 'review'), { recursive: true });
  }
  const gates = existsSync(join(film.dir, 'review', 'gates.json')) ? JSON.parse(readFileSync(join(film.dir, 'review', 'gates.json'), 'utf8')) : [];
  return { files, results, gates, lastLine };
}

/** Restore the film's pictures from the asset library; offline, name the first one that is missing. */
function restorePictures(film) {
  const manifest = readManifest(film);
  for (const [name, a] of Object.entries(manifest.assets ?? {})) {
    const target = join(film.dir, 'art', a.file ?? `assets/${name}.png`);
    if (existsSync(target)) continue;
    const asset = a.id ? getAsset(a.id) : null;
    if (!asset) throw new Error(`the picture '${name}' is neither in the film nor in the asset library; this build only uses cached pictures`);
    mkdirSync(join(target, '..'), { recursive: true });
    copyFileSync(asset.path, target);
  }
}

/**
 * @param {string} filmDir
 * @param {{ offline?: boolean, raster?: string, onStep?: (step: string) => void, signal?: AbortSignal }} [options]
 */
export async function build(filmDir, { offline = false, raster, onStep = () => {}, signal } = {}) {
  let film = loadFilm(filmDir);
  // a voiceless film cut to a beat grid keeps the timeline it was made with (`scenedesk timeline --bpm --duration`)
  const voiceless = !film.script?.lines?.length && Array.isArray(film.timeline?.beats) && film.timeline.beats.length > 0;
  if (!film.script?.lines?.length && !voiceless) throw new Error('the script has no lines yet: write script.json first (`scenedesk script` shows the format), or cut a voiceless film to a beat grid (`scenedesk timeline <film> --bpm <n> --duration <s>`)');
  if (!voiceless) {
    onStep('voice');
    const recorded = existsSync(join(film.dir, 'voice', 'voice.json')) ? JSON.parse(readFileSync(join(film.dir, 'voice', 'voice.json'), 'utf8')) : {};
    const allRecorded = film.script.lines.every((l) => recorded[l.id]?.provider === 'recording' && existsSync(join(film.dir, 'voice', `${l.id}.wav`)));
    if (!allRecorded) {
      const plan = await voicePlan(film);
      if (plan.items.length) {
        throw new Error(`line ${plan.items[0].line} is not in the voice cache${offline ? ' (offline)' : ''}; this build only uses what is cached. Make it with \`scenedesk voice plan\` and \`scenedesk voice synth\``);
      }
      await materialize(film, plan.voice);
    }
  }
  onStep('pictures');
  restorePictures(film);
  if (!voiceless) {
    onStep('timeline');
    await makeTimeline(film);
    film = loadFilm(filmDir);
  }
  onStep('render');
  // the fonts are subset to what the film draws now, as `scenedesk render` does: a subset left from before a text
  // changed lacks its new characters, and they would be drawn as boxes
  await subsetFonts(film);
  await renderFilm({ filmDir: film.dir, raster, signal });
  // a score composed in code is not kept as audio: it is composed again, from its mood and seed, to this timeline,
  // when it is missing or was composed to another one
  for (const cue of readJsonFile(join(film.dir, 'music', 'cues.json'), [])) {
    if (cue.composed && scoreIsStale(film, cue)) {
      onStep('music');
      await composeScore(film, { mood: cue.composed.mood, world: cue.composed.world, seed: cue.composed.seed });
      film = loadFilm(filmDir);
    }
  }
  onStep('mix');
  await mix(film);
  onStep('master');
  await masterAndMux(film, { picture: join(film.dir, 'out', 'picture.mp4'), out: join(film.dir, 'out', 'film.mp4'), comment: film.settings.labels?.aiGenerated });
  onStep('subtitles');
  await writeSubtitles(film);
  if (existsSync(join(film.dir, 'cover.js'))) {
    onStep('covers');
    ensureCoverPage(film);
    await renderCovers(film.dir, { raster });
  }
  onStep('credits');
  await writeCredits(film);
  onStep('checks');
  const results = await runChecks(loadFilm(filmDir));
  return { results, failed: results.filter((r) => r.status === 'fail') };
}
