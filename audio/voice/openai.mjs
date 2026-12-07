// OpenAI speech: POST <url>/v1/audio/speech with { model, voice, input, instructions?, response_format: 'pcm' }
// (24 kHz, 16-bit, mono). The key is OPENAI_API_KEY. No word times come back; the timeline aligns the line.
import { providerConfig } from '../../lib/config.mjs';
import { readCredential } from '../../lib/home.mjs';
import { decodeAudio } from '../../lib/wav.mjs';
import { ProviderError } from './volcengine.mjs';

export const name = 'openai';
const DEFAULT_URL = 'https://api.openai.com';

/**
 * @param {{ text: string, voice: string, settings?: { model?: string, instructions?: string, speed?: number } }} req
 */
export async function synthesize({ text, voice, settings = {} }) {
  const key = readCredential('OPENAI_API_KEY');
  if (!key) throw new ProviderError('OpenAI speech needs OPENAI_API_KEY in the environment or in credentials.json', { code: 'no-credentials' });
  const model = settings.model ?? providerConfig(name).speechModel ?? 'gpt-4o-mini-tts';
  const body = { model, voice, input: text, response_format: 'pcm' };
  if (settings.instructions) body.instructions = settings.instructions;
  if (settings.speed) body.speed = settings.speed;
  let res;
  try {
    res = await fetch(`${(providerConfig(name).url ?? DEFAULT_URL).replace(/\/$/, '')}/v1/audio/speech`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (err) {
    throw new ProviderError(`could not reach OpenAI (${err.cause?.code ?? err.message})`, { code: 'network', retryable: true });
  }
  if (!res.ok) {
    let detail = '';
    try {
      detail = (await res.json()).error?.message ?? '';
    } catch {
      detail = '';
    }
    throw new ProviderError(`OpenAI answered HTTP ${res.status}${detail ? `: ${detail}` : ''}`, { status: res.status, code: res.status, retryable: res.status === 429 || res.status >= 500 });
  }
  const raw = Buffer.from(await res.arrayBuffer());
  if (raw.length === 0) throw new ProviderError('OpenAI sent no audio', { code: 'no-audio', retryable: true });
  const { channels } = await decodeAudio({ raw, format: 's16le', rate: 24000 });
  return { pcm: channels[0], sampleRate: 48000, units: { characters: [...text].length }, billed: null, model };
}
