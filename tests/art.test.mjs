// Task 19: the art bible, the generation plan with approval, retries, budget, import, and found pictures.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { artFulfill, artGenerate, artImport, artPlan, chooseImageProvider, planBible } from '../images/bible.mjs';
import { fetchFound, findPictures } from '../images/find.mjs';
import { readManifest } from '../images/library.mjs';
import { loadFilm, newFilm } from '../lib/film.mjs';
import { home } from '../lib/home.mjs';
import { venvPython } from '../lib/py.mjs';
import { BudgetError, ledger } from '../lib/ledger.mjs';
import { fakeServer, readJson, setEnv, tmpDir, tmpHome, writeJson } from './helpers/index.mjs';

const FAKE = new URL('./fixtures/providers/fake.mjs', import.meta.url).pathname;
const recipe = JSON.parse(readFileSync(new URL('../styles/ink-wash/art/recipe.json', import.meta.url), 'utf8'));
const prices = { fake: { '*': { perImage: 0.04 } } };

// Pictures for the fake provider to hand back: one clean brush picture on paper, one with words on it.
function pictures(dir) {
  const clean = join(dir, 'clean.png');
  const text = join(dir, 'with-text.png');
  execFileSync(venvPython(), ['-I', '-c', `
import sys
from PIL import Image, ImageDraw, ImageFont
paper = (239, 232, 218)
img = Image.new("RGB", (512, 512), paper)
d = ImageDraw.Draw(img)
for i in range(6):
    d.line([(120 + i * 40, 140), (160 + i * 30, 380)], fill=(59, 56, 50), width=8)
img.save(sys.argv[1])
img = Image.new("RGB", (512, 512), paper)
d = ImageDraw.Draw(img)
fonts = ["/System/Library/Fonts/Supplemental/Arial.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]
import os
font = next((ImageFont.truetype(f, 64) for f in fonts if os.path.exists(f)), ImageFont.load_default())
d.text((60, 220), "SALE 50%", fill=(27, 26, 23), font=font)
img.save(sys.argv[2])
`, clean, text]);
  return { clean, text };
}

function setup({ sequence = [], cost = 0.04 } = {}) {
  tmpHome();
  mkdirSync(join(home().root, 'providers'), { recursive: true });
  copyFileSync(FAKE, join(home().root, 'providers', 'fake.mjs'));
  const pics = pictures(tmpDir('图片'));
  writeFileSync(join(home().root, 'fake-provider.json'), JSON.stringify({ sequence: sequence.map((s) => (typeof s === 'string' ? { kind: 'png', file: pics[s] } : s)), default: { kind: 'png', file: pics.clean }, cost }));
  writeJson(home().prices, { images: prices });
  return pics;
}
const fakeCalls = () => (existsSync(join(home().root, 'fake-calls.jsonl')) ? readFileSync(join(home().root, 'fake-calls.jsonl'), 'utf8').trim().split('\n').length : 0);

const oneCharBible = {
  anchors: [{ name: 'style', subject: 'a quiet village by a river in mist', purpose: 'the look' }],
  characters: [{ name: 'man', description: 'an old man in a grey robe with a walking stick', views: ['front', 'side'] }],
  props: [{ name: 'horse', subject: 'a sturdy brown horse' }],
};

async function artFilm(bible, budget = 1) {
  const d = join(tmpDir('美术 测试'), 'film');
  await newFilm(d, { style: 'ink-wash', lang: 'en' });
  const json = readJson(d, 'film.json');
  json.images = { provider: 'fake', model: null };
  json.budget = { images: budget, voice: 1, currency: 'USD' };
  writeJson(join(d, 'film.json'), json);
  mkdirSync(join(d, 'art'), { recursive: true });
  writeJson(join(d, 'art', 'bible.json'), bible);
  return d;
}

test('plan order and references for one character', () => {
  const plan = planBible(oneCharBible, recipe, { provider: 'fake', prices });
  assert.deepEqual(plan.items.map((i) => [i.name, i.references]), [['style', []], ['man-front', ['style']], ['man-side', ['style', 'man-front']], ['horse', ['style']]]);
  assert.ok(plan.items.every((i) => i.avoid.includes('calligraphy') && i.avoid.includes('watermark')));
  assert.equal(plan.total, 0.16);
  assert.deepEqual(plan.items.map((i) => i.cutout), [false, true, true, true]);
});

