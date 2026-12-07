// The sound pack (§6.15): recordings, sample arrangements and sounds made in code, cleaned, levelled, checked
// and encoded into a pack with a manifest that says where every sound came from and under what licence.
//
//   buildSoundPack(srcDir, list, { out, name, speech, encode }) → { manifest, files }
//   list: [{ id, category, layer, files?: [name…] | synth?: { kind, opts?, seeds? } | arrange?: { spec, samples, seeds? },
//            tags?, styles?, moods?, loop?, licence, source, url?, author, attribution?, speechOk? }]
//
// Each source file is split into takes on silence and trimmed; DC is removed; foley is high-passed at 40 Hz.
// Foley-like layers are normalised to a peak of −6 dBFS, beds to −26 dBFS RMS, and nothing passes −1 dBTP
// (a 4× oversampled peak). Beds are made to loop without a click. Every take's loudest moment is measured for
// sync. A take in which words are heard is refused, so a voice from a home recording never ends up in the pack.
// Takes are encoded as Opus at 128 kbps; the masters stay where they were.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { libRoot } from '../lib/home.mjs';
import { runFfmpeg } from '../lib/ffmpeg.mjs';
import { runPython } from '../lib/py.mjs';
import { decodeAudio, writeWav } from '../lib/wav.mjs';
import { arrange } from './arrange.mjs';
import { SR, biquad, filter, loopify, peak, peakTime, rms } from './dsp.mjs';
import { synthSound } from './foley-synth.mjs';

export const LAYERS = ['bed', 'foley', 'transition', 'accent', 'sting', 'comic'];
export const CATEGORIES = ['war-ancient', 'stings', 'comic', 'body', 'water-science', 'nature-weather', 'animals', 'ambience', 'machines-tech', 'money-numbers', 'paper-foley', 'transitions'];
const SPEECH = join(libRoot(), 'audio', 'py', 'speech_check.py');
const db = (x) => 20 * Math.log10(Math.max(1e-12, x));

/** Check a list entry's licence: CC0, public domain with its page URL, or CC BY with an attribution. */
export function checkLicence(entry) {
  const where = `${entry.id}${entry.files?.length ? ` (${entry.files.join(', ')})` : ''}`;
  if (entry.licence === 'CC0-1.0') return;
  if (entry.licence === 'public-domain') {
    if (!entry.url) throw new Error(`${where}: a public-domain source needs the url of its page`);
    return;
  }
  if (entry.licence === 'CC-BY-4.0') {
    if (!entry.attribution) throw new Error(`${where}: a CC BY source needs its attribution`);
    return;
  }
  throw new Error(`${where}: its licence (${entry.licence ?? 'none'}) is not allowed; CC0, public domain with its url, or CC BY with an attribution`);
}

/**
 * Split a recording into takes on silence: windows quieter than 40 dB under its peak (and under −50 dBFS at
 * most) for at least `minGap` seconds part the takes, which keep `margin` seconds either side.
 * @returns {Float32Array[]}
 */
export function splitTakes(pcm, { minGap = 0.25, margin = 0.03, minLength = 0.04 } = {}) {
  const w = Math.round(0.01 * SR);
  const frames = Math.floor(pcm.length / w);
  const level = new Float32Array(frames);
  for (let f = 0; f < frames; f++) level[f] = rms(pcm, f * w, (f + 1) * w);
  const threshold = Math.min(10 ** (-50 / 20), peak(pcm) * 10 ** (-40 / 20)) || 1e-6;
  const takes = [];
  let start = -1;
  let quiet = 0;
  const gapFrames = Math.round(minGap / 0.01);
  for (let f = 0; f <= frames; f++) {
    const loud = f < frames && level[f] > threshold;
    if (loud) {
      if (start < 0) start = f;
      quiet = 0;
    } else if (start >= 0) {
      quiet++;
      if (quiet >= gapFrames || f === frames) {
        const end = f - quiet + 1;
        if ((end - start) * 0.01 >= minLength) {
          const a = Math.max(0, (start * w) - Math.round(margin * SR));
          const b = Math.min(pcm.length, end * w + Math.round(margin * SR));
          takes.push(pcm.slice(a, b));
        }
        start = -1;
        quiet = 0;
      }
    }
  }
  return takes;
}

