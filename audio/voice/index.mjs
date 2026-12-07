// Voice (§6.10): every narration line synthesised once and cached by what makes it sound the way it does
// (provider, model, voice, settings and the text the voice is given), so an unchanged line is never paid for
// twice. A batch is planned first, with its count and estimate and a hash of the plan; it runs only when that
// exact plan is approved (or, in one-sentence mode, when it fits the budget the user set), and it stops before
// any call if the budget would be exceeded.
//
// A film's voice: voice/<line>.wav (48 kHz float, mono) and voice/voice.json { <line>: { key, provider, model,
// words, sampleRate, duration } }. The cache: <user data>/cache/voice/<key>.wav and <key>.json.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { canonicalJson, sha256 } from '../../lib/hash.mjs';
import { home, readCredential } from '../../lib/home.mjs';
import { addCost, assertBudget, budgetLeft } from '../../lib/ledger.mjs';
import { loadScript } from '../../lib/script.mjs';
import { spoken, tokenize } from '../../lib/text.mjs';
import { decodeAudio, readWav, writeWav } from '../../lib/wav.mjs';
import { applyLexicon, loadLexicon } from './lexicon.mjs';
import * as openai from './openai.mjs';
import * as system from './system.mjs';
import * as volcengine from './volcengine.mjs';

export const PROVIDERS = { volcengine, openai, system };
const DEFAULT_PRICES = JSON.parse(readFileSync(join(import.meta.dirname, 'prices.default.json'), 'utf8'));

/** The voice price table: the defaults, with the user's prices.json `voice` section over them. */
export function voicePrices() {
  let user = {};
  try {
    user = JSON.parse(readFileSync(home().prices, 'utf8')).voice ?? {};
  } catch {
    user = {};
  }
  const merged = structuredClone(DEFAULT_PRICES);
  for (const [provider, models] of Object.entries(user)) merged[provider] = { ...(merged[provider] ?? {}), ...models };
  return merged;
}

/** The model a voice uses, as its cache key and price table name it. */
export function modelOf({ provider, settings = {} }) {
  if (provider === 'volcengine') return settings.resource ?? 'seed-tts-2.0';
  if (provider === 'openai') return settings.model ?? 'gpt-4o-mini-tts';
  return provider;
}

/** What one character costs with a voice, in the table's currency. */
export function pricePerChar(voice, prices = voicePrices()) {
  const table = prices[voice.provider] ?? {};
  const entry = table[modelOf(voice)] ?? table['*'];
  if (!entry) throw new Error(`no price for ${voice.provider} ${modelOf(voice)}; add it to <user data>/prices.json`);
  return entry.perMillionChars / 1e6;
}

/** The cache key of a line. */
export function voiceKey({ provider, voice, settings = {}, text }) {
  return sha256(canonicalJson({ provider, model: modelOf({ provider, settings }), voice: voice ?? null, settings, text }));
}

const cacheDir = () => join(home().cache, 'voice');
const cachePaths = (key) => ({ wav: join(cacheDir(), `${key}.wav`), json: join(cacheDir(), `${key}.json`) });
export const isCached = (key) => existsSync(cachePaths(key).wav) && existsSync(cachePaths(key).json);

/**
 * The voice a film uses: film.json's (or its profile's), else one chosen for the language from the providers
 * the user has set up: Volcano Engine for Chinese, OpenAI, then the computer's own voice.
 */
export async function resolveVoice(film) {
  const set = film.settings.voice;
  if (set && set.provider) {
    if (set.provider !== 'recording' && !PROVIDERS[set.provider]) throw new Error(`unknown voice provider '${set.provider}'; use ${Object.keys(PROVIDERS).join(', ')} or recording`);
    return { provider: set.provider, voice: set.voice ?? null, settings: set.settings ?? {} };
  }
  if (film.settings.mode === 'gated') {
    throw new Error(`choose a voice for ${film.json.language}: set "voice": { "provider", "voice" } in film.json`);
  }
  const lang = String(film.json.language).split('-')[0];
  if (lang === 'zh' && (readCredential('VOLCENGINE_TTS_API_KEY') || readCredential('VOLCENGINE_TTS_APP_ID'))) {
    return { provider: 'volcengine', voice: 'zh_male_yuanboxiaoshu_uranus_bigtts', settings: { resource: 'seed-tts-2.0' }, chosen: true };
  }
  if (readCredential('OPENAI_API_KEY')) {
    return { provider: 'openai', voice: lang === 'zh' ? 'onyx' : 'sage', settings: { instructions: 'A calm, warm storyteller explaining something to a curious friend. Unhurried, clear, with natural pauses.' }, chosen: true };
  }
  return { provider: 'system', voice: await system.bestVoice(film.json.language), settings: {}, chosen: true };
}

