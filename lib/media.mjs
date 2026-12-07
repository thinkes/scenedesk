// Deterministic video clip pipeline (`media/`): import local footage or fulfill AI-generated clips,
// extract frame-accurate JPEG sequences and optional 48 kHz WAV sync audio via ffmpeg, and record
// provenance + licence in `media/manifest.json`. Extracted frames and raw clips are gitignored.
import { execFile } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { copyFile, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const CLIP_NAME = /^[a-z0-9][a-z0-9-]*$/;

export function manifestPath(filmDir) {
  return join(filmDir, 'media', 'manifest.json');
}

export function syncPath(filmDir) {
  return join(filmDir, 'media', 'sync.json');
}

export function readMediaManifest(filmDir) {
  const file = manifestPath(filmDir);
  if (!existsSync(file)) return { clips: {} };
  return JSON.parse(readFileSync(file, 'utf8'));
}

export function readSyncPlan(filmDir) {
  const file = syncPath(filmDir);
  if (!existsSync(file)) return [];
  const data = JSON.parse(readFileSync(file, 'utf8'));
  return Array.isArray(data) ? data : [];
}

/** Probe a video file using ffprobe. */
export async function probeVideo(file) {
  const { stdout } = await run('ffprobe', [
    '-v', 'error',
    '-print_format', 'json',
    '-show_format',
    '-show_streams',
    file,
  ]);
  const info = JSON.parse(stdout);
  const video = (info.streams ?? []).find((s) => s.codec_type === 'video');
  if (!video) throw new Error(`${file} has no video stream`);
  const audio = (info.streams ?? []).find((s) => s.codec_type === 'audio');
  const duration = Number(video.duration ?? info.format?.duration ?? 0);
  const fpsRaw = String(video.avg_frame_rate ?? video.r_frame_rate ?? '24/1');
  const [num, den = 1] = fpsRaw.split('/').map(Number);
  const sourceFps = den > 0 && Number.isFinite(num / den) && num > 0 ? num / den : 24;
  return {
    width: Number(video.width),
    height: Number(video.height),
    duration: Math.round(duration * 1000) / 1000,
    sourceFps: Math.round(sourceFps * 100) / 100,
    hasAudio: Boolean(audio),
  };
}

/**
 * Import a local or generated video clip into a film folder, decoding deterministic frames at `fps`
 * into `media/frames/<name>/f00001.jpg` and optional 48 kHz WAV into `media/audio/<name>.wav`.
 * @param {string} filmDir
 * @param {string} sourceFile
 * @param {{ name: string, licence: string, source: string, author?: string, fps?: number, maxWidth?: number, via?: string }} opts
 */
export async function importClip(filmDir, sourceFile, opts = {}) {
  const { name, licence, source, author = '', fps = 24, maxWidth = 1920, via } = opts;
  if (!name || !CLIP_NAME.test(name)) {
    throw new Error(`clip name '${name ?? ''}' must use lower-case letters, digits and hyphens`);
  }
  if (!licence || !String(licence).trim()) throw new Error('importing a clip requires --licence (e.g. own, CC0-1.0, CC-BY-4.0)');
  if (!source || !String(source).trim()) throw new Error('importing a clip requires --source (provenance)');
  const absSrc = resolve(sourceFile);
  if (!existsSync(absSrc)) throw new Error(`video file not found: ${absSrc}`);

  const meta = await probeVideo(absSrc);
  const mediaDir = join(filmDir, 'media');
  const clipsDir = join(mediaDir, 'clips');
  const framesDir = join(mediaDir, 'frames', name);
  const audioDir = join(mediaDir, 'audio');
  await mkdir(clipsDir, { recursive: true });
  await rm(framesDir, { recursive: true, force: true });
  await mkdir(framesDir, { recursive: true });

  const ext = extname(absSrc).toLowerCase() || '.mp4';
  const storedClip = join(clipsDir, `${name}${ext}`);
  await copyFile(absSrc, storedClip);

  // Extract deterministic sequential JPEG frames at target fps (scaled down only if wider than maxWidth)
  const vf = `fps=${fps},scale='min(${maxWidth},iw)':-2`;
  await run('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-i', storedClip,
    '-vf', vf,
    '-q:v', '2',
    join(framesDir, 'f%05d.jpg'),
  ]);
  const frames = (await readdir(framesDir)).filter((f) => /^f\d+\.jpg$/.test(f)).sort();
  if (frames.length === 0) throw new Error(`ffmpeg extracted 0 frames from ${absSrc}`);

  let audioRel = null;
  if (meta.hasAudio) {
    await mkdir(audioDir, { recursive: true });
    const wavOut = join(audioDir, `${name}.wav`);
    await run('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-i', storedClip,
      '-vn', '-ar', '48000', '-ac', '2', '-c:a', 'pcm_f32le',
      wavOut,
    ]);
    audioRel = `media/audio/${name}.wav`;
  }

  const manifest = readMediaManifest(filmDir);
  manifest.clips = manifest.clips ?? {};
  const entry = {
    name,
    file: `media/clips/${name}${ext}`,
    framesDir: `media/frames/${name}`,
    frameCount: frames.length,
    fps,
    duration: Math.round((frames.length / fps) * 1000) / 1000,
    width: meta.width,
    height: meta.height,
    audio: audioRel,
    licence: String(licence).trim(),
    source: String(source).trim(),
    ...(author ? { author: String(author).trim() } : {}),
    ...(via ? { via: String(via).trim() } : {}),
  };
  manifest.clips[name] = entry;
  await writeFile(manifestPath(filmDir), `${JSON.stringify(manifest, null, 2)}\n`);
  return entry;
}

/**
 * Schedule a clip's extracted native audio stem in `media/sync.json` for `scenedesk mix`.
 * @param {string} filmDir
 * @param {{ clip: string, at: string | number, in?: number, dur?: number, gainDb?: number }} cue
 */
export async function addSyncAudio(filmDir, cue) {
  const manifest = readMediaManifest(filmDir);
  const entry = manifest.clips?.[cue.clip];
  if (!entry) throw new Error(`unknown clip '${cue.clip}' in media/manifest.json`);
  if (!entry.audio) throw new Error(`clip '${cue.clip}' has no audio track`);
  const list = readSyncPlan(filmDir);
  const item = {
    clip: cue.clip,
    at: cue.at ?? 0,
    in: cue.in ?? 0,
    ...(cue.dur !== undefined ? { dur: cue.dur } : {}),
    gainDb: cue.gainDb ?? 0,
  };
  list.push(item);
  await mkdir(join(filmDir, 'media'), { recursive: true });
  await writeFile(syncPath(filmDir), `${JSON.stringify(list, null, 2)}\n`);
  return item;
}
