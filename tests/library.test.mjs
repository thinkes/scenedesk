// Task 23a: the library — item format, index, search, user library, promote, pack and install.
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { withFilmPage } from '../engine/render/open.mjs';
import { offsetAnchor, presetContext, withDefaults } from '../engine/runtime/library.js';
import { resolveAnchor } from '../engine/runtime/anchors.js';
import { home, libRoot } from '../lib/home.mjs';
import { allEntries, applyEntry, buildIndex, installPack, KINDS, libraryRoots, packItems, promotePart, promoteSound, resolveItem, search, validateItem } from '../lib/library.mjs';
import { readZip, writeZip } from '../lib/zip.mjs';
import { tmpDir, tmpHome, writeJson } from './helpers/index.mjs';
import { fixturePath } from './helpers/page.mjs';
import { needs } from './helpers/needs.mjs';

const repoRoot = { name: 'repo', dir: join(libRoot(), 'library') };

test('the index lists every repository item once, with its kind and styles', () => {
  const index = buildIndex([repoRoot]);
  const folders = KINDS.flatMap((k) => (existsSync(join(repoRoot.dir, k)) ? readdirSync(join(repoRoot.dir, k)).filter((id) => existsSync(join(repoRoot.dir, k, id, 'item.json'))).map((id) => `${k}/${id}`) : []));
  const rows = index.filter((r) => r.kind !== 'sound').map((r) => `${r.kind}/${r.id}`);
  assert.deepEqual([...rows].sort(), [...folders].sort());
  assert.equal(new Set(rows).size, rows.length);
  for (const r of index) assert.ok(r.styles.length > 0 && typeof r.purpose === 'string', r.id);
  // and the committed library/index.json is up to date
  const committed = JSON.parse(readFileSync(join(repoRoot.dir, 'index.json'), 'utf8'));
  assert.deepEqual(committed.map((r) => `${r.kind}/${r.id}`).filter((k) => !k.startsWith('sound/')).sort(), [...folders].sort(), 'run npm run gen:index');
});

test('every repository item validates and applies with its defaults', async () => {
  const entries = allEntries([repoRoot]);
  const ids = new Set(entries.map((e) => e.item.id));
  assert.deepEqual(entries.flatMap((e) => validateItem(e, { ids })), []);
  for (const e of entries) await applyEntry(e, {}, presetContext({ from: 'l01', to: 'l02', dur: 6 }));
});

test('validation names what is wrong', () => {
  const item = { id: 'Bad', kind: 'transition', title: 't', purpose: 'p', avoid: 'a', styles: ['nope'], moods: [], params: { dur: { type: 'number', default: 9, min: 0, max: 2 } }, licence: 'GPL', author: 'x', means: ['scale'], engine: 'ink-bloom' };
  const problems = validateItem({ item, folder: 'bad' }).join('\n');
  for (const re of [/lower-case/, /folder is called 'bad'/, /no style called 'nope'/, /licence must be MIT/, /above its max/]) assert.match(problems, re);
  const wrongMeaning = validateItem({ item: { ...item, id: 'bad', styles: ['ink-wash'], licence: 'MIT', params: {} }, folder: 'bad' }).join('\n');
  assert.match(wrongMeaning, /does not let ink-bloom mean 'scale'/);
});

test('every repository item names the genres it is made for, and a wrong genre is named', () => {
  for (const { item } of allEntries([repoRoot])) assert.ok(Array.isArray(item.genres) && item.genres.length > 0, `${item.id} names its genres`);
  const item = { id: 'x', kind: 'camera', title: 't', purpose: 'p', avoid: 'a', styles: ['ink-wash'], moods: [], params: {}, licence: 'MIT', author: 'x' };
  assert.deepEqual(validateItem({ item, folder: 'x' }), [], 'an item without genres is for any genre');
  assert.match(validateItem({ item: { ...item, genres: ['opera'] }, folder: 'x' }).join('\n'), /no genre called 'opera'/);
  assert.match(validateItem({ item: { ...item, genres: ['any', 'cinema'] }, folder: 'x' }).join('\n'), /'any' stands alone/);
  assert.match(validateItem({ item: { ...item, genres: [] }, folder: 'x' }).join('\n'), /genres must list/);
});

