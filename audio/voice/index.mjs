// Voice (§6.10): every narration line synthesised once and cached by what makes it sound the way it does
// (provider, model, voice, settings and the text the voice is given), so an unchanged line is never paid for
// twice. A batch is planned first, with its count and estimate and a hash of the plan; it runs only when that
// exact plan is approved (or, in one-sentence mode, when it fits the budget the user set), and it stops before
// any call if the budget would be exceeded.
//
// A film's voice: voice/<line>.wav (48 kHz float, mono) and voice/voice.json { <line>: { key, provider, model,
// words, sampleRate, duration } }. The cache: <user data>/cache/voice/<key>.wav and <key>.json.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { copyFile, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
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
    // the computer's voice with none named is the one it would choose, named here, so the cache keys on the voice
    // that is heard: a machine whose best voice is another one makes its lines again, in one voice
    const voice = set.voice ?? (set.provider === 'system' ? await system.bestVoice(film.json.language) : null);
    return { provider: set.provider, voice, settings: set.settings ?? {} };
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
 * Resolve the effective voice + per-line delivery settings for one script line.
 * `delivery` maps to OpenAI's `instructions` and Volcano Engine's `context`; the computer's voice and Volcano Engine's 1.0
 * voices ignore it, reported as `ignoredDelivery`.
 */
export function resolveLineVoice(film, line, defaultVoice) {
  let base = defaultVoice;
  if (line.speaker) {
    const named = film.settings.voices?.[line.speaker];
    if (!named || !named.provider) {
      throw new Error(`line ${line.id} names speaker '${line.speaker}', which has no voice in film.json "voices"`);
    }
    if (named.provider !== 'recording' && !PROVIDERS[named.provider]) {
      throw new Error(`speaker '${line.speaker}': unknown voice provider '${named.provider}'; use ${Object.keys(PROVIDERS).join(', ')} or recording`);
    }
    base = { provider: named.provider, voice: named.voice ?? null, settings: named.settings ?? {} };
  }
  const settings = { ...(base.settings ?? {}) };
  let ignoredDelivery = false;
  if (line.delivery) {
    if (base.provider === 'openai') {
      settings.instructions = settings.instructions ? `${settings.instructions} ${line.delivery}` : line.delivery;
    } else if (base.provider === 'volcengine' && /-1\.0/.test(settings.resource ?? '')) {
      ignoredDelivery = true; // the 1.0 voices take no context (audio/voice/volcengine.mjs): said as written
    } else if (base.provider === 'volcengine') {
      settings.context = settings.context ? `${settings.context} ${line.delivery}` : line.delivery;
    } else if (base.provider === 'system') {
      ignoredDelivery = true;
    }
  }
  return { voice: { provider: base.provider, voice: base.voice ?? null, settings }, ignoredDelivery };
}

/**
 * The lines that still need synthesising, with their characters and estimates.
 * @returns {Promise<{ voice, items: { line, chars, estimate, key, speaker?, delivery? }[], total, left, cached: number, ignoredDelivery?: string[], missing?: string[], planHash }>}
 */
