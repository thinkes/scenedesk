// Volcano Engine (豆包语音) speech, through its V3 HTTP SSE interface: one line in, audio and word times out.
//
// POST <url>/api/v3/tts/unidirectional/sse with X-Api-Key (or the older X-Api-App-Id + X-Api-Access-Key),
// X-Api-Resource-Id (seed-tts-2.0 by default; seed-tts-1.0 for 1.0 voices) and X-Api-Request-Id. Events:
// 352 carries base64 PCM, 351 (and the subtitle event of 2.0 voices) carries a sentence with word times in
// seconds from the start of the session, and code 20000000 ends the session with the billed characters.
// Any other code is an error that names it; no header value is ever put in an error.
import { randomUUID } from 'node:crypto';
import { providerConfig } from '../../lib/config.mjs';
import { readCredential } from '../../lib/home.mjs';
import { decodeAudio } from '../../lib/wav.mjs';

export const name = 'volcengine';
const DEFAULT_URL = 'https://openspeech.bytedance.com';
const RATE = 24000;

export class ProviderError extends Error {
  constructor(message, { code, status, retryable = false } = {}) {
    super(message);
    this.name = 'ProviderError';
    Object.assign(this, { code, status, retryable });
  }
}

function headers(resource) {
  const key = readCredential('VOLCENGINE_TTS_API_KEY');
  const out = { 'Content-Type': 'application/json', 'X-Api-Resource-Id': resource, 'X-Api-Request-Id': randomUUID(), 'X-Control-Require-Usage-Tokens-Return': '*' };
  if (key) return { ...out, 'X-Api-Key': key };
  const app = readCredential('VOLCENGINE_TTS_APP_ID');
  const access = readCredential('VOLCENGINE_TTS_ACCESS_KEY');
  if (app && access) return { ...out, 'X-Api-App-Id': app, 'X-Api-Access-Key': access };
  throw new ProviderError('Volcano Engine speech needs VOLCENGINE_TTS_API_KEY (or VOLCENGINE_TTS_APP_ID and VOLCENGINE_TTS_ACCESS_KEY) in the environment or in credentials.json', { code: 'no-credentials' });
}

// One SSE event's JSON, or null for a line that is not data.
function parseEvent(block) {
  const data = block
    .split('\n')
    .filter((l) => l.startsWith('data:'))
    .map((l) => l.slice(5).trim())
    .join('\n');
  if (data === '') return null;
  try {
    return JSON.parse(data);
  } catch {
    throw new ProviderError('Volcano Engine sent an event that is not JSON', { code: 'bad-response', retryable: true });
  }
}

/** Is the resource a 1.0 one (word times from enable_timestamp) rather than 2.0 (enable_subtitle)? */
const isOne = (resource) => /-1\.0/.test(resource);

/**
 * @param {{ text: string, voice: string, settings?: { resource?: string, speechRate?: number, loudnessRate?: number, emotion?: string, context?: string } }} req
 */
export async function synthesize({ text, voice, settings = {} }) {
  const resource = settings.resource ?? 'seed-tts-2.0';
  const url = `${(providerConfig(name).url ?? DEFAULT_URL).replace(/\/$/, '')}/api/v3/tts/unidirectional/sse`;
  const audioParams = { format: 'pcm', sample_rate: RATE, speech_rate: settings.speechRate ?? 0, loudness_rate: settings.loudnessRate ?? 0 };
  if (settings.emotion) audioParams.emotion = settings.emotion;
  if (isOne(resource)) audioParams.enable_timestamp = true;
  else audioParams.enable_subtitle = true;
  const additions = {};
  if (settings.context && !isOne(resource)) additions.context_texts = [settings.context];
  const body = { user: { uid: 'scenedesk' }, req_params: { text, speaker: voice, audio_params: audioParams, additions: JSON.stringify(additions) } };

  let res;
  try {
    res = await fetch(url, { method: 'POST', headers: headers(resource), body: JSON.stringify(body) });
  } catch (err) {
    throw new ProviderError(`could not reach Volcano Engine (${err.cause?.code ?? err.message})`, { code: 'network', retryable: true });
  }
  if (!res.ok) {
    const retryable = res.status === 429 || res.status >= 500;
    let detail = '';
    try {
      const j = await res.json();
      detail = j.message ?? j.header?.message ?? '';
    } catch {
      detail = '';
    }
    throw new ProviderError(`Volcano Engine answered HTTP ${res.status}${detail ? `: ${detail}` : ''}`, { status: res.status, code: res.status, retryable });
  }

  const chunks = [];
  const words = [];
  let billed = null;
  let finished = false;
  const decoder = new TextDecoder();
  let buffer = '';
  const handle = (event) => {
    if (!event) return;
    const code = event.code ?? 0;
    if (code === 20000000) {
      finished = true;
      billed = event.usage?.text_words ?? null;
      return;
    }
    if (code !== 0) {
      const retryable = code === 55000000 || /concurrency|quota/i.test(event.message ?? '');
      throw new ProviderError(`Volcano Engine error ${code}: ${event.message ?? ''}`.trim(), { code, retryable });
    }
    if (typeof event.data === 'string' && event.data !== '') chunks.push(Buffer.from(event.data, 'base64'));
    const sentence = event.sentence ?? event.subtitle;
    for (const w of sentence?.words ?? []) {
      if (typeof w.startTime === 'number') words.push({ text: w.word, start: w.startTime, end: w.endTime, prob: w.confidence });
    }
  };
  for await (const piece of res.body) {
    buffer += decoder.decode(piece, { stream: true });
    let cut;
    while ((cut = buffer.indexOf('\n\n')) >= 0) {
      handle(parseEvent(buffer.slice(0, cut)));
      buffer = buffer.slice(cut + 2);
    }
  }
  if (buffer.trim() !== '') handle(parseEvent(buffer));
  if (!finished) throw new ProviderError('Volcano Engine ended the stream before the session finished', { code: 'incomplete', retryable: true });
  const raw = Buffer.concat(chunks);
  if (raw.length === 0) throw new ProviderError('Volcano Engine sent no audio', { code: 'no-audio', retryable: true });
  const { channels } = await decodeAudio({ raw, format: 's16le', rate: RATE });
  return { pcm: channels[0], sampleRate: 48000, words: words.length > 0 ? words : undefined, units: { characters: billed ?? [...text].length }, billed, model: resource };
}