test('a close, low-angle scene prompt carries the recipe words for both', () => {
  const bible = { ...oneCharBible, scenes: [{ name: 'kneel', subject: 'the old man kneels by the empty stable', refs: ['man'], size: 'close', angle: 'low' }] };
  const last = planBible(bible, recipe, { provider: 'fake', prices }).items.at(-1);
  assert.match(last.prompt, /close view.*seen from below/);
  assert.deepEqual(last.references, ['style', 'man-front']);
  assert.throws(() => planBible({ scenes: [{ name: 's', subject: 'x', refs: ['ghost'] }] }, recipe, { provider: 'fake', prices }), /ghost/);
});

test('text in the first try: regenerated as variant 1, two costed attempts, keyed into the manifest', async () => {
  setup({ sequence: ['text', 'clean'] });
  const d = await artFilm({ props: [{ name: 'lamp', subject: 'a paper lantern' }] });
  const plan = await artPlan(loadFilm(d));
  const r = await artGenerate(loadFilm(d), plan.planHash);
  assert.equal(r.made, 1);
  assert.equal(ledger(d).filter((e) => e.kind === 'images').length, 2);
  const entry = readManifest({ dir: d }).assets.lamp;
  assert.equal(entry.keyed, true);
  assert.ok(existsSync(join(d, 'art', entry.file)));
  assert.equal((await artPlan(loadFilm(d))).items[0].cached, true);
});

test('a budget covering two pictures stops before the third and calls nothing more', async () => {
  setup();
  const d = await artFilm(oneCharBible, 0.08);
  const plan = await artPlan(loadFilm(d));
  await assert.rejects(artGenerate(loadFilm(d), plan.planHash), BudgetError);
  assert.equal(fakeCalls(), 2);
});

test('429 on the third picture: two kept and costed once; the new plan has only the rest to make', async () => {
  setup({ sequence: ['clean', 'clean', { kind: 'fail', code: 'rate-limited', retryable: true }] });
  const d = await artFilm(oneCharBible);
  const plan = await artPlan(loadFilm(d));
  await assert.rejects(artGenerate(loadFilm(d), plan.planHash), (e) => e.retryable);
  assert.equal(ledger(d).length, 2);
  const next = await artPlan(loadFilm(d));
  assert.equal(next.items.filter((i) => !i.cached).length, plan.items.length - 2);
  assert.notEqual(next.planHash, undefined);
  await assert.rejects(artGenerate(loadFilm(d), 'not-the-hash'), /plan changed/);
});

test('import requires provenance and licence', async () => {
  setup();
  const d = await artFilm(oneCharBible);
  const { clean } = pictures(tmpDir('导入'));
  await assert.rejects(artImport(loadFilm(d), clean, { name: 'map' }), /--source/);
  await assert.rejects(artImport(loadFilm(d), clean, { name: 'map', source: 'my own drawing' }), /--licence/);
  await artImport(loadFilm(d), clean, { name: 'map', source: 'my own drawing', licence: 'my own' });
  assert.equal(readManifest({ dir: d }).assets.map.licence, 'my own');
});