test('search filters by genre, and puts the genre\'s own items first', () => {
  const idx = buildIndex([repoRoot]);
  const ending = search(idx, 'ending', { genre: 'commercial' });
  assert.equal(ending[0].id, 'end-lockup', 'the lockup ends a commercial');
  assert.ok(!ending.some((r) => r.id === 'close-pull-back'), 'a pull back is not how a commercial ends');
  assert.ok(ending.every((r) => r.genres.includes('commercial') || r.genres.includes('any')));
  assert.ok(search(idx, 'interview', { genre: 'documentary' }).some((r) => r.id === 'interview-over-pictures'));
  assert.ok(!search(idx, 'interview', { genre: 'commercial' }).some((r) => r.id === 'interview-over-pictures'));
  const own = search(idx, '', { genre: 'cinema', kind: 'recipe' });
  const firstAny = own.findIndex((r) => r.genres.includes('any'));
  assert.ok(firstAny > 0 && own.slice(firstAny).every((r) => !r.genres.includes('cinema')), 'with no words, the cinema recipes come first');
  // the index names every row's genres
  for (const r of idx) assert.ok(Array.isArray(r.genres) && r.genres.length > 0, r.id);
});

test('search ranks by name and purpose, and filters by kind, style and meaning', () => {
  const idx = buildIndex([repoRoot]);
  assert.equal(search(idx, 'reveal', { style: 'ink-wash' })[0].id, 'reveal');
  assert.ok(search(idx, 'chapter', { kind: 'transition' }).every((r) => r.kind === 'transition'));
  assert.ok(search(idx, '', { means: 'scale' }).every((r) => r.means.includes('scale')));
  assert.deepEqual(search(idx, 'reveal', { style: 'no-such-style', kind: 'recipe' }), []);
  assert.ok(search(idx, 'gallop', { style: 'ink-wash' }).some((r) => r.kind === 'sound'), 'a sound for any style is found under every style');
});

test('a user item shadows a repository item, and the shadowing is reported', () => {
  const h = tmpHome();
  cpSync(join(repoRoot.dir, 'recipe', 'reveal'), join(h.root, 'library', 'recipe', 'reveal'), { recursive: true });
  const found = resolveItem('reveal', libraryRoots());
  assert.equal(found.root, 'user');
  assert.match(found.shadows[0], /repo/);
});

test('presets: defaults, ranges, and anchors offset from where a part starts', () => {
  const item = { id: 'x', params: { a: { type: 'number', default: 1, min: 0, max: 2 }, b: { type: 'enum', default: 'p', options: ['p', 'q'] } } };
  assert.deepEqual(withDefaults(item, { b: 'q' }), { a: 1, b: 'q' });
  assert.throws(() => withDefaults(item, { a: 5 }), /from 0 to 2/);
  assert.throws(() => withDefaults(item, { c: 1 }), /no parameter 'c'/);
  assert.equal(offsetAnchor('l03', 1.5), 'l03+1.5');
  assert.equal(offsetAnchor('l03.end+0.5', 1), 'l03.end+1.5');
  assert.equal(offsetAnchor('l03-0.5', 0.5), 'l03');
  assert.equal(offsetAnchor(2, 1.25), 3.25);
});

test('promote turns shot camera keys into an item that reproduces them', { skip: needs('browser') }, async () => {
  const h = tmpHome();
  const keys = await withFilmPage(fixturePath('presets'), (page) => page.evaluate(() => window.film.keys('cam')));
  const { item } = promotePart({ keys, style: 'ink-wash' }, 'camera', { id: 'little-push', title: 'A little push', purpose: 'p', avoid: 'a' });
  assert.deepEqual(validateItem({ item, folder: 'little-push' }), []);
  const entry = resolveItem('little-push', libraryRoots());
  assert.equal(entry.root, 'user');
  const timeline = { duration: 10, lines: [] };
  const promoted = await applyEntry(entry, {}, presetContext({ from: keys.start, dur: keys.end - keys.start }));
  const strip = (k) => ({ ...k, at: undefined, t: undefined });
  assert.deepEqual(promoted.map((k) => resolveAnchor(k.at, timeline)), keys.camera.map((k) => k.t));
  assert.deepEqual(promoted.map(strip), keys.camera.map(strip));
  assert.ok(existsSync(join(h.root, 'library', 'camera', 'little-push', 'index.js')));
});

