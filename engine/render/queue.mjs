// The render: a film page in several headless browsers at once, each taking the next segment from a queue,
// capturing its frames and encoding them, and the segments joined without re-encoding (§6.8).
//
//   1. Mode. The film's raster mode comes from film.json once a full render has locked it, otherwise from the
//      machine. A film locked to gpu on a machine without one stops, naming --relock.
//   2. Workers. 4 with a GPU; max(2, ¾ of the cores) in software; never more than available memory / 600 MB.
//      They start together; a film locked to gpu learns from the first one whether this machine still has one.
//   3. Renderer check. Every worker's WebGL renderer must equal the first one's, before its first segment and
//      after its last, or the render stops: one film is always rendered in one mode (§3).
//   4. Segments follow shots (long shots are split) and go longest first; each is encoded to
//      out/.render-<pid>/seg-NNNN.mp4, and they are joined with ffmpeg's concat demuxer and stream copy.
//   5. Records. out/render.json says how the picture was made; the first full render locks film.json's raster.
//
// Stopping (a signal, an error, a worker that dies) closes every browser and encoder and removes the
// temporary folder.
import { execFileSync } from 'node:child_process';
import { availableParallelism, freemem } from 'node:os';
import { constants, existsSync } from 'node:fs';
import { copyFile, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { loadFilm } from '../../lib/film.mjs';
import { runFfmpeg, probeVideo } from '../../lib/ffmpeg.mjs';
import { killAllTracked } from '../../lib/proc.mjs';
import { classifyRenderer, detectRaster, launchBrowser, newFilmPage, waitForFilm } from './browser.mjs';
import { computeSegmentKeys, pruneSegmentCache, segmentCacheDir, storeCachedSegment } from './cache.mjs';
import { renderRange } from './capture.mjs';
import { startEncoder } from './encode.mjs';
import { filmServer } from './page-settings.mjs';

export const ENGINE_VERSION = '0.1.0';
const abortError = () => Object.assign(new Error('the render was stopped'), { name: 'AbortError' });

/**
 * Frame ranges that cover the film exactly once, breaking at shot boundaries and splitting a long shot into
 * equal parts of at most maxFrames. Ranges are half-open.
 * @param {{ start: number, end: number, id?: string }[]} shots in order
 * @param {number} fps
 * @param {{ maxFrames?: number, total?: number }} [options] total defaults to the last shot's end
 * @returns {{ id: string, from: number, to: number }[]}
 */
export function planSegments(shots, fps, { maxFrames = 240, total } = {}) {
  const last = total ?? Math.round(shots.at(-1).end * fps);
  const bounds = [0];
  for (const shot of shots.slice(1)) {
    const b = Math.round(shot.start * fps);
    if (b > bounds.at(-1) && b < last) bounds.push(b);
  }
  bounds.push(last);
  const segments = [];
  for (let i = 0; i < bounds.length - 1; i++) {
    const from = bounds[i];
    const to = bounds[i + 1];
    const parts = Math.max(1, Math.ceil((to - from) / maxFrames));
    for (let k = 0; k < parts; k++) {
      const a = from + Math.round(((to - from) * k) / parts);
      const b = from + Math.round(((to - from) * (k + 1)) / parts);
      if (b > a) segments.push({ id: shots[i]?.id ?? `s${i}`, from: a, to: b });
    }
  }
  return segments;
}

/**
 * Memory a render can count on, in bytes. On macOS os.freemem() leaves out the inactive and speculative pages the
 * system hands back as soon as they are asked for, so it reads far lower than what is there (often under a
 * gigabyte on a machine with plenty to spare); vm_stat counts them. Elsewhere os.freemem() already does.
 * @param {{ platform?: NodeJS.Platform, vmStat?: string }} [options] `vmStat`: vm_stat's output, for tests
 * @returns {number}
 */
export function availableMemory({ platform = process.platform, vmStat } = {}) {
  if (platform === 'darwin') {
    try {
      const text = vmStat ?? execFileSync('vm_stat', { encoding: 'utf8', timeout: 2000 });
      const pageSize = Number(/page size of (\d+) bytes/.exec(text)?.[1]);
      const pages = (name) => Number(new RegExp(`^Pages ${name}:\\s+(\\d+)`, 'm').exec(text)?.[1] ?? 0);
      const available = (pages('free') + pages('inactive') + pages('speculative')) * pageSize;
      if (available > 0) return available;
    } catch {
      // vm_stat is missing or says something else: what Node says will do
    }
  }
  return freemem();
}

/**
 * How many workers a machine should use for a raster mode.
 * @param {'gpu' | 'software'} raster
 * @param {{ cores?: number, memory?: number }} [machine] for tests
 */
export function defaultWorkers(raster, { cores = availableParallelism(), memory = availableMemory() } = {}) {
  const wanted = raster === 'gpu' ? 4 : Math.max(2, Math.floor(cores * 0.75));
  return Math.max(1, Math.min(wanted, Math.floor(memory / 600e6)));
}

// The concat list: one quoted path a line, with quotes escaped the way the concat demuxer reads them.
const concatList = (files) => files.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n') + '\n';

async function writeJson(file, value) {
  const temp = `${file}.${process.pid}.tmp`;
  await writeFile(temp, `${JSON.stringify(value, null, 2)}\n`);
  await rename(temp, file);
}

// One worker: its own browser and page, the film loaded and ready. A worker that fails to get there closes its
// browser itself, since it never reaches the list the render closes.
async function openWorker({ index, raster, server, settings, override }) {
  const { browser, renderer } = await launchBrowser(raster);
  try {
    const reported = override?.index === index ? override.renderer : renderer;
    const page = await newFilmPage(browser, { url: server.url, size: settings.size, raster, seed: settings.seed });
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto(`${server.url}/index.html`);
    await waitForFilm(page, { timeout: 60000 });
    const ready = await page.evaluate(async () => {
      try {
        await window.film.ready;
        return {
          ok: true,
          duration: film.duration,
          fps: film.fps,
          shots: film.shots.map(({ id, start, end, module, transition }) => ({ id, start, end, module, transition })),
        };
      } catch (err) {
        return { ok: false, message: String(err?.message ?? err) };
      }
    });
    if (!ready.ok) throw new Error(`the film did not load: ${ready.message}`);
    return { index, browser, page, renderer: reported, actualRenderer: renderer, film: ready, errors };
  } catch (err) {
    await browser.close().catch(() => {});
    throw err;
  }
}

/**
 * Render a film's picture.
 * @param {object} options
 * @param {string} options.filmDir
 * @param {string} [options.out] the file to write, relative to the film's out/ folder (default picture.mp4)
 * @param {number} [options.workers]
 * @param {'gpu' | 'software'} [options.raster] force a mode (tests); otherwise film.json's or the machine's
 * @param {boolean} [options.relock] render in the machine's mode even if film.json is locked to another
 * @param {[number, number]} [options.frames] only these frames [from, to)
 * @param {AbortSignal} [options.signal]
 * @param {(info: { done: number, total: number, segment: object }) => void} [options.onProgress]
 * @param {Record<string, string>} [options.env] SCENEDESK_TEST_RENDERER_OVERRIDE='<worker>:<renderer>' (tests)
 * @param {{ crf?: number, preset?: string }} [options.encoder]
 * @returns {Promise<{ out: string, frames: number, raster: string, renderer: string, seconds: number }>}
 */
export async function renderFilm({ filmDir, out = 'picture.mp4', workers, raster, relock = false, frames, signal, onProgress, env = {}, encoder = {}, cache = true } = {}) {
  const started = Date.now();
  const film = loadFilm(filmDir);
  const outDir = join(film.dir, 'out');
  const outFile = resolve(outDir, out);
  const tempDir = join(outDir, `.render-${process.pid}-${Date.now()}`);

  // 1. the raster mode
  let mode = raster ?? film.json.raster;
  let probeRenderer;
  let verifyGpu = false;
  if (!mode || relock) {
    const probe = await detectRaster();
    if (film.json.raster === 'gpu' && probe.raster === 'software' && !relock) {
      throw new Error('this film is locked to gpu rendering and this machine has no GPU; render with --relock to switch it to software');
    }
    mode = relock || !mode ? probe.raster : mode;
    probeRenderer = probe.raster === mode ? probe.renderer : undefined;
  } else if (!raster && film.json.raster === 'gpu') {
    // the first worker is launched in gpu mode anyway: its renderer tells whether this machine has a GPU, so no
    // browser is started just to ask
    verifyGpu = true;
  }
  const noGpu = () => new Error('this film is locked to gpu rendering and this machine has no GPU; render with --relock to switch it to software');

  const overrideSpec = env.SCENEDESK_TEST_RENDERER_OVERRIDE ?? process.env.SCENEDESK_TEST_RENDERER_OVERRIDE;
  const override = overrideSpec ? { index: Number(overrideSpec.split(':')[0]), renderer: overrideSpec.slice(overrideSpec.indexOf(':') + 1) } : null;

  const server = await filmServer(film.dir);
  const settings = await (await fetch(`${server.url}/@settings`)).json();
  const open = [];
  const encoders = new Set();
  const stop = new AbortController();
  const onAbort = () => stop.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  let finished = false;

  try {
    await mkdir(tempDir, { recursive: true });

    // 2. workers: the first one tells us the film's shots and the renderer every other one must match
    const first = await openWorker({ index: 0, raster: mode, server, settings, override });
    open.push(first);
    if (verifyGpu && classifyRenderer(first.actualRenderer) !== 'gpu') throw noGpu();
    const reference = probeRenderer ?? first.renderer;
    const fps = first.film.fps;
    const total = Math.round(first.film.duration * fps);
    let segments = planSegments(first.film.shots, fps, { total });
    if (frames) {
      const [a, b] = frames;
      segments = segments
        .map((s) => ({ ...s, from: Math.max(s.from, a), to: Math.min(s.to, b) }))
        .filter((s) => s.to > s.from);
    }
    segments.forEach((s, i) => {
      s.file = join(tempDir, `seg-${String(i).padStart(4, '0')}.mp4`);
    });

    // Incremental segment cache: reuse bit-exact cached shot segments whose inputs have not changed.
    const cacheDir = segmentCacheDir(film.dir);
    const browserVersion = first.browser.version();
    let cachedSegments = 0;
    const keys = cache
      ? computeSegmentKeys({
          film,
          settings,
          mode,
          reference,
          browserVersion,
          encoder,
          engineVersion: ENGINE_VERSION,
          segments,
          shots: first.film.shots,
          fps,
        })
      : [];
    const pending = [];
    for (let i = 0; i < segments.length; i++) {
      const s = segments[i];
      s.cacheKey = keys[i] ?? null;
      const hit = cache && s.cacheKey ? join(cacheDir, `${s.cacheKey}.mp4`) : null;
      if (hit && existsSync(hit)) {
        await copyFile(hit, s.file, constants.COPYFILE_FICLONE); // a clone where the file system can (APFS, Btrfs)
        s.cached = true;
        cachedSegments++;
      } else {
        s.cached = false;
        pending.push(s);
      }
    }

    const count = pending.length === 0 ? 1 : Math.max(1, Math.min(workers ?? defaultWorkers(mode), pending.length));
    // the other workers start together: each launch waits mostly on its own browser and page
    if (stop.signal.aborted) throw abortError();
    const others = await Promise.allSettled(
      Array.from({ length: count - 1 }, (_, k) => openWorker({ index: k + 1, raster: mode, server, settings, override })),
    );
    for (const started of others) if (started.status === 'fulfilled') open.push(started.value);
    const failed = others.find((started) => started.status === 'rejected');
    if (failed) throw failed.reason;
    if (stop.signal.aborted) throw abortError();

    // 3. the renderer check, before the first segment
    for (const w of open) {
      if (w.renderer !== reference) {
        throw new Error(`worker ${w.index} renders with '${w.renderer}', not '${reference}': one film is rendered in one mode; the render was stopped`);
      }
    }

    // 4. the queue, longest uncached segments first
    let done = 0;
    for (const s of segments) {
      if (s.cached) {
        done++;
        onProgress?.({ done, total: segments.length, segment: s, cached: true });
      }
    }
    const queue = [...pending].sort((a, b) => b.to - b.from - (a.to - a.from));
    const runWorker = async (w) => {
      for (;;) {
        if (stop.signal.aborted) throw abortError();
        const segment = queue.shift();
        if (!segment) return;
        const enc = startEncoder({ fps, out: segment.file, ...encoder });
        encoders.add(enc);
        try {
          await renderRange(w.page, { from: segment.from, to: segment.to, fps, signal: stop.signal, onFrame: (jpeg) => enc.write(jpeg) });
          await enc.end();
        } catch (err) {
          enc.kill();
          throw err;
        } finally {
          encoders.delete(enc);
        }
        if (w.errors.length > 0) throw new Error(`worker ${w.index}: the page reported an error: ${w.errors[0]}`);
        if (cache && segment.cacheKey) await storeCachedSegment(cacheDir, segment.cacheKey, segment.file);
        done++;
        onProgress?.({ done, total: segments.length, segment, cached: false });
      }
    };
    if (queue.length > 0) {
      await Promise.all(open.map((w) =>
        runWorker(w).catch((err) => {
          stop.abort();
          throw err;
        }),
      ));
    }

    // the renderer check, after the last segment
    for (const w of open) {
      const now = override?.index === w.index ? override.renderer : await w.page.evaluate(() => {
        const gl = document.createElement('canvas').getContext('webgl2');
        const info = gl?.getExtension('WEBGL_debug_renderer_info');
        return gl ? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : 'none';
      });
      if (now !== reference) throw new Error(`worker ${w.index} changed renderer during the render ('${now}'); the render was stopped`);
    }

    // joined in film order
    const ordered = [...segments].sort((a, b) => a.from - b.from);
    const list = join(tempDir, 'list.txt');
    await writeFile(list, concatList(ordered.map((s) => s.file)));
    await mkdir(outDir, { recursive: true });
    const partial = join(tempDir, 'joined.mp4');
    await runFfmpeg(['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', partial], { signal: stop.signal });
    const info = await probeVideo(partial);
    const expected = ordered.reduce((n, s) => n + s.to - s.from, 0);
    if (info.frames !== expected) throw new Error(`the joined picture has ${info.frames} frames, not ${expected}`);
    await rename(partial, outFile);

    // 5. records
    if (cache && keys.length > 0) await pruneSegmentCache(cacheDir, keys);
    const seconds = (Date.now() - started) / 1000;
    const full = !frames || (frames[0] <= 0 && frames[1] >= total);
    const record = { raster: mode, renderer: reference, browser: browserVersion, engine: ENGINE_VERSION, fps, size: settings.size, frames: expected, total, full, seconds, workers: open.length, cachedSegments, renderedSegments: pending.length, file: out, made: new Date().toISOString() };
    if (out === 'picture.mp4') await writeJson(join(outDir, 'render.json'), record);
    if (full && !film.json.raster) {
      const filmJsonFile = join(film.dir, 'film.json');
      const json = JSON.parse(await readFile(filmJsonFile, 'utf8'));
      json.raster = mode;
      await writeJson(filmJsonFile, json);
    } else if (full && relock && film.json.raster !== mode) {
      const filmJsonFile = join(film.dir, 'film.json');
      const json = JSON.parse(await readFile(filmJsonFile, 'utf8'));
      json.raster = mode;
      await writeJson(filmJsonFile, json);
    }
    finished = true;
    return { out: outFile, frames: expected, raster: mode, renderer: reference, seconds, workers: open.length, cachedSegments, renderedSegments: pending.length };
  } finally {
    signal?.removeEventListener('abort', onAbort);
    stop.abort();
    for (const enc of encoders) enc.kill();
    await Promise.all(open.map((w) => w.browser.close().catch(() => {})));
    await server.close();
    if (!finished) await killAllTracked({ graceMs: 1000 });
    await rm(tempDir, { recursive: true, force: true });
  }
}
