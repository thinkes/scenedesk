// Task 17: the OpenAI image API and ComfyUI providers, against fake servers.
import assert from 'node:assert/strict';
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { runAdapter } from '../images/run.mjs';
import { fakeServer, setEnv, tmpDir, tmpHome, writeJson } from './helpers/index.mjs';

// A 2×2 PNG.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDK+mmyAAAAABJRU5ErkJggg==', 'base64');

function request(dir, extra = {}) {
  return { op: 'generate', prompt: 'an old man by a fence, ink wash', avoid: ['text', 'letters'], references: [], mask: null, size: '1024x1024', background: 'opaque', quality: 'medium', n: 1, seed: null, model: null, variant: 0, outDir: join(dir, 'out'), ...extra };
}

async function fakeOpenAI({ status = 200 } = {}) {
  const reply = () => (status === 200
    ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: [{ b64_json: PNG.toString('base64') }], usage: { input_tokens: 120, input_tokens_details: { text_tokens: 40, image_tokens: 80 }, output_tokens: 1000, total_tokens: 1120 } }) }
    : { status, body: JSON.stringify({ error: { message: 'slow down' } }) });
  const s = await fakeServer({ '/v1/images/generations': reply, '/v1/images/edits': reply });
  writeJson(process.env.SCENEDESK_HOME + '/config.json', { providers: { openai: { url: s.url } } });
  return s;
}

test('OpenAI generation: model, size, quality, background and the cost from usage', async (t) => {
  tmpHome();
  setEnv(t, { OPENAI_API_KEY: 'sk-test-123' });
  const s = await fakeOpenAI();
  t.after(() => s.close());
  const r = await runAdapter('openai', request(tmpDir('图 一')));
  const body = JSON.parse(s.calls[0].body);
  assert.equal(s.calls[0].url, '/v1/images/generations');
  assert.equal(body.model, 'gpt-image-2.5-sunburst');
  assert.equal(body.output_format, 'png');
  assert.match(body.prompt, /\nAvoid: text, letters$/);
  assert.equal(s.calls[0].headers.authorization, 'Bearer sk-test-123');
  assert.deepEqual([r.images[0].width, r.images[0].height], [2, 2]);
  assert.ok(Math.abs(r.cost.amount - (40 * 5 + 80 * 8 + 1000 * 30) / 1e6) < 1e-9);
});

test('OpenAI edit request carries references as data URLs and the avoid list', async (t) => {
  tmpHome();
  setEnv(t, { OPENAI_API_KEY: 'sk-test-123' });
  const s = await fakeOpenAI();
  t.after(() => s.close());
  const dir = tmpDir('参考 二');
  const refs = [join(dir, 'a.png'), join(dir, 'b.png')];
  for (const f of refs) writeFileSync(f, PNG);
  const r = await runAdapter('openai', request(dir, { op: 'edit', references: refs }));
  const last = s.calls.at(-1);
  const body = JSON.parse(last.body);
  assert.equal(last.url, '/v1/images/edits');
  assert.equal(body.images.length, 2);
  assert.match(body.images[0].image_url, /^data:image\/png;base64,/);
  assert.match(body.prompt, /Avoid: text, letters/);
  assert.ok(existsSync(r.images[0].path));
});

test('OpenAI 429 is retryable, 400 is not, and no key is a typed error', async (t) => {
  tmpHome();
  setEnv(t, { OPENAI_API_KEY: 'sk-test-123' });
  const busy = await fakeOpenAI({ status: 429 });
  const e429 = await runAdapter('openai', request(tmpDir('x'))).catch((e) => e);
  await busy.close();
  assert.equal(e429.retryable, true);
  assert.equal(e429.code, 'rate-limited');
  const bad = await fakeOpenAI({ status: 400 });
  const e400 = await runAdapter('openai', request(tmpDir('y'))).catch((e) => e);
  await bad.close();
  assert.equal(e400.retryable, false);
  assert.doesNotMatch(e400.message, /sk-test-123/);
  setEnv(t, { OPENAI_API_KEY: '' });
  const none = await runAdapter('openai', request(tmpDir('z'))).catch((e) => e);
  assert.equal(none.code, 'no-credentials');
});