test('pack refuses a sound without a known licence, by name; packs and installs, renaming a clash', () => {
  const h = tmpHome();
  mkdirSync(join(h.root, 'library', 'sound', 'mystery-hit'), { recursive: true });
  writeJson(join(h.root, 'library', 'sound', 'mystery-hit', 'item.json'), { id: 'mystery-hit', kind: 'sound', licence: 'unknown', takes: [] });
  const out = join(tmpDir('packs'), 'fixture.scenedesk-pack');
  assert.throws(() => packItems(['mystery-hit'], out), /mystery-hit.*licence/);
  assert.throws(() => promoteSound(join(libRoot(), 'package.json'), { id: 'x', licence: 'all-rights-reserved' }), /own-cc0, cc0, or cc-by/);

  const wav = join(tmpDir('snd'), 'knock.wav');
  writeFileSync(wav, Buffer.from('RIFF0000WAVE'));
  promoteSound(wav, { id: 'door-knock', layer: 'foley', licence: 'own-cc0' });
  const { manifest } = packItems(['ink-drip', 'door-knock'], out);
  assert.deepEqual([manifest.items.map((i) => i.id), manifest.sounds.map((s) => s.id)], [['ink-drip'], ['door-knock']]);
  // the transition item and the sound are installed; installed again, the clash is renamed
  tmpHome();
  assert.deepEqual(installPack(out), ['ink-drip', 'door-knock']);
  assert.deepEqual(installPack(out), ['ink-drip~fixture', 'door-knock~fixture']);
  const renamed = JSON.parse(readFileSync(join(home().root, 'library', 'transition', 'ink-drip~fixture', 'item.json'), 'utf8'));
  assert.equal(renamed.id, 'ink-drip~fixture');
  assert.deepEqual(validateItem({ item: renamed, folder: 'ink-drip~fixture' }), []);
});

test('a promoted sound is found by search and plays as user:<id>; the repository index never lists it', { skip: needs('ffmpeg') }, async () => {
  tmpHome();
  const { writeWav } = await import('../lib/wav.mjs');
  const { resolveSound } = await import('../audio/sounds.mjs');
  const pcm = new Float32Array(9600);
  for (let i = 0; i < 2400; i++) pcm[i + 1200] = 0.5 * Math.sin(i / 3) * (1 - i / 2400);
  const wav = join(tmpDir('snd'), 'bowl.wav');
  writeWav(wav, [pcm]);
  promoteSound(wav, { id: 'bowl-strike', layer: 'accent', licence: 'own-cc0', tags: ['bowl'] });
  const row = search(buildIndex(libraryRoots()), 'bowl', { kind: 'sound' })[0];
  assert.deepEqual([row.id, row.root, row.layer], ['bowl-strike', 'user', 'accent']);
  assert.equal(buildIndex([repoRoot]).some((r) => r.id === 'bowl-strike'), false);
  const sound = await resolveSound('user:bowl-strike');
  assert.deepEqual([sound.takes.length, sound.layer, sound.loop], [1, 'accent', false]);
  await assert.rejects(resolveSound('user:no-such-sound'), /library promote --sound/);
});

test('install verifies every hash', () => {
  tmpHome();
  const out = join(tmpDir('packs'), 'fixture.scenedesk-pack');
  packItems(['paper-fade'], out);
  const entries = readZip(readFileSync(out)).map((e) => (e.name.endsWith('index.js') ? { ...e, data: Buffer.concat([e.data, Buffer.from('// changed\n')]) } : e));
  writeFileSync(out, writeZip(entries));
  assert.throws(() => installPack(out), /does not match its hash/);
});