/**
 * The film's own voice folder is a cache too: a line whose voice/voice.json entry was made with the same key
 * (the same text, voice and settings), and whose audio is there as WAV or FLAC, need not be made again. This is
 * what lets a film folder with its voice committed rebuild on another machine.
 */
function filmHas(film, id, key) {
  const indexFile = join(film.dir, 'voice', 'voice.json');
  if (!existsSync(indexFile)) return false;
  let index;
  try {
    index = JSON.parse(readFileSync(indexFile, 'utf8'));
  } catch {
    return false;
  }
  return index[id]?.key === key && ['wav', 'flac'].some((ext) => existsSync(join(film.dir, 'voice', `${id}.${ext}`)));
}

// The lines that are spoken, each with the text the voice is given.
function spokenLines(film) {
  const script = loadScript(join(film.dir, 'script.json'));
  const lexicon = loadLexicon(film);
  return script.lines
    .filter((line) => spoken(tokenize(line.text, film.json.language)).length > 0)
    .map((line) => ({ line, say: applyLexicon(line.text, lexicon) }));
}

/**
 * The lines that still need synthesising, with their characters and estimates.
 * @returns {Promise<{ voice, items: { line, chars, estimate, key }[], total, left, cached: number, planHash }>}
 */
export async function voicePlan(film) {
  const voice = await resolveVoice(film);
  if (voice.provider === 'recording') {
    const missing = spokenLines(film).filter(({ line }) => !existsSync(join(film.dir, 'voice', `${line.id}.wav`))).map(({ line }) => line.id);
    return { voice, items: [], total: 0, left: budgetLeft(film, 'voice'), cached: 0, missing, planHash: sha256(canonicalJson([])) };
  }
  const perChar = pricePerChar(voice);
  const items = [];
  let cached = 0;
  for (const { line, say } of spokenLines(film)) {
    const key = voiceKey({ ...voice, text: say });
    if (isCached(key) || filmHas(film, line.id, key)) {
      cached++;
      continue;
    }
    const chars = [...say].length;
    items.push({ line: line.id, chars, estimate: Math.round(chars * perChar * 1e6) / 1e6, key });
  }
  const total = Math.round(items.reduce((n, i) => n + i.estimate, 0) * 1e6) / 1e6;
  const planHash = sha256(canonicalJson({ voice: { provider: voice.provider, voice: voice.voice, settings: voice.settings }, items }));
  const plan = { voice, items, total, left: budgetLeft(film, 'voice'), cached, planHash };
  await mkdir(join(film.dir, 'voice'), { recursive: true });
  await writeFile(join(film.dir, 'voice', 'plan.json'), `${JSON.stringify({ ...plan, made: new Date().toISOString() }, null, 2)}\n`);
  return plan;
}

async function saveToCache(key, result, meta) {
  await mkdir(cacheDir(), { recursive: true });
  const { wav, json } = cachePaths(key);
  writeWav(wav, [result.pcm], 48000);
  const record = { ...meta, words: result.words ?? null, model: result.model, units: result.units, billed: result.billed ?? null, duration: result.pcm.length / 48000, created: new Date().toISOString() };
  const temp = `${json}.${process.pid}.tmp`;
  await writeFile(temp, `${JSON.stringify(record, null, 2)}\n`);
  await rename(temp, json);
  return record;
}

/** A line kept as FLAC in the film (to keep a committed film small) is decoded back to the WAV the timeline reads. */
async function restoreWav(film, id) {
  const wavFile = join(film.dir, 'voice', `${id}.wav`);
  const flacFile = join(film.dir, 'voice', `${id}.flac`);
  if (existsSync(wavFile) || !existsSync(flacFile)) return;
  const { channels } = await decodeAudio(flacFile);
  writeWav(wavFile, [channels[0]], 48000);
}