async function fakeComfy() {
  const state = { prompt: null, polls: 0, uploads: 0 };
  const s = await fakeServer({
    '/upload/image': () => {
      state.uploads++;
      return { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'ref.png', subfolder: '', type: 'input' }) };
    },
    '/prompt': (call) => {
      state.prompt = JSON.parse(call.body.toString('utf8')).prompt;
      return { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt_id: 'p1' }) };
    },
    '/history/p1': () => {
      state.polls++;
      const done = state.polls >= 2;
      return { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(done ? { p1: { status: { status_str: 'success' }, outputs: { 9: { images: [{ filename: 'scenedesk_0001.png', subfolder: '', type: 'output' }] } } } } : {}) };
    },
    '/view': () => ({ headers: { 'Content-Type': 'image/png' }, body: PNG }),
  });
  return Object.assign(s, { state });
}

test('ComfyUI fills titled nodes, polls, downloads; a missing title is named', async (t) => {
  tmpHome();
  const s = await fakeComfy();
  t.after(() => s.close());
  writeJson(process.env.SCENEDESK_HOME + '/config.json', { providers: { comfyui: { url: s.url, pollMs: 20 } } });
  const dir = tmpDir('工作流');
  const req = request(dir, { size: '1280x720' });
  const r = await runAdapter('comfyui', req);
  assert.equal(s.state.prompt['6'].inputs.text, req.prompt);
  assert.equal(s.state.prompt['7'].inputs.text, 'text, letters');
  assert.deepEqual([s.state.prompt['5'].inputs.width, s.state.prompt['5'].inputs.height], [1280, 720]);
  assert.ok(s.state.polls >= 2);
  assert.equal(r.cost, null);
  assert.match(r.terms, /licence/);
  assert.ok(existsSync(r.images[0].path));

  const workflow = JSON.parse(readFileSync(new URL('../images/comfyui/workflows/txt2img.json', import.meta.url), 'utf8'));
  delete workflow['3']._meta;
  const noSeed = join(dir, 'no-seed.json');
  writeFileSync(noSeed, JSON.stringify(workflow));
  writeJson(process.env.SCENEDESK_HOME + '/config.json', { providers: { comfyui: { url: s.url, txt2img: noSeed } } });
  const e = await runAdapter('comfyui', request(dir)).catch((x) => x);
  assert.match(e.message, /scenedesk:seed/);
});

test('Google Gemini and Imagen providers: header auth, reference inlineData, aspectRatio, cost and key redaction', async (t) => {
  tmpHome();
  setEnv(t, { GEMINI_API_KEY: 'AIza-secret-test-key' });
  const s = await fakeServer({
    '/v1beta/models/gemini-2.5-flash-image:generateContent': () => ({
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: PNG.toString('base64') } }] } }] }),
    }),
    '/v1beta/models/imagen-3.0-generate-002:predict': () => ({
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ predictions: [{ bytesBase64Encoded: PNG.toString('base64'), mimeType: 'image/png' }] }),
    }),
  });
  t.after(() => s.close());
  writeJson(process.env.SCENEDESK_HOME + '/config.json', { providers: { google: { url: s.url } } });

  const dir = tmpDir('谷歌 生图');
  const ref = join(dir, 'ref.png');
  writeFileSync(ref, PNG);
  const r = await runAdapter('google', request(dir, { size: '1536x1024', references: [ref] }));
  const call = s.calls[0];
  assert.equal(call.headers['x-goog-api-key'], 'AIza-secret-test-key');
  assert.doesNotMatch(call.url, /AIza-secret-test-key/);
  const body = JSON.parse(call.body);
  assert.equal(body.contents[0].parts[0].inlineData.mimeType, 'image/png');
  assert.match(body.contents[0].parts[1].text, /Avoid: text, letters/);
  assert.equal(body.generationConfig.imageConfig.aspectRatio, '3:2');
  assert.deepEqual([r.images[0].width, r.images[0].height], [2, 2]);
  assert.equal(r.cost.amount, 0.039);

  // Imagen :predict path
  const r2 = await runAdapter('google', request(tmpDir('imagen'), { model: 'imagen-3.0-generate-002', size: '1024x1536' }));
  assert.equal(JSON.parse(s.calls[1].body).parameters.aspectRatio, '3:4');
  assert.ok(existsSync(r2.images[0].path));

  // Missing key is typed
  setEnv(t, { GEMINI_API_KEY: '', GOOGLE_API_KEY: '' });
  const none = await runAdapter('google', request(tmpDir('nokey'))).catch((x) => x);
  assert.equal(none.code, 'no-credentials');
});

