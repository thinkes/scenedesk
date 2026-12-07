// WAV files and audio decoding. scenedesk keeps audio as 48 kHz float32 internally; anything else is decoded and
// resampled through ffmpeg.
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { runFfmpeg } from './ffmpeg.mjs';

export const RATE = 48000;

/**
 * Read a PCM or float WAV file.
 * @param {string} file
 * @returns {{ channels: Float32Array[], sampleRate: number }}
 */
export function readWav(file) {
  const buf = readFileSync(file);
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') throw new Error(`${file} is not a WAV file`);
  let pos = 12;
  let fmt;
  let data;
  while (pos + 8 <= buf.length) {
    const id = buf.toString('ascii', pos, pos + 4);
    const size = buf.readUInt32LE(pos + 4);
    if (id === 'fmt ') fmt = { format: buf.readUInt16LE(pos + 8), channels: buf.readUInt16LE(pos + 10), sampleRate: buf.readUInt32LE(pos + 12), bits: buf.readUInt16LE(pos + 22) };
    if (id === 'data') data = buf.subarray(pos + 8, pos + 8 + size);
    pos += 8 + size + (size % 2);
  }
  if (!fmt || !data) throw new Error(`${file} has no fmt or data chunk`);
  let { format } = fmt;
  if (format === 0xfffe) format = fmt.bits === 32 && data.length % 4 === 0 ? 3 : 1; // WAVE_FORMAT_EXTENSIBLE
  const bytes = fmt.bits / 8;
  const frames = Math.floor(data.length / (bytes * fmt.channels));
  const channels = Array.from({ length: fmt.channels }, () => new Float32Array(frames));
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < fmt.channels; c++) {
      const at = (i * fmt.channels + c) * bytes;
      let v;
      if (format === 3 && bytes === 4) v = data.readFloatLE(at);
      else if (bytes === 2) v = data.readInt16LE(at) / 32768;
      else if (bytes === 3) v = data.readIntLE(at, 3) / 8388608;
      else if (bytes === 4) v = data.readInt32LE(at) / 2147483648;
      else if (bytes === 1) v = (data[at] - 128) / 128;
      else throw new Error(`${file}: ${fmt.bits}-bit samples are not supported`);
      channels[c][i] = v;
    }
  }
  return { channels, sampleRate: fmt.sampleRate };
}

/**
 * Write float32 WAV (or 16-bit with { bits: 16 }), atomically.
 * @param {string} file
 * @param {Float32Array[]} channels
 * @param {number} [sampleRate]
 * @param {{ bits?: 16 | 32 }} [options]
 */
export function writeWav(file, channels, sampleRate = RATE, { bits = 32 } = {}) {
  const n = channels[0]?.length ?? 0;
  const nc = channels.length;
  const bytes = bits / 8;
  const buf = Buffer.alloc(44 + n * nc * bytes);
  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + n * nc * bytes, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(bits === 32 ? 3 : 1, 20);
  buf.writeUInt16LE(nc, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * nc * bytes, 28);
  buf.writeUInt16LE(nc * bytes, 32);
  buf.writeUInt16LE(bits, 34);
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(n * nc * bytes, 40);
  let at = 44;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < nc; c++) {
      const v = channels[c][i];
      if (bits === 32) buf.writeFloatLE(Number.isFinite(v) ? v : 0, at);
      else buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32767))), at);
      at += bytes;
    }
  }
  const temp = `${file}.${process.pid}.tmp`;
  writeFileSync(temp, buf);
  renameSync(temp, file);
  return file;
}

/**
 * Decode any audio file (or raw PCM bytes) to float32 at a sample rate, through ffmpeg.
 * @param {string | { raw: Buffer, format: 's16le' | 'f32le', rate: number, channels?: number }} input
 * @param {{ sampleRate?: number, channels?: number }} [options]
 * @returns {Promise<{ channels: Float32Array[], sampleRate: number }>}
 */
export async function decodeAudio(input, { sampleRate = RATE, channels = 1 } = {}) {
  const args = typeof input === 'string'
    ? ['-v', 'error', '-i', input]
    : ['-v', 'error', '-f', input.format, '-ar', String(input.rate), '-ac', String(input.channels ?? 1), '-i', '-'];
  // ffmpeg's own resampler with a long filter: soxr is not in every ffmpeg build
  const { stdout } = await runFfmpeg(
    [...args, '-af', `aresample=${sampleRate}:filter_size=64:phase_shift=10:cutoff=0.97`, '-ac', String(channels), '-f', 'f32le', '-'],
    typeof input === 'string' ? {} : { input: input.raw },
  );
  const all = new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.length - (stdout.length % 4)));
  const frames = Math.floor(all.length / channels);
  const out = Array.from({ length: channels }, () => new Float32Array(frames));
  for (let i = 0; i < frames; i++) for (let c = 0; c < channels; c++) out[c][i] = all[i * channels + c];
  return { channels: out, sampleRate };
}

/** Seconds of audio in a channel list. */
export const durationOf = ({ channels, sampleRate }) => (channels[0]?.length ?? 0) / sampleRate;

/**
 * A WAV kept small and lossless enough to keep: FLAC, 16-bit with triangular dither, at its own rate. Narration
 * loses nothing anyone can hear, at about a third of the float WAV's size.
 */
export async function encodeFlac(wav, flac) {
  await runFfmpeg(['-v', 'error', '-y', '-i', wav, '-af', 'aresample=osf=s16:dither_method=triangular', '-c:a', 'flac', '-compression_level', '8', flac]);
  return flac;
}
