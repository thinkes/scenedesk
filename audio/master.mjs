// Mastering (§6.14): the premaster brought to the delivery loudness, measured, not guessed. The gain that moves
// the integrated loudness to the target is applied; if the true peak then rises above the ceiling, a limiter
// runs at 192 kHz (so it sees inter-sample peaks); the result is measured again, corrected once, and refused
// unless it is within 0.5 LU of the target and under the ceiling. The film is delivered as AAC, whose encoding
// raises the true peak (by up to about 1 dB at 256 kbps), so the limiter works LOSSY_MARGIN below the ceiling:
// the MP4, not just the WAV, stays under it. Then the picture and the master are muxed.
import { existsSync } from 'node:fs';
import { rename, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { measureLoudness, probeDuration, runFfmpeg } from '../lib/ffmpeg.mjs';
import { madeSources, recordMade } from '../lib/made.mjs';

const fmt = (n) => (Number.isFinite(n) ? n.toFixed(1) : String(n));

async function render(input, out, gainDb, limit) {
  const chain = [`volume=${gainDb.toFixed(3)}dB`];
  if (limit !== null) chain.push('aresample=192000', `alimiter=limit=${(10 ** (limit / 20)).toFixed(5)}:attack=1:release=50:level=false`, 'aresample=48000');
  await runFfmpeg(['-y', '-i', input, '-af', chain.join(','), '-ar', '48000', '-c:a', 'pcm_f32le', out]);
}

/**
 * @param {object} film from loadFilm()
 * @param {{ input?: string, out?: string, target?: number, ceiling?: number }} [options]
 * @returns {Promise<{ out: string, before: object, after: object, gainDb: number, limited: boolean }>}
 */
/** How far below the ceiling the master is limited, for the lossy encoding that follows (dB). */
export const LOSSY_MARGIN = 1;

export async function master(film, { input, out, target, ceiling, margin = LOSSY_MARGIN } = {}) {
  const src = input ?? join(film.dir, 'mix', 'premaster.wav');
  if (!existsSync(src)) throw new Error(`${src} does not exist: run \`scenedesk mix\` first`);
  const dest = out ?? join(film.dir, 'mix', 'master.wav');
  const goal = target ?? film.settings.loudness?.integrated ?? -14;
  const tpMax = ceiling ?? film.settings.loudness?.truePeak ?? -1;
  const limit = tpMax - margin;
  const before = await measureLoudness(src);
  if (!Number.isFinite(before.integrated)) throw new Error('the premaster is silent; there is nothing to master');
  const temp = `${dest}.${process.pid}.tmp.wav`;
  let gain = goal - before.integrated;
  let limited = false;
  await render(src, temp, gain, null);
  let after = await measureLoudness(temp);
  if (after.truePeak > limit) {
    limited = true;
    await render(src, temp, gain, limit - 0.5);
    after = await measureLoudness(temp);
  }
  if (Math.abs(after.integrated - goal) > 0.3) {
    gain += goal - after.integrated;
    await render(src, temp, gain, limited || after.truePeak > limit ? limit - 0.5 : null);
    after = await measureLoudness(temp);
    if (after.truePeak > limit) {
      limited = true;
      await render(src, temp, gain, limit - 0.5);
      after = await measureLoudness(temp);
    }
  }
  if (!(Math.abs(after.integrated - goal) <= 0.5 && after.truePeak <= tpMax)) {
    await rm(temp, { force: true });
    throw new Error(`mastering missed: ${fmt(after.integrated)} LUFS (target ${goal} ± 0.5), true peak ${fmt(after.truePeak)} dBTP (ceiling ${tpMax})`);
  }
  await rename(temp, dest);
  return { out: dest, before, after, gainDb: gain, limited };
}

/**
 * Master, then mux, then measure the MP4 itself: when the AAC encoding has pushed its true peak over the
 * ceiling, master again with that much more margin and mux again (at most three times). The delivered file is
 * what is measured, so no guess about an encoder survives into the film.
 * @returns {Promise<{ master: object, out: string, truePeak: number, tries: number }>}
 */
export async function masterAndMux(film, { picture, out, comment } = {}) {
  const tpMax = film.settings.loudness?.truePeak ?? -1;
  let margin = LOSSY_MARGIN;
  for (let tries = 1; ; tries++) {
    const m = await master(film, { margin });
    const file = await mux(picture, m.out, out, { fps: film.json.fps ?? 24, comment });
    const { truePeak } = await measureLoudness(file);
    if (truePeak <= tpMax || tries === 3) {
      // the film itself is recorded as made from its sources, for `scenedesk status`
      if (resolve(file) === resolve(join(film.dir, 'out', 'film.mp4'))) recordMade(film.dir, 'out/film.mp4', madeSources(film)['out/film.mp4']);
      return { master: m, out: file, truePeak, tries };
    }
    margin += truePeak - tpMax + 0.2;
  }
}

/**
 * The picture with the master: the video stream copied as it is, the sound as AAC.
 * @param {string} picture an MP4 from `scenedesk render`
 * @param {string} audio the master
 * @param {string} out
 * @param {{ fps?: number, comment?: string }} [options] comment: written to the MP4's comment tag (the profile's
 *   AI-generated label)
 */
export async function mux(picture, audio, out, { fps = 24, comment } = {}) {
  const [pv, pa] = await Promise.all([probeDuration(picture), probeDuration(audio)]);
  if (Math.abs(pv - pa) > 1 / fps + 1e-3) throw new Error(`the picture is ${pv.toFixed(3)} s and the sound ${pa.toFixed(3)} s; they must match to within one frame`);
  const temp = `${out}.${process.pid}.tmp.mp4`;
  // the picture is whole frames, so it can be up to a frame longer than the sound: the sound is padded with
  // silence to the picture's length (cutting the picture would drop its last frames)
  await runFfmpeg([
    '-y', '-i', picture, '-i', audio, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy',
    '-af', `apad=whole_dur=${pv.toFixed(6)},atrim=0:${pv.toFixed(6)}`, '-c:a', 'aac', '-b:a', '256k', '-ar', '48000',
    ...(comment ? ['-metadata', `comment=${comment}`] : []),
    '-movflags', '+faststart', temp,
  ]);
  await rename(temp, out);
  return out;
}