test('local CLI bridge providers (antigravity agy & codex): direct write, stdout path fallback, and broken CLI handling', async (t) => {
  tmpHome();
  const binDir = tmpDir('cli-bin');
  const pngB64 = PNG.toString('base64');

  // Fake agy writes to a scratch file and prints its path on stdout (testing collectCliImage fallback)
  const fakeAgy = join(binDir, 'agy.mjs');
  const scratchPng = join(tmpDir('agy-scratch'), 'gen.png');
  writeFileSync(fakeAgy, `#!${process.execPath}
import { mkdirSync, writeFileSync, writeSync } from 'node:fs';
import { dirname } from 'node:path';
if (process.argv[2] === '--version') { writeSync(1, '1.5.13\\n'); process.exit(0); }
const f = ${JSON.stringify(scratchPng)};
mkdirSync(dirname(f), { recursive: true });
writeFileSync(f, Buffer.from(${JSON.stringify(pngB64)}, 'base64'));
console.log('Saved image to ' + f);
`);
  chmodSync(fakeAgy, 0o755);

  // Fake codex writes directly to codex-0.png in cwd and logs args so we verify -i reference forwarding
  const fakeCodex = join(binDir, 'codex.mjs');
  const argsLog = join(binDir, 'codex-args.json');
  writeFileSync(fakeCodex, `#!${process.execPath}
import { writeFileSync, writeSync } from 'node:fs';
if (process.argv[2] === '--version') { writeSync(1, 'codex-cli 0.99.0\\n'); process.exit(0); }
writeFileSync(${JSON.stringify(argsLog)}, JSON.stringify(process.argv.slice(2)));
writeFileSync('codex-0.png', Buffer.from(${JSON.stringify(pngB64)}, 'base64'));
`);
  chmodSync(fakeCodex, 0o755);

  setEnv(t, { SCENEDESK_AGY_BIN: fakeAgy, SCENEDESK_CODEX_BIN: fakeCodex });

  const agyRes = await runAdapter('antigravity', request(tmpDir('agy-out')));
  assert.ok(existsSync(agyRes.images[0].path));
  assert.equal(agyRes.cost.amount, 0);
  assert.equal(agyRes.cost.source, 'subscription');

  const codexDir = tmpDir('codex-out');
  const ref = join(codexDir, 'anchor.png');
  writeFileSync(ref, PNG);
  const codexRes = await runAdapter('codex', request(codexDir, { references: [ref] }));
  assert.ok(existsSync(codexRes.images[0].path));
  const loggedArgs = JSON.parse(readFileSync(argsLog, 'utf8'));
  assert.ok(loggedArgs.includes('-i') && loggedArgs.includes(ref), 'reference passed via -i');

  // Broken CLI reports provider-unavailable
  const broken = join(binDir, 'broken-codex');
  writeFileSync(broken, '#!/bin/sh\necho "Error: Missing optional dependency" >&2\nexit 1\n');
  chmodSync(broken, 0o755);
  setEnv(t, { SCENEDESK_CODEX_BIN: broken });
  const err = await runAdapter('codex', request(tmpDir('broken'))).catch((x) => x);
  assert.equal(err.code, 'provider-unavailable');
});
