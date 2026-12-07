// Encoding: JPEG frames piped into x264, converted from the screenshot's full-range BT.601 to limited-range
// BT.709 4:2:0 with every colour tag set (§6.8). Preset medium and CRF 14 by default; drafts may go faster.
import { spawnTracked } from '../../lib/proc.mjs';
import { redact } from '../../lib/home.mjs';

/**
 * The ffmpeg arguments that encode an MJPEG stream on stdin to an H.264 file.
 * @param {{ fps: number, out: string, crf?: number, preset?: string }} options
 * @returns {string[]}
 */
export function encoderArgs({ fps, out, crf = 14, preset = 'medium' }) {
  return [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    // ffmpeg 7 and later take the tags from the frames, so setparams states them there as well
    '-vf', 'scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv',
    '-c:v', 'libx264', '-preset', preset, '-crf', String(crf),
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-an', out,
  ];
}

/**
 * Start an encoder. write() each JPEG in order (it waits when ffmpeg is busy), then end().
 * @param {{ fps: number, out: string, crf?: number, preset?: string }} options
 */
export function startEncoder(options) {
  const child = spawnTracked('ffmpeg', encoderArgs(options), { stdio: ['pipe', 'ignore', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', (chunk) => {
    stderr = (stderr + chunk).slice(-8000);
  });
  child.stdin.on('error', () => {}); // a dead encoder is reported by end()
  let exited = false;
  const done = new Promise((resolveDone, reject) => {
    child.on('error', (err) => reject(new Error(`ffmpeg could not start (${err.code ?? err.message})`)));
    child.on('close', (code, signal) => {
      exited = true;
      if (code === 0) resolveDone();
      else reject(new Error(`the encoder failed (${signal ?? `exit ${code}`}): ${redact(stderr.trim())}`));
    });
  });
  done.catch(() => {});
  return {
    // Waits while ffmpeg is busy; settles, with an error, if ffmpeg goes away (a killed encoder never drains).
    write(jpeg) {
      if (exited) return Promise.reject(new Error('the encoder has stopped'));
      if (child.stdin.write(jpeg)) return Promise.resolve();
      return new Promise((resolveWrite, rejectWrite) => {
        const onDrain = () => {
          child.off('close', onClose);
          resolveWrite();
        };
        const onClose = () => {
          child.stdin.off('drain', onDrain);
          rejectWrite(new Error('the encoder has stopped'));
        };
        child.stdin.once('drain', onDrain);
        child.once('close', onClose);
      });
    },
    async end() {
      child.stdin.end();
      await done;
    },
    kill() {
      child.kill('SIGKILL');
    },
  };
}

/**
 * The file people get (§6.13): the master film re-encoded for delivery, H.264 high profile at CRF 18 with its
 * bit rate capped at 12 Mbit/s (what video platforms recommend for 1080p), every colour tag kept, the sound and
 * the metadata (the comment tag) copied as they are, and the index at the front so it plays while loading. The
 * master in out/film.mp4 (CRF 14) stays for making other versions.
 * @param {string} master
 * @param {string} out
 * @param {{ signal?: AbortSignal }} [options]
 */
export async function encodeDelivery(master, out, { signal } = {}) {
  const { runFfmpeg, probeVideo } = await import('../../lib/ffmpeg.mjs');
  await runFfmpeg([
    '-loglevel', 'error', '-y', '-i', master, '-map', '0', '-map_metadata', '0',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-maxrate', '12M', '-bufsize', '24M', '-profile:v', 'high', '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-c:a', 'copy', '-movflags', '+faststart', out,
  ], { signal });
  const [a, b] = await Promise.all([probeVideo(master), probeVideo(out)]);
  if (a.frames !== b.frames || b.color_space !== 'bt709' || b.color_range !== 'tv') {
    throw new Error(`the delivery encode of ${master} does not match it (${b.frames} frames of ${a.frames}, ${b.color_space}/${b.color_range})`);
  }
  return out;
}