/** A 4× oversampled peak (windowed-sinc interpolation), in dBFS: a fair estimate of the true peak. */
export function truePeakDb(x) {
  const taps = 8;
  let p = peak(x);
  for (let i = taps; i < x.length - taps; i++) {
    for (const frac of [0.25, 0.5, 0.75]) {
      let v = 0;
      for (let k = -taps + 1; k <= taps; k++) {
        const d = k - frac;
        const sinc = Math.sin(Math.PI * d) / (Math.PI * d);
        const win = 0.5 + 0.5 * Math.cos((Math.PI * d) / taps);
        v += x[i + k] * sinc * win;
      }
      p = Math.max(p, Math.abs(v));
    }
  }
  return db(p);
}

/** Remove DC, high-pass foley at 40 Hz, fade the edges by 5 ms, and level the take for its layer. */
export function cleanTake(pcm, layer) {
  let x = Float32Array.from(pcm);
  let mean = 0;
  for (const v of x) mean += v / x.length;
  for (let i = 0; i < x.length; i++) x[i] -= mean;
  if (layer !== 'bed') x = filter(x, biquad('highpass', 40, 0.707));
  if (layer === 'bed') x = loopify(x, Math.min(0.5, x.length / SR / 8));
  else {
    const f = Math.min(Math.round(0.005 * SR), Math.floor(x.length / 4));
    for (let i = 0; i < f; i++) {
      x[i] *= i / f;
      x[x.length - 1 - i] *= i / f;
    }
  }
  const target = layer === 'bed' ? 10 ** (-26 / 20) / Math.max(1e-9, rms(x)) : 10 ** (-6 / 20) / Math.max(1e-9, peak(x));
  for (let i = 0; i < x.length; i++) x[i] *= target;
  // never past −1 dBTP
  const over = truePeakDb(x) - -1.2;
  if (over > 0) {
    const g = 10 ** (-over / 20);
    for (let i = 0; i < x.length; i++) x[i] *= g;
  }
  return x;
}

/** The words heard in each audio file (after voice-activity detection). */
export async function detectSpeech(files, { model = 'small' } = {}) {
  if (files.length === 0) return [];
  const { results } = await runPython(SPEECH, { op: 'detect', lib: libRoot(), model, items: files.map((audio) => ({ audio })) });
  return results;
}

/** The raw takes of a list entry: decoded and split from its files, or made in code. */
export async function takesOf(srcDir, entry) {
  if (entry.synth) {
    const { kind, opts = {}, seeds = entry.layer === 'bed' ? [1] : [1, 2, 3] } = entry.synth;
    return seeds.map((s) => synthSound(kind, s, opts));
  }
  if (entry.arrange) {
    const { spec, samples, seeds = [1, 2] } = entry.arrange;
    const pcm = Object.fromEntries(Object.entries(samples).map(([k, v]) => [k, synthSound(v.kind, v.seed ?? 1, v.opts ?? {})]));
    return seeds.map((s) => {
      const [l, r] = arrange(spec, pcm, s);
      return l.map((v, i) => (v + r[i]) / 2);
    });
  }
  const takes = [];
  for (const f of entry.files ?? []) {
    const { channels } = await decodeAudio(join(srcDir, f));
    takes.push(...(entry.layer === 'bed' ? [channels[0]] : splitTakes(channels[0])));
  }
  return takes;
}

const sha = (buf) => createHash('sha256').update(buf).digest('hex');

/**
 * @param {string} srcDir where the list's files are
 * @param {object[]} list
 * @param {{ out: string, name?: string, speech?: boolean, encode?: 'opus' | 'wav' }} options
 */
