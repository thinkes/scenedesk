// Real CC0 concert-hall acoustic sample player (Versilian Studios VSCO-2-CE, CC0 1.0).
// Decodes tiny bundled Opus samples from `library/audio/samples/` on first use via ffmpeg and caches stereo 48 kHz PCM
// in memory so `audio/compose.mjs` stays synchronous, deterministic, offline-ready, and falls back gracefully to DSP.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { libRoot } from '../lib/home.mjs';
import { SR, addInto } from './dsp.mjs';

const FAMILIES = {
  cello: ['cello-d2', 'cello-a2'],
  violin: ['violin-d3', 'violin-fs3', 'violin-a3'],
  piano: ['piano-c4', 'piano-c5'],
  harp: ['harp-d4'],
  glock: ['glock-c6'],
};

let manifestCache = null;
let fxManifestCache = null;
const pcmCache = new Map();

function samplesDir() {
  return join(libRoot(), 'library', 'audio', 'samples');
}

function fxDir() {
  return join(libRoot(), 'library', 'sounds', 'scenedesk-cinema-v1');
}

function loadManifest() {
  if (manifestCache !== null) return manifestCache;
  const p = join(samplesDir(), 'manifest.json');
  if (!existsSync(p)) {
    manifestCache = false;
    return false;
  }
  try {
    manifestCache = JSON.parse(readFileSync(p, 'utf8'));
  } catch {
    manifestCache = false;
  }
  return manifestCache;
}

function loadFxManifest() {
  if (fxManifestCache !== null) return fxManifestCache;
  const p = join(fxDir(), 'manifest.json');
  if (!existsSync(p)) {
    fxManifestCache = false;
    return false;
  }
  try {
    fxManifestCache = JSON.parse(readFileSync(p, 'utf8'));
  } catch {
    fxManifestCache = false;
  }
  return fxManifestCache;
}

function decodeFileStereo(cacheKey, file, midi = null) {
  if (pcmCache.has(cacheKey)) return pcmCache.get(cacheKey);
  if (!existsSync(file)) {
    pcmCache.set(cacheKey, null);
    return null;
  }
  try {
    const raw = execFileSync(
      'ffmpeg',
      ['-hide_banner', '-loglevel', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(SR), 'pipe:1'],
      { maxBuffer: 32 * 1024 * 1024 },
    );
    const floats = new Float32Array(raw.buffer, raw.byteOffset, Math.floor(raw.byteLength / 4));
    const frames = Math.floor(floats.length / 2);
    const L = new Float32Array(frames);
    const R = new Float32Array(frames);
    for (let i = 0; i < frames; i++) {
      L[i] = floats[i * 2];
      R[i] = floats[i * 2 + 1];
    }
    const res = { L, R, midi };
    pcmCache.set(cacheKey, res);
    return res;
  } catch {
    pcmCache.set(cacheKey, null);
    return null;
  }
}

function decodeStereo(id) {
  const m = loadManifest();
  const entry = m && m.samples?.[id];
  if (!entry) return null;
  return decodeFileStereo(`sample:${id}`, join(samplesDir(), entry.file), entry.midi ?? null);
}

function decodeFxStereo(id) {
  const m = loadFxManifest();
  const entry = m && (m.sounds ?? []).find((s) => s.id === id);
  const file = entry?.takes?.[0]?.file;
  if (!file) return null;
  return decodeFileStereo(`fx:${id}`, join(fxDir(), file), null);
}

/** True when a real CC0 acoustic sample is bundled and readable. */
export function hasSample(id) {
  return decodeStereo(id) !== null;
}

/** Resample stereo PCM by `rate` (e.g. 2^(semitones/12)) with click-free attack/release. */
function renderStereo(src, { rate = 1, velocity = 1, maxSeconds = null, attack = 0.002, release = 0.08, panBias = 0 } = {}) {
  const srcLen = src.L.length;
  const naturalOut = Math.floor((srcLen - 2) / rate);
  const outLen = maxSeconds ? Math.min(naturalOut, Math.round(maxSeconds * SR)) : naturalOut;
  if (outLen <= 8) return [new Float32Array(1), new Float32Array(1)];
  const L = new Float32Array(outLen);
  const R = new Float32Array(outLen);
  const atkN = Math.max(1, Math.round(attack * SR));
  const relN = Math.max(1, Math.round(release * SR));
  const gL = velocity * Math.cos(((panBias + 1) * Math.PI) / 4) * Math.SQRT2;
  const gR = velocity * Math.sin(((panBias + 1) * Math.PI) / 4) * Math.SQRT2;
  for (let i = 0; i < outLen; i++) {
    const pos = i * rate;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const l = src.L[idx] + (src.L[idx + 1] - src.L[idx]) * frac;
    const r = src.R[idx] + (src.R[idx + 1] - src.R[idx]) * frac;
    let env = 1;
    if (i < atkN) env *= i / atkN;
    const rem = outLen - 1 - i;
    if (rem < relN) env *= rem / relN;
    L[i] = l * env * gL;
    R[i] = r * env * gR;
  }
  return [L, R];
}

/** Play an unpitched (or subtly rate-shifted) stereo acoustic hit sample, or null if absent. */
export function sampleHit(id, opts = {}) {
  const src = decodeStereo(id);
  if (!src) return null;
  return renderStereo(src, opts);
}

/** Play a pitched stereo acoustic instrument note using the closest bundled multisample, or null if absent. */
export function sampleNote(family, targetMidi, seconds, velocity = 0.8, { attack = 0.02, release = 0.28, panBias = 0 } = {}) {
  const ids = FAMILIES[family];
  if (!ids) return null;
  let best = null;
  let bestDist = Infinity;
  for (const id of ids) {
    const s = decodeStereo(id);
    if (!s || s.midi === null) continue;
    const d = Math.abs(targetMidi - s.midi);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  if (!best) return null;
  const rate = 2 ** ((targetMidi - best.midi) / 12);
  return renderStereo(best, { rate, velocity, maxSeconds: seconds, attack, release, panBias });
}

/** Render a rich stereo acoustic chord from bundled concert-hall multisamples. */
export function sampleChord(family, midis, seconds, velocity = 0.65, opts = {}) {
  const n = Math.round(seconds * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const gain = velocity / Math.sqrt(Math.max(1, midis.length));
  let any = false;
  midis.forEach((m, idx) => {
    const panBias = midis.length > 1 ? ((idx / (midis.length - 1)) - 0.5) * 0.55 : 0;
    const note = sampleNote(family, m, seconds, gain, { attack: 0.25, release: 0.45, ...opts, panBias });
    if (!note) return;
    any = true;
    addInto(L, note[0], 0);
    addInto(R, note[1], 0);
  });
  return any ? [L, R] : null;
}

/** Play a bundled stereo CC0 cinema FX from `library/sounds/scenedesk-cinema-v1/`, or null if absent. */
export function sampleFx(id, opts = {}) {
  const src = decodeFxStereo(id);
  if (!src) return null;
  return renderStereo(src, opts);
}

/** List all bundled acoustic sample IDs and metadata. */
export function bundledSamples() {
  const m = loadManifest();
  return m ? m : null;
}

/** List all bundled CC0 cinema sound-design FX and metadata. */
export function bundledFx() {
  const m = loadFxManifest();
  return m ? m : null;
}