export async function voicePlan(film) {
  const voice = await resolveVoice(film);
  const spokenList = spokenLines(film);
  if (voice.provider === 'recording' && spokenList.every(({ line }) => !line.speaker)) {
    const missing = spokenList.filter(({ line }) => !existsSync(join(film.dir, 'voice', `${line.id}.wav`))).map(({ line }) => line.id);
    return { voice, items: [], total: 0, left: budgetLeft(film, 'voice'), cached: 0, missing, planHash: sha256(canonicalJson([])) };
  }
  const items = [];
  const missing = [];
  const ignoredDelivery = [];
  let cached = 0;
  for (const { line, say } of spokenList) {
    const { voice: lineVoice, ignoredDelivery: ignored } = resolveLineVoice(film, line, voice);
    if (ignored) ignoredDelivery.push(line.id);
    if (lineVoice.provider === 'recording') {
      if (!existsSync(join(film.dir, 'voice', `${line.id}.wav`))) missing.push(line.id);
      continue;
    }
    const key = voiceKey({ ...lineVoice, text: say });
    if (isCached(key) || filmHas(film, line.id, key)) {
      cached++;
      continue;
    }
    const perChar = pricePerChar(lineVoice);
    const chars = [...say].length;
    items.push({
      line: line.id,
      chars,
      estimate: Math.round(chars * perChar * 1e6) / 1e6,
      key,
      ...(line.speaker ? { speaker: line.speaker } : {}),
      ...(line.delivery ? { delivery: line.delivery } : {}),
    });
  }
  const total = Math.round(items.reduce((n, i) => n + i.estimate, 0) * 1e6) / 1e6;
  const planHash = sha256(canonicalJson({ voice: { provider: voice.provider, voice: voice.voice, settings: voice.settings }, items }));
  const plan = { voice, items, total, left: budgetLeft(film, 'voice'), cached, ...(ignoredDelivery.length ? { ignoredDelivery } : {}), ...(missing.length ? { missing } : {}), planHash };
  await mkdir(join(film.dir, 'voice'), { recursive: true });
  // written again only when the plan changed, so rebuilding a film leaves its folder as it was
  const file = join(film.dir, 'voice', 'plan.json');
  const { made: _made, ...before } = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  if (canonicalJson(before) !== canonicalJson(JSON.parse(JSON.stringify(plan)))) {
    await writeFile(file, `${JSON.stringify({ ...plan, made: new Date().toISOString() }, null, 2)}\n`);
  }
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
    const { voice: lineVoice } = resolveLineVoice(film, line, v);
    if (lineVoice.provider === 'recording') continue;
    const key = voiceKey({ ...lineVoice, text: say });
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
    // the same audio keeps what was learned about it (the word times speech recognition found, kept so that a
    // rebuild need not recognise it again); another audio starts afresh
    const same = index[line.id]?.key === key ? index[line.id] : {};
    index[line.id] = { ...same, key, provider: lineVoice.provider, model: meta.model, voice: lineVoice.voice, words: meta.words, sampleRate: 48000, duration: meta.duration, text: say };
  }
  // A line taken out of the script takes its made voice with it: the entry, and the copies the cache can make again
  // (otherwise delivery keeps a FLAC of it and the credits and licence checks still count it). A person's own
  // recording stays, entry and file, in case the line comes back.
  const ids = new Set(loadScript(join(film.dir, 'script.json')).lines.map((l) => l.id));
  for (const [id, entry] of Object.entries(index)) {
    if (ids.has(id) || entry?.provider === 'recording') continue;
    for (const ext of ['wav', 'flac']) await rm(join(film.dir, 'voice', `${id}.${ext}`), { force: true });
    delete index[id];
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
  const spokenMap = new Map(spokenLines(film).map(({ line, say }) => [line.id, { line, say }]));
  const queue = [...items];
  let made = 0;
  let paid = 0;
  const worker = async () => {
    for (;;) {
      const item = queue.shift();
      if (!item) return;
      const { line, say } = spokenMap.get(item.line);
      const { voice: lineVoice } = resolveLineVoice(film, line, plan.voice);
      const provider = PROVIDERS[lineVoice.provider];
      const result = await provider.synthesize({ text: say, voice: lineVoice.voice, language: film.json.language, settings: lineVoice.settings });
      await saveToCache(item.key, result, { provider: lineVoice.provider, voice: lineVoice.voice, settings: lineVoice.settings, text: say });
      const actual = typeof result.billed === 'number' && lineVoice.provider !== 'system' ? Math.round(result.billed * pricePerChar(lineVoice) * 1e6) / 1e6 : lineVoice.provider === 'system' ? 0 : null;
      await addCost(film, { kind: 'voice', provider: lineVoice.provider, model: result.model, units: result.units, estimate: item.estimate, actual, key: item.key, line: item.line, approvedBy });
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