/** Copy every cached line of the film into voice/, and write voice/voice.json. Returns the lines missing. */
export async function materialize(film, voice) {
  const v = voice ?? (await resolveVoice(film));
  await mkdir(join(film.dir, 'voice'), { recursive: true });
  const indexFile = join(film.dir, 'voice', 'voice.json');
  const index = existsSync(indexFile) ? JSON.parse(await readFile(indexFile, 'utf8')) : {};
  const missing = [];
  for (const { line, say } of spokenLines(film)) {
    if (v.provider === 'recording') continue;
    const key = voiceKey({ ...v, text: say });
    if (!isCached(key)) {
      if (filmHas(film, line.id, key)) {
        await restoreWav(film, line.id);
        continue;
      }
      missing.push(line.id);
      continue;
    }
    const { wav, json } = cachePaths(key);
    const meta = JSON.parse(await readFile(json, 'utf8'));
    if (index[line.id]?.key !== key || !existsSync(join(film.dir, 'voice', `${line.id}.wav`))) {
      await copyFile(wav, join(film.dir, 'voice', `${line.id}.wav`));
    }
    index[line.id] = { key, provider: v.provider, model: meta.model, voice: v.voice, words: meta.words, sampleRate: 48000, duration: meta.duration, text: say };
  }
  await writeFile(indexFile, `${JSON.stringify(index, null, 2)}\n`);
  return missing;
}

/**
 * Synthesise the approved plan.
 * @param {object} film
 * @param {string} approveHash the planHash the person (or the budget, in one-sentence mode) approved
 * @param {{ only?: string[], approvedBy?: 'user' | 'budget', concurrency?: number }} [options]
 */
export async function voiceSynth(film, approveHash, { only, approvedBy = 'user', concurrency = 2 } = {}) {
  const plan = await voicePlan(film);
  if (plan.planHash !== approveHash) {
    throw new Error(`the voice plan changed since it was approved (it is now ${plan.planHash}); run \`scenedesk voice plan\` again and approve the new one`);
  }
  const items = only ? plan.items.filter((i) => only.includes(i.line)) : plan.items;
  const total = items.reduce((n, i) => n + i.estimate, 0);
  assertBudget(film, 'voice', total);
  const provider = PROVIDERS[plan.voice.provider];
  const lines = new Map(spokenLines(film).map(({ line, say }) => [line.id, say]));
  const queue = [...items];
  let made = 0;
  let paid = 0;
  const worker = async () => {
    for (;;) {
      const item = queue.shift();
      if (!item) return;
      const result = await provider.synthesize({ text: lines.get(item.line), voice: plan.voice.voice, language: film.json.language, settings: plan.voice.settings });
      await saveToCache(item.key, result, { provider: plan.voice.provider, voice: plan.voice.voice, settings: plan.voice.settings, text: lines.get(item.line) });
      const actual = typeof result.billed === 'number' && plan.voice.provider !== 'system' ? Math.round(result.billed * pricePerChar(plan.voice) * 1e6) / 1e6 : plan.voice.provider === 'system' ? 0 : null;
      await addCost(film, { kind: 'voice', provider: plan.voice.provider, model: result.model, units: result.units, estimate: item.estimate, actual, key: item.key, line: item.line, approvedBy });
      made++;
      paid += actual ?? item.estimate;
    }
  };
  const errors = [];
  await Promise.all(Array.from({ length: Math.max(1, concurrency) }, () => worker().catch((err) => {
    queue.length = 0;
    errors.push(err);
  })));
  await materialize(film, plan.voice);
  if (errors.length > 0) throw errors[0];
  return { made, cached: plan.cached, spent: Math.round(paid * 1e6) / 1e6 };
}

/**
 * The user's own recordings: <dir>/<line>.(wav|flac|m4a|mp3|aiff|ogg), converted to 48 kHz mono.
 * @returns {Promise<{ imported: string[], missing: string[] }>}
 */
export async function importRecordings(film, dir) {
  const files = new Map(readdirSync(dir).filter((f) => /\.(wav|flac|m4a|mp3|aiff?|ogg|opus)$/i.test(f)).map((f) => [f.slice(0, -extname(f).length), join(dir, f)]));
  await mkdir(join(film.dir, 'voice'), { recursive: true });
  const indexFile = join(film.dir, 'voice', 'voice.json');
  const index = existsSync(indexFile) ? JSON.parse(await readFile(indexFile, 'utf8')) : {};
  const imported = [];
  const missing = [];
  for (const { line } of spokenLines(film)) {
    const file = files.get(line.id);
    if (!file) {
      missing.push(line.id);
      continue;
    }
    const { channels } = await decodeAudio(file);
    writeWav(join(film.dir, 'voice', `${line.id}.wav`), [channels[0]], 48000);
    index[line.id] = { key: sha256(readFileSync(file)), provider: 'recording', model: 'recording', words: null, sampleRate: 48000, duration: channels[0].length / 48000, text: line.text };
    imported.push(line.id);
  }
  await writeFile(indexFile, `${JSON.stringify(index, null, 2)}\n`);
  return { imported, missing };
}

/** A line's audio in the film, as float samples at 48 kHz. */
export function lineAudio(film, lineId) {
  return readWav(join(film.dir, 'voice', `${lineId}.wav`)).channels[0];
}