test('found pictures: three museums searched, previews saved, one taken with its provenance', async (t) => {
  setup();
  const { clean } = pictures(tmpDir('博物馆'));
  const jpeg = readFileSync(clean);
  const s = await fakeServer({
    '/api/artworks/': () => ({ headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: [
      { id: 101, accession_number: '1950.1', title: 'Horse and Groom', creation_date: '1200s', creators: [{ description: 'Unknown (China)' }], url: 'https://example.museum/cma/101', share_license_status: 'CC0', images: { web: { url: `${s.url}/img/cma-web.png` }, print: { url: `${s.url}/img/cma-print.png` } } },
      { id: 102, accession_number: '1950.2', title: 'Restricted Work', share_license_status: 'Copyrighted', images: { web: { url: `${s.url}/img/cma-web.png` } } },
      { id: 103, accession_number: '1950.3', title: 'Unknown Status', images: { web: { url: `${s.url}/img/cma-web.png` } } },
    ] }) }),
    '/api/v1/artworks/search': () => ({ headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: [
      { id: 202, title: 'Mountain Village', image_id: 'abc', artist_display: 'Unknown', date_display: '1600', is_public_domain: true },
      { id: 203, title: 'Missing PD Flag', image_id: 'abc', artist_display: 'Unknown', date_display: '1950' },
      { id: 204, title: 'Not PD', image_id: 'abc', artist_display: 'Unknown', date_display: '1990', is_public_domain: false },
    ], config: { iiif_url: `${s.url}/iiif` } }) }),
    '/public/collection/v1.1/search': () => ({ headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ total: 2, objectIDs: [303, 304] }) }),
    '/public/collection/v1/objects/303': () => ({ headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ objectID: 303, isPublicDomain: true, primaryImage: `${s.url}/img/met.png`, primaryImageSmall: `${s.url}/img/met-small.png`, title: 'Old Man by a Stream', artistDisplayName: 'After a Song master', objectDate: '17th century', objectURL: 'https://example.museum/met/303' }) }),
    '/public/collection/v1/objects/304': () => ({ headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ objectID: 304, isPublicDomain: false, primaryImage: `${s.url}/img/x.png` }) }),
    '/img/cma-web.png': () => ({ body: jpeg }), '/img/cma-print.png': () => ({ body: jpeg }), '/img/met.png': () => ({ body: jpeg }), '/img/met-small.png': () => ({ body: jpeg }),
    '/iiif/abc/full/843,/0/default.jpg': () => ({ body: jpeg }), '/iiif/abc/full/1686,/0/default.jpg': () => ({ body: jpeg }),
  });
  t.after(() => s.close());
  writeJson(home().config, { providers: { museums: { cma: s.url, aic: s.url, met: s.url } } });
  const d = await artFilm(oneCharBible);
  const r = await findPictures('old man horse', { dir: join(d, 'art', 'found') });
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.found.map((f) => f.source), ['cma', 'aic', 'met']);
  assert.ok(r.found.every((f) => existsSync(f.previewFile) && f.licence.startsWith('CC0')));
  const taken = await fetchFound(r.folder, 3);
  await artImport(loadFilm(d), taken.file, { name: 'stream', source: taken.source, licence: taken.licence, credit: taken.credit, role: 'scene', fit: { w: 320, h: 180 } });
  const entry = readManifest({ dir: d }).assets.stream;
  assert.equal(entry.source, 'https://example.museum/met/303');
  assert.match(entry.credit, /Old Man by a Stream, After a Song master, 17th century\. The Metropolitan Museum of Art\./);
});

test('host agent built-in handoff (provider "agent" + artFulfill) enforces reference order, OCR check, keying and caching', async (t) => {
  tmpHome();
  const { clean, text } = pictures(tmpDir('内置生图'));
  const d = join(tmpDir('agent-art'), 'film');
  await newFilm(d, { style: 'ink-wash', lang: 'en' });
  mkdirSync(join(d, 'art'), { recursive: true });
  writeJson(join(d, 'art', 'bible.json'), {
    anchors: [{ name: 'style', subject: 'misty hills', purpose: 'style anchor' }],
    characters: [{ name: 'man', description: 'an old man in a grey robe', views: ['front'] }],
  });

  const plan = await artPlan(loadFilm(d), { provider: 'agent' });
  assert.equal(plan.provider, 'agent');
  assert.equal(plan.total, 0);
  // artGenerate directs agent mode to artFulfill
  await assert.rejects(artGenerate(loadFilm(d), plan.planHash), /art fulfill/);
  // cannot fulfill man-front before style anchor exists
  await assert.rejects(artFulfill(loadFilm(d), 'man-front', clean, { via: 'antigravity' }), /needs style first/);
  // image with painted text is rejected by checkImage
  await assert.rejects(artFulfill(loadFilm(d), 'style', text, { via: 'antigravity' }), /failed image checks/);

  // clean anchor passes, then character cutout passes and is keyed to transparent PNG
  await artFulfill(loadFilm(d), 'style', clean, { via: 'antigravity' });
  const midPlan = await artPlan(loadFilm(d));
  assert.equal(midPlan.items[0].cached, true);
  assert.ok(existsSync(midPlan.items[1].referenceFiles[0]), 'downstream item receives anchor reference path');

  const charRes = await artFulfill(loadFilm(d), 'man-front', clean, { via: 'antigravity' });
  assert.equal(charRes.keyed, true);
  const manifest = readManifest({ dir: d });
  assert.equal(manifest.assets['man-front'].provider, 'antigravity');
  assert.equal((await artPlan(loadFilm(d))).items.every((i) => i.cached), true);

  // provider auto-selection priority: GEMINI_API_KEY -> google, OPENAI_API_KEY -> openai
  setEnv(t, { GEMINI_API_KEY: 'g-key', OPENAI_API_KEY: 'o-key' });
  assert.equal(await chooseImageProvider({ json: {}, settings: {} }), 'google');
  setEnv(t, { GEMINI_API_KEY: '', GOOGLE_API_KEY: '', OPENAI_API_KEY: 'o-key' });
  assert.equal(await chooseImageProvider({ json: {}, settings: {} }), 'openai');
});