export async function buildSoundPack(srcDir, list, { out, name = 'scenedesk-v1', speech = true, encode = 'opus' }) {
  const ids = new Set();
  for (const entry of list) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(entry.id ?? '')) throw new Error(`a sound id is lower-case letters, digits and hyphens: '${entry.id}'`);
    if (ids.has(entry.id)) throw new Error(`${entry.id} is listed twice`);
    ids.add(entry.id);
    if (!LAYERS.includes(entry.layer)) throw new Error(`${entry.id}: layer must be one of ${LAYERS.join(', ')}`);
    checkLicence(entry);
    for (const f of entry.files ?? []) if (!existsSync(join(srcDir, f))) throw new Error(`${entry.id}: ${f} is not in ${srcDir}`);
  }
  mkdirSync(out, { recursive: true });
  const temp = mkdtempSync(join(tmpdir(), 'scenedesk-pack-'));
  const manifest = { name, version: 1, sounds: [] };
  const sources = [];
  const files = [];
  try {
    const prepared = [];
    for (const entry of list) {
      const takes = (await takesOf(srcDir, entry)).map((t) => cleanTake(t, entry.layer));
      if (takes.length === 0) throw new Error(`${entry.id}: no takes were found (is it silent?)`);
      prepared.push({ entry, takes });
    }
    // voices stay out of the pack
    if (speech) {
      const recorded = prepared.filter((p) => p.entry.files?.length && !p.entry.speechOk);
      const paths = [];
      for (const p of recorded) {
        p.paths = p.takes.map((t, k) => {
          const file = join(temp, `${p.entry.id}-${k + 1}.wav`);
          writeWav(file, [t]);
          return file;
        });
        paths.push(...p.paths);
      }
      const heard = await detectSpeech(paths);
      let i = 0;
      for (const p of recorded) {
        for (let k = 0; k < p.takes.length; k++, i++) {
          if (heard[i].words.length > 0) throw new Error(`${p.entry.id} take ${k + 1}: speech was heard ("${heard[i].text}"); the pack takes no voices (or give speechOk with a reason)`);
        }
      }
    }
    for (const { entry, takes } of prepared) {
      const dir = join(out, entry.id);
      mkdirSync(dir, { recursive: true });
      const takeRows = [];
      for (let k = 0; k < takes.length; k++) {
        const t = takes[k];
        const wav = join(temp, `${entry.id}-${k + 1}.enc.wav`);
        writeWav(wav, [t]);
        const file = `${entry.id}/${k + 1}.${encode === 'opus' ? 'opus' : 'wav'}`;
        if (encode === 'opus') await runFfmpeg(['-y', '-i', wav, '-c:a', 'libopus', '-b:a', '128k', '-ar', '48000', '-ac', '1', join(out, file)]);
        else writeWav(join(out, file), [t]);
        files.push(join(out, file));
        takeRows.push({ file, duration: Math.round((t.length / SR) * 1000) / 1000, peak: Math.round(peakTime(t) * 1000) / 1000, loudness: Math.round(db(rms(t)) * 10) / 10 });
      }
      const row = {
        id: entry.id, category: entry.category, layer: entry.layer, tags: entry.tags ?? [], styles: entry.styles ?? ['any'], moods: entry.moods ?? [],
        takes: takeRows, ...(entry.layer === 'bed' || entry.loop ? { loop: true } : {}), licence: entry.licence, source: entry.source,
        ...(entry.url ? { url: entry.url } : {}), author: entry.author, ...(entry.attribution ? { attribution: entry.attribution } : {}),
        ...(entry.title ? { title: entry.title } : {}), ...(entry.purpose ? { purpose: entry.purpose } : {}),
      };
      manifest.sounds.push(row);
      for (const f of entry.files ?? []) sources.push({ id: entry.id, file: f, sha256: sha(readFileSync(join(srcDir, f))), licence: entry.licence, url: entry.url ?? null, author: entry.author });
      if (entry.synth || entry.arrange) sources.push({ id: entry.id, synth: entry.synth ?? { arrange: entry.arrange.spec }, licence: entry.licence, author: entry.author });
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
  writeFileSync(join(out, 'manifest.json'), `${JSON.stringify(manifest, null, 1)}\n`);
  writeFileSync(join(out, 'sources.json'), `${JSON.stringify(sources, null, 1)}\n`);
  return { manifest, files };
}
