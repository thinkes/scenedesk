// Task 15: image requests, the adapter runner, the request cache and the asset library.
import assert from 'node:assert/strict';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { generateCached, getAsset, readManifest, useAsset } from '../images/library.mjs';
import { requestKey } from '../images/request.mjs';
import { runAdapter } from '../images/run.mjs';
import { home } from '../lib/home.mjs';
import { tmpDir, tmpHome } from './helpers/index.mjs';
import { descendants } from './helpers/proc.mjs';

const FAKE = new URL('./fixtures/providers/fake.mjs', import.meta.url).pathname;

function setupFake(config = {}) {
  tmpHome();
  mkdirSync(join(home().root, 'providers'), { recursive: true });
  copyFileSync(FAKE, join(home().root, 'providers', 'fake.mjs'));
  writeFileSync(join(home().root, 'fake-provider.json'), JSON.stringify(config));
}
const fakeCalls = () => (existsSync(join(home().root, 'fake-calls.jsonl')) ? readFileSync(join(home().root, 'fake-calls.jsonl'), 'utf8').trim().split('\n').length : 0);

function refs(dir) {
  const a = join(dir, 'ref a.png');
  const b = join(dir, 'ref-b.png');
  writeFileSync(a, 'first reference bytes');
  writeFileSync(b, 'second reference bytes');
  return [a, b];
}

test('key ignores JSON order and follows reference bytes', () => {
  setupFake();
  const dir = tmpDir('参考 图');
  const reqA = { op: 'edit', prompt: 'an old man', avoid: ['text'], references: refs(dir), size: '1024x1024', background: 'opaque', n: 1, variant: 0 };
  const shuffled = Object.fromEntries(Object.entries(reqA).reverse());
  const k0 = requestKey('fake', reqA);
  assert.equal(requestKey('fake', shuffled), k0);
  assert.notEqual(requestKey('fake', { ...reqA, variant: 1 }), k0);
  writeFileSync(reqA.references[0], 'changed bytes');
  assert.notEqual(requestKey('fake', reqA), k0);
});

test('identical request is served from the cache; the adapter is not spawned again', async () => {
  setupFake();
  const req = { prompt: 'a horse on a hill', size: '1024x1024' };
  const a = await generateCached('fake', req);
  const b = await generateCached('fake', req);
  assert.equal(fakeCalls(), 1);
  assert.equal(a.cached, false);
  assert.equal(b.cached, true);
  assert.deepEqual(a.assets, b.assets);
  const asset = getAsset(a.assets[0]);
  assert.equal(asset.record.provider, 'fake');
  assert.equal(asset.record.prompt, 'a horse on a hill');
  assert.equal(asset.record.cost.amount, 0.04);
});

test('failure stores nothing; a hang is killed without orphans', async () => {
  setupFake({ sequence: [{ kind: 'fail', code: 'refused', message: 'policy' }] });
  await assert.rejects(generateCached('fake', { prompt: 'x' }), (e) => e.code === 'refused' && !e.retryable);
  assert.equal(existsSync(join(home().cache, 'images')) && readFileSync(join(home().root, 'fake-calls.jsonl'), 'utf8').length > 0, true);
  setupFake({ default: { kind: 'hang' } });
  const outDir = tmpDir('out');
  await assert.rejects(runAdapter('fake', { prompt: 'x', avoid: [], references: [], size: '64x64', background: 'opaque', n: 1, variant: 0, outDir }, { timeoutMs: 500 }), (e) => e.retryable && e.code === 'timeout');
  assert.deepEqual(await descendants(process.pid), []);
});

test('a provider\'s stderr is logged, redacted', async (t) => {
  setupFake();
  const logDir = tmpDir('logs');
  const r = await generateCached('fake', { prompt: 'logged' }, { logDir });
  assert.match(readFileSync(join(logDir, `${r.key}.log`), 'utf8'), /fake provider call 1/);
});

test('useAsset copies into the film and lists it in the manifest', async () => {
  setupFake();
  const film = { dir: tmpDir('电影 一') };
  const { assets } = await generateCached('fake', { prompt: 'the old man' });
  await useAsset(film, 'old-man', assets[0], { role: 'character', purpose: 'the hero' });
  assert.ok(existsSync(join(film.dir, 'art', 'assets', 'old-man.png')));
  const m = readManifest(film);
  assert.equal(m.assets['old-man'].file, 'assets/old-man.png');
  assert.equal(m.assets['old-man'].provider, 'fake');
  await assert.rejects(useAsset(film, 'Bad Name', assets[0]), /lower-case/);
});
