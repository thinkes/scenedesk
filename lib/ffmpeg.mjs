// ffmpeg and ffprobe: running them (tracked, so an interrupted run leaves none behind), reading what a file
// holds, decoding frames for the checks, and measuring loudness. All levels are measured, never assumed.
import { spawnTracked } from './proc.mjs';
import { redact } from './home.mjs';

const KEEP = 6000; // characters of a failed run's stderr kept in the error

/**
 * Run ffmpeg (or ffprobe with `tool`). Resolves with stdout as a Buffer and stderr as text; rejects on a
 * non-zero exit with the end of stderr.
 * @param {string[]} args
 * @param {{ tool?: 'ffmpeg' | 'ffprobe', input?: Buffer | string, signal?: AbortSignal, cwd?: string }} [options]
 * @returns {Promise<{ stdout: Buffer, stderr: string }>}
 */
export function runFfmpeg(args, { tool = 'ffmpeg', input, signal, cwd } = {}) {
  return new Promise((resolveRun, reject) => {
    const full = tool === 'ffmpeg' ? ['-hide_banner', '-nostdin', ...args] : args;
    const child = spawnTracked(tool, input === undefined ? full : full.filter((a) => a !== '-nostdin'), {
      stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'],
      cwd,
    });
    const out = [];
    let err = '';
    child.stdout.on('data', (chunk) => out.push(chunk));
    child.stderr.on('data', (chunk) => {
      err += chunk;
      if (err.length > 4 * KEEP) err = err.slice(-2 * KEEP);
    });
    const onAbort = () => child.kill('SIGKILL');
    signal?.addEventListener('abort', onAbort, { once: true });
    child.on('error', (e) => {
      signal?.removeEventListener('abort', onAbort);
      reject(new Error(`${tool} could not start (${e.code ?? e.message}); run \`node cli/scenedesk.mjs doctor\``));
    });
    child.on('close', (code, sig) => {
      signal?.removeEventListener('abort', onAbort);
      if (code === 0) resolveRun({ stdout: Buffer.concat(out), stderr: err });
      else reject(new Error(`${tool} failed (${sig ?? `exit ${code}`}): ${redact(err.slice(-KEEP))}`));
    });
    if (input !== undefined) {
      child.stdin.on('error', () => {});
      child.stdin.end(input);
    }
  });
}

/**
 * What a video file holds.
 * @param {string} file
 * @returns {Promise<{ frames: number, fps: number, duration: number, width: number, height: number, pix_fmt: string,
 *   color_space: string, color_primaries: string, color_transfer: string, color_range: string, codec: string }>}
 */
export async function probeVideo(file) {
  const { stdout } = await runFfmpeg(
    ['-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries',
      'stream=codec_name,width,height,pix_fmt,color_space,color_primaries,color_transfer,color_range,r_frame_rate,nb_read_packets,duration:format=duration',
      '-of', 'json', file],
    { tool: 'ffprobe' },
  );
  const info = JSON.parse(stdout.toString('utf8'));
  const s = info.streams?.[0];
  if (!s) throw new Error(`${file} has no video stream`);
  const [num, den] = String(s.r_frame_rate).split('/').map(Number);
  return {
    codec: s.codec_name,
    width: s.width,
    height: s.height,
    frames: Number(s.nb_read_packets),
    fps: den ? num / den : num,
    duration: Number(s.duration ?? info.format?.duration),
    pix_fmt: s.pix_fmt,
    color_space: s.color_space,
    color_primaries: s.color_primaries,
    color_transfer: s.color_transfer,
    color_range: s.color_range,
  };
}

/**
 * The duration of any media file, in seconds.
 * @param {string} file
 */
export async function probeDuration(file) {
  const { stdout } = await runFfmpeg(['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { tool: 'ffprobe' });
  return Number(stdout.toString().trim());
}

/**
 * Decode a video to RGB frames, honouring its BT.709 limited-range tags.
 * @param {string} file
 * @param {{ width?: number, height?: number, from?: number, count?: number }} [options] a smaller size scales
 * @returns {Promise<{ width: number, height: number, frames: Buffer[] }>}
 */
export async function decodeFrames(file, { width, height, from, count } = {}) {
  const info = await probeVideo(file);
  const w = width ?? info.width;
  const h = height ?? info.height;
  const select = [];
  if (from !== undefined || count !== undefined) {
    const a = from ?? 0;
    const b = count === undefined ? Infinity : a + count;
    select.push(`select='between(n\\,${a}\\,${Number.isFinite(b) ? b - 1 : 1e9})'`);
  }
  const filters = [
    ...select,
    `scale=${w}:${h}:in_color_matrix=bt709:in_range=tv:out_color_matrix=bt709:out_range=pc:flags=accurate_rnd+full_chroma_int+bicubic`,
    'format=rgb24',
  ].join(',');
  const { stdout } = await runFfmpeg(['-v', 'error', '-i', file, '-vf', filters, '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
  const size = w * h * 3;
  const frames = [];
  for (let i = 0; i + size <= stdout.length; i += size) frames.push(stdout.subarray(i, i + size));
  return { width: w, height: h, frames };
}

/**
 * Integrated loudness, loudness range and true peak of an audio (or video) file, from ffmpeg's EBU R128 meter.
 * @param {string} file
 * @returns {Promise<{ integrated: number, range: number, truePeak: number }>}
 */
export async function measureLoudness(file) {
  const { stderr } = await runFfmpeg(['-nostats', '-i', file, '-filter_complex', 'ebur128=peak=true', '-f', 'null', '-']);
  const summary = stderr.slice(stderr.lastIndexOf('Summary:'));
  const num = (re) => {
    const m = re.exec(summary);
    return m ? Number(m[1]) : NaN;
  };
  const integrated = num(/I:\s+(-?[\d.]+|-inf)\s+LUFS/);
  return {
    integrated: Number.isNaN(integrated) ? -Infinity : integrated,
    range: num(/LRA:\s+(-?[\d.]+)\s+LU/),
    truePeak: num(/Peak:\s+(-?[\d.]+|-inf)\s+dBFS/),
  };
}
