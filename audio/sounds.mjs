// Sounds by name (§6.15). A cue or a bed names its sound as:
//   synth:<kind>   made in code (audio/foley-synth.mjs); three variants each, a loop for beds
//   pack:<id>      the sound pack (<user data>/sounds-packs/<pack>/manifest.json); pack v1's sounds made in code
//                  are rendered on the spot when the pack has not been built (`scenedesk library build-sounds --synth`)
//   user:<id>      your own: promoted or installed into <user data>/library/sound/<id>/ (item.json lists the
//                  takes), a plain folder <user data>/sounds/<id>/ of takes, or a relative file/folder inside
//                  your configured local audio folder (`scenedesk library audio-dir <folder>` / SCENEDESK_AUDIO_DIR)
// resolveSound() gives the takes with their peak times, decoded to 48 kHz mono.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { home, libRoot, resolveUserAudioPath, userAudioDir } from '../lib/home.mjs';
import { decodeAudio } from '../lib/wav.mjs';
import { onsetTime, peakTime, rms } from './dsp.mjs';
import { LOOPS, synthSound } from './foley-synth.mjs';
import { cleanTake, takesOf } from './pack.mjs';
import { SYNTH_PACK } from './pack-v1.mjs';

export const AUDIO_FILE_RE = /\.(wav|flac|m4a|mp3|ogg|opus|aiff?)$/i;

/** Infer a sound's mix layer from its relative path or folder names when no manifest names one. */
export function inferAudioLayer(pathText) {
  const s = String(pathText ?? '').replace(/\\/g, '/').toLowerCase();
  if (/(^|\/)(ambience|ambient|beds?|room|atmos)(\/|$)/.test(s) || /(^|[-_/])(bed|loop|room|ambience)([-_/.]|$)/.test(s)) return 'bed';
  if (/(transition|whoosh|swish|swoosh|转场|呼啸)/.test(s)) return 'transition';
  if (/(comedy|comic|cartoon|variety|搞笑|综艺|卡通)/.test(s)) return 'comic';
  if (/(sting|stinger|impact|subbass|megahorn|riser|boom|震撼|重击)/.test(s)) return 'sting';
  if (/(accent|bell|gong|chime|铃|锣|钟)/.test(s)) return 'accent';
  return 'foley';
}

const cache = new Map();

function packRoots() {
  const out = [];
  for (const dir of [join(home().root, 'sounds-packs'), join(libRoot(), 'library', 'sounds')]) {
    try {
      readdirSync(dir);
      out.push(dir);
    } catch {
      // missing or unreadable
    }
  }
  return out;
}

/** The sound pack entry for an id, with the folder it lives in, or null. */
export function packEntry(id) {
  for (const root of packRoots()) {
    for (const pack of readdirSync(root)) {
      const file = join(root, pack, 'manifest.json');
      if (!existsSync(file)) continue;
      const manifest = JSON.parse(readFileSync(file, 'utf8'));
      const entry = (Array.isArray(manifest) ? manifest : manifest.sounds ?? []).find((s) => s.id === id);
      if (entry) return { entry, dir: join(root, pack) };
    }
  }
  return null;
}

const take = (pcm) => ({ pcm, peak: peakTime(pcm), onset: onsetTime(pcm), loudness: 20 * Math.log10(Math.max(1e-9, rms(pcm))) });

