// Task 12: voice providers, the voice cache, the lexicon, the ledger, plan and approve.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { applyLexicon } from '../audio/voice/lexicon.mjs';
import { voicePlan, voiceSynth } from '../audio/voice/index.mjs';
import * as volc from '../audio/voice/volcengine.mjs';
import { loadFilm, newFilm } from '../lib/film.mjs';
import { BudgetError, ledger } from '../lib/ledger.mjs';
import { fakeServer, readJson, setEnv, tmpDir, tmpHome, writeJson } from './helpers/index.mjs';
import { needs } from './helpers/needs.mjs';

// Half a second of a quiet tone as base64 s16le PCM at 24 kHz, in two chunks.
function pcmChunks() {
  const n = 12000;
  const buf = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(8000 * Math.sin((2 * Math.PI * 440 * i) / 24000)), i * 2);
  return [buf.subarray(0, n), buf.subarray(n)].map((b) => b.toString('base64'));
}

const sse = (events) => events.map(({ event, data }) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join('');

function volcEvents(text, { code } = {}) {
  if (code) return sse([{ event: 153, data: { code, message: 'speaker permission denied', data: null } }]);
  const [a, b] = pcmChunks();
  const chars = [...text.replace(/[。，！？]/g, '')];
  const words = chars.map((ch, i) => ({ word: ch, startTime: 0.205 + i * 0.1, endTime: 0.305 + i * 0.1, confidence: 0.9 }));
  return sse([
    { event: 352, data: { code: 0, message: '', data: a } },
    { event: 351, data: { code: 0, message: '', data: null, sentence: { text, words } } },
    { event: 352, data: { code: 0, message: '', data: b } },
    { event: 152, data: { code: 20000000, message: 'OK', data: null, usage: { text_words: [...text].length } } },
  ]);
}

// A fake Volcano Engine: every call answers with the events for its text, unless told to fail.
async function fakeVolc() {
  const state = { failOn: null, failStatus: 429, code: null };
  const server = await fakeServer({
    '/api/v3/tts/unidirectional/sse': (call) => {
      const n = server.calls.length;
      if (state.failOn === n) return { status: state.failStatus, body: JSON.stringify({ message: 'too many requests' }) };
      const text = JSON.parse(call.body.toString('utf8')).req_params.text;
      return { headers: { 'Content-Type': 'text/event-stream' }, body: volcEvents(text, { code: state.code }) };
    },
  });
  writeJson(join(process.env.SCENEDESK_HOME, 'config.json'), { providers: { volcengine: { url: server.url } } });
  return Object.assign(server, {
    failOnCall: (n, status = 429) => Object.assign(state, { failOn: n, failStatus: status }),
    failWith: (code) => Object.assign(state, { code }),
    ok: () => Object.assign(state, { failOn: null, code: null }),
  });
}

async function voiceFilm(lines, budget = 1) {
  const d = join(tmpDir('声音 测试'), 'film');
  await newFilm(d, { style: 'ink-wash', lang: 'zh' });
  const json = readJson(d, 'film.json');
  json.voice = { provider: 'volcengine', voice: 'zh_female_x', settings: { resource: 'seed-tts-2.0' } };
  json.budget = { images: 1, voice: budget, currency: 'USD' };
  writeJson(join(d, 'film.json'), json);
  writeJson(join(d, 'script.json'), { title: 't', language: 'zh', chapters: [{ id: 'c1', title: '一' }], lines: lines.map((text, i) => ({ id: `l0${i + 1}`, chapter: 'c1', text })) });
  return d;
}

test('Volcano SSE: audio joined and resampled, word times in seconds, errors name the code but never the key', { skip: needs('ffmpeg') }, async (t) => {
  tmpHome();
  setEnv(t, { VOLCENGINE_TTS_API_KEY: 'SECRET-123' });
  const s = await fakeVolc();
  t.after(() => s.close());
  const r = await volc.synthesize({ text: '其他人。', voice: 'zh_female_x', settings: {} });
  assert.equal(r.words[0].text, '其');
  assert.equal(r.words[0].start, 0.205);
  assert.ok(Math.abs(r.pcm.length - 24000) < 50, `${r.pcm.length} samples at 48 kHz`); // half a second
  assert.equal(s.calls[0].headers['x-api-key'], 'SECRET-123');
  assert.equal(s.calls[0].headers['x-api-resource-id'], 'seed-tts-2.0');
  assert.equal(JSON.parse(s.calls[0].body).req_params.audio_params.enable_subtitle, true);
  s.failWith(45000000);
  const e = await volc.synthesize({ text: '其他人。', voice: 'zh_female_x', settings: {} }).catch((x) => x);
  assert.match(e.message, /45000000/);
  assert.doesNotMatch(`${e.message}${e.stack}`, /SECRET-123/);
});

test('the lexicon changes what is said, longest first', () => {
  const lex = [{ write: 'AI时代', say: 'A I 时代' }, { write: 'AI', say: 'A I' }].sort((a, b) => b.write.length - a.write.length);
  assert.equal(applyLexicon('AI时代的AI', lex), 'A I 时代的A I');
});

test('plan, approve, cache, budget and a provider failing mid-batch', { skip: needs('ffmpeg') }, async (t) => {
  tmpHome();
  setEnv(t, { VOLCENGINE_TTS_API_KEY: 'SECRET-123' });
  const s = await fakeVolc();
  t.after(() => s.close());
  const d = await voiceFilm(['塞翁失马。', '焉知非福。', '近塞上之人。', '有善术者。']);

  await t.test('a changed line changes the plan hash; a stale hash or a short budget refuses before any call', async () => {
    const h1 = (await voicePlan(loadFilm(d))).planHash;
    const script = readJson(d, 'script.json');
    script.lines[1].text = '焉知非祸。';
    writeJson(join(d, 'script.json'), script);
    const plan = await voicePlan(loadFilm(d));
    assert.notEqual(plan.planHash, h1);
    await assert.rejects(voiceSynth(loadFilm(d), h1), /plan changed/);
    const json = readJson(d, 'film.json');
    json.budget.voice = 0.00001;
    writeJson(join(d, 'film.json'), json);
    await assert.rejects(voiceSynth(loadFilm(d), plan.planHash), BudgetError);
    json.budget.voice = 1;
    writeJson(join(d, 'film.json'), json);
    assert.equal(s.calls.length, 0);
  });

  await t.test('429 on the third line: two cached and costed once; the rerun pays only the rest', async () => {
    s.failOnCall(3, 429);
    const plan = await voicePlan(loadFilm(d));
    assert.equal(plan.items.length, 4);
    await assert.rejects(voiceSynth(loadFilm(d), plan.planHash, { concurrency: 1 }), /429/);
    assert.equal(ledger(d).length, 2);
    s.ok();
    const rest = await voicePlan(loadFilm(d));
    assert.equal(rest.items.length, 2);
    const r = await voiceSynth(loadFilm(d), rest.planHash);
    assert.equal(r.made, 2);
    assert.equal(ledger(d).length, 4);
    const index = readJson(d, 'voice', 'voice.json');
    assert.deepEqual(Object.keys(index).sort(), ['l01', 'l02', 'l03', 'l04']);
    assert.equal(index.l01.words[0].text, '塞');
  });

  await t.test('a cache hit makes no call', async () => {
    const calls = s.calls.length;
    const plan = await voicePlan(loadFilm(d));
    assert.equal(plan.items.length, 0);
    await voiceSynth(loadFilm(d), plan.planHash);
    assert.equal(s.calls.length, calls);
  });

  await t.test('the ledger records the billed characters at the price', () => {
    const entry = ledger(d)[0];
    assert.equal(entry.kind, 'voice');
    assert.equal(entry.units.characters, 5);
    assert.ok(Math.abs(entry.actual - (5 * 45) / 1e6) < 1e-9);
    assert.match(readFileSync(join(d, 'costs.json'), 'utf8'), /"approvedBy": "user"/);
  });
});