function findExternalAudio(extRoot, rel) {
  const target = resolveUserAudioPath(extRoot, rel);
  try {
    const st = statSync(target);
    if (st.isFile() && AUDIO_FILE_RE.test(target)) return [target];
    if (st.isDirectory()) {
      const files = readdirSync(target).filter((f) => !f.startsWith('.') && AUDIO_FILE_RE.test(f)).sort().slice(0, 5);
      if (files.length > 0) return files.map((f) => join(target, f));
    }
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  // allow naming a file without its audio extension
  if (!extname(target)) {
    const parent = dirname(target);
    const stem = basename(target).toLowerCase();
    try {
      const hit = readdirSync(parent).sort().find((f) => AUDIO_FILE_RE.test(f) && basename(f, extname(f)).toLowerCase() === stem);
      if (hit) return [join(parent, hit)];
    } catch {
      // parent missing
    }
  }
  return null;
}

/**
 * @param {string} name
 * @returns {Promise<{ name: string, takes: { pcm: Float32Array, peak: number, onset: number, loudness: number }[], loop: boolean, layer?: string }>}
 */
export async function resolveSound(name) {
  const cacheKey = `${home().root}\0${userAudioDir() ?? ''}\0${name}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey);
  const [scheme, rest] = String(name).split(/:(.*)/s);
  let out;
  if (scheme === 'synth') {
    const [kind, query] = rest.split('?');
    const opts = Object.fromEntries(new URLSearchParams(query ?? '').entries());
    for (const k of Object.keys(opts)) if (!Number.isNaN(Number(opts[k]))) opts[k] = Number(opts[k]);
    const loop = LOOPS.has(kind);
    const seeds = loop ? [1] : [1, 2, 3];
    out = { name, takes: seeds.map((s) => take(synthSound(kind, s, opts))), loop };
  } else if (scheme === 'pack') {
    const found = packEntry(rest);
    const made = SYNTH_PACK.find((e) => e.id === rest);
    if (found) {
      const takes = [];
      for (const t of found.entry.takes ?? []) takes.push(take((await decodeAudio(join(found.dir, t.file))).channels[0]));
      out = { name, takes, loop: Boolean(found.entry.loop), layer: found.entry.layer };
    } else if (made) {
      const takes = (await takesOf('.', made)).map((pcm) => take(cleanTake(pcm, made.layer)));
      out = { name, takes, loop: made.layer === 'bed', layer: made.layer };
    } else {
      throw new Error(`no sound '${rest}' in the sound packs (named by ${name}); \`scenedesk library search <words> --kind sound\` lists them`);
    }
  } else if (scheme === 'user') {
    const promoted = !rest.includes('/') && !rest.includes('\\') ? join(home().root, 'library', 'sound', rest) : null;
    const item = promoted && existsSync(join(promoted, 'item.json')) ? JSON.parse(readFileSync(join(promoted, 'item.json'), 'utf8')) : null;
    const userSoundsDir = !item && !rest.includes('/') && !rest.includes('\\') ? join(home().root, 'sounds', rest) : null;
    if (item || (userSoundsDir && existsSync(userSoundsDir))) {
      const dir = item ? promoted : userSoundsDir;
      const files = item?.takes?.length
        ? item.takes.map((t) => t.file)
        : readdirSync(dir).filter((f) => AUDIO_FILE_RE.test(f)).sort();
      if (files.length === 0) throw new Error(`${dir} holds no audio files (named by ${name})`);
      const takes = [];
      for (const f of files) takes.push(take((await decodeAudio(join(dir, f))).channels[0]));
      const loop = item ? item.layer === 'bed' || Boolean(item.loop) : /(^|-)(bed|loop|room|ambience)(-|$)/.test(rest);
      out = { name, takes, loop, ...(item?.layer ? { layer: item.layer } : {}) };
    } else {
      const extRoot = userAudioDir();
      const extFiles = extRoot ? findExternalAudio(extRoot, rest) : null;
      if (!extFiles) {
        throw new Error(`no sound '${rest}' in your sounds (named by ${name}); add it with \`scenedesk library promote --sound <file> --id ${rest} …\`, put its takes in ${join(home().root, 'sounds', rest)}, or set a local audio folder with \`scenedesk library audio-dir <folder>\``);
      }
      const layer = inferAudioLayer(rest);
      const takes = [];
      for (const f of extFiles) takes.push(take(cleanTake((await decodeAudio(f)).channels[0], layer)));
      out = { name, takes, loop: layer === 'bed', layer };
    }
  } else {
    throw new Error(`a sound is named synth:<kind>, pack:<id> or user:<id>, not '${name}'`);
  }
  cache.set(cacheKey, out);
  return out;
}
