import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { run as runGate } from '../cli/commands/gate.mjs';
import { run as runNew } from '../cli/commands/new.mjs';
import { loadFilm, newFilm } from '../lib/film.mjs';
import { libRoot } from '../lib/home.mjs';
import { gate } from '../lib/gates.mjs';
import { loadProfile, PROFILE_KEYS } from '../lib/profile.mjs';
import { DEFAULTS, GENRE_CHECKS, GENRE_GAPS, resolveSettings } from '../lib/settings.mjs';
import { copyDir, read, readJson, setEnv, tmpDir, tmpHome, write, writeJson } from './helpers/index.mjs';

const REPO = fileURLToPath(new URL('..', import.meta.url));
const CLI = join(REPO, 'cli/scenedesk.mjs');
const DEMO = 'examples/profiles/demo-channel';
const isWindows = process.platform === 'win32';

/** Somewhere to write what a command says, so a test prints nothing. */
function sink() {
  let text = '';
  return { write: (chunk) => ((text += chunk), true), get text() { return text; } };
}

/** A user-data folder that holds the demo profile, as if its owner had copied it there. */
function homeWithDemo() {
  const h = tmpHome();
  copyDir(DEMO, join(h.profiles, 'demo-channel'));
  return h;
}

/** A new film made with the demo profile, in a folder called `name`. Returns the folder. */
async function demoFilm(name = 'film') {
  homeWithDemo();
  const dir = tmpDir(name);
  await newFilm(dir, { style: 'ink-wash', profile: 'demo-channel', preset: '16:9', lang: 'en' });
  return dir;
}

/** A new film in a folder of its own, made with `options` (the style is ink-wash). Returns the film, loaded. */
async function filmWith(options, name = 'film') {
  const dir = tmpDir(name);
  await newFilm(dir, { style: 'ink-wash', ...options });
  return loadFilm(dir);
}

/** Install the demo profile as `name`, with some of the top-level keys of its profile.json replaced. */
function profileWith(h, patch, name = 'p') {
  const dir = join(h.profiles, name);
  copyDir(DEMO, dir);
  writeJson(join(dir, 'profile.json'), { ...readJson(REPO, DEMO, 'profile.json'), ...patch });
  return name;
}

// ---------------------------------------------------------------- settings

test('precedence: instruction > film > profile > style > defaults', () => {
  const s = resolveSettings({ defaults: { fps: 24, a: 1 }, style: { a: 2 }, profile: { a: 3 },
                              film: { a: 4 }, instruction: { a: 5 } });
  assert.deepEqual([s.fps, s.a], [24, 5]);
});

test('whichever layers are given, the highest one wins and the others are skipped', () => {
  const names = ['defaults', 'style', 'profile', 'film', 'instruction'];
  for (let mask = 1; mask < 2 ** names.length; mask++) {
    const given = names.map((name, rank) => ({ name, rank })).filter(({ rank }) => mask & (1 << rank));
    const layers = Object.fromEntries(given.map(({ name, rank }) => [name, { a: rank }]));
    assert.equal(resolveSettings(layers).a, given.at(-1).rank, given.map(({ name }) => name).join(' < '));
  }
});

test('layers merge key by key; a list is replaced whole; null and false still win', () => {
  const s = resolveSettings({
    defaults: { gaps: { lead: 0.5, tail: 1 }, tags: ['x', 'y'], on: true, cap: 10 },
    profile: { gaps: { lead: 0.6 }, tags: ['z'] },
    film: { on: false, cap: null },
  });
  assert.deepEqual(s, { gaps: { lead: 0.6, tail: 1 }, tags: ['z'], on: false, cap: null });
});

test('an undefined value or an absent layer says nothing, and DEFAULTS apply when no defaults are given', () => {
  const layers = { defaults: { a: 1, b: 2 }, film: { a: undefined, b: 3 }, profile: null };
  assert.deepEqual(resolveSettings(layers), { a: 1, b: 3 });
  assert.deepEqual(resolveSettings({}), DEFAULTS);
  assert.deepEqual(resolveSettings({ film: { loudness: { truePeak: -2 } } }).loudness, { integrated: -14, truePeak: -2 });
  assert.throws(() => resolveSettings({ film: [1] }), /film layer must be an object/);
});

test('the result shares nothing with its inputs, and DEFAULTS cannot be changed', () => {
  const film = { gaps: { lead: 1 }, tags: ['a'] };
  const s = resolveSettings({ film });
  s.gaps.lead = 99;
  s.gaps.tail = 99;
  s.tags.push('b');
  assert.deepEqual(film, { gaps: { lead: 1 }, tags: ['a'] });
  assert.equal(DEFAULTS.gaps.tail, 1.0);
  assert.throws(() => {
    DEFAULTS.gaps.tail = 2;
  }, TypeError);
});

test('a key called __proto__ in a layer is data, and changes nothing that objects inherit', () => {
  const s = resolveSettings({ film: JSON.parse('{ "__proto__": { "polluted": true }, "a": 1 }') });
  assert.equal({}.polluted, undefined);
  assert.equal(s.polluted, undefined);
  assert.equal(s.a, 1);
});

test('the defaults are the plan\'s', () => {
  assert.deepEqual(DEFAULTS, {
    mode: 'express',
    gaps: { lead: 0.5, line: 0.25, chapter: 0.8, tail: 1.0 },
    loudness: { integrated: -14, truePeak: -1 },
    budget: { images: 10, voice: 3, currency: 'USD' },
    subtitles: { burnIn: false },
  });
});

// ---------------------------------------------------------------- profiles

test('the demo profile loads, has every key a profile can have but the budget, and its card files are there', () => {
  const h = homeWithDemo();
  const profile = loadProfile('demo-channel');
  assert.deepEqual([profile.name, profile.dir], ['demo-channel', join(h.profiles, 'demo-channel')]);
  // the budget is the user's own decision: an example profile never makes it for them
  assert.deepEqual(Object.keys(profile.json).sort(), PROFILE_KEYS.filter((k) => k !== 'budget').sort());
  assert.equal(profile.json.loudness.integrated, -14);
  for (const card of Object.values(profile.json.cards)) assert.ok(statSync(join(profile.dir, card)).isFile(), card);
});

test('a profile with nothing in it is a profile', () => {
  const h = tmpHome();
  writeJson(join(h.profiles, 'bare/profile.json'), {});
  assert.deepEqual(loadProfile('bare').json, {});
});

const BAD_PROFILES = [
  ['an unknown key', { loudnes: { integrated: -14 } }, /unknown key 'loudnes' \(known: language, voice/],
  ['a value of the wrong type', { language: 5 }, /language must be a language code such as en or zh-CN, not a number/],
  ['a nested value of the wrong type', { loudness: { integrated: '-14' } }, /loudness\.integrated must be .*, not a string/],
  ['a nested unknown key', { subtitles: { burnin: true } }, /unknown key 'subtitles\.burnin'/],
  ['a loudness above full scale', { loudness: { integrated: 14 } }, /loudness\.integrated must be a loudness in LUFS/],
  ['a format that does not exist', { presets: ['4:3'] }, /presets\[0\] must be one of 16:9, 9:16, 1:1/],
  ['a format listed twice', { presets: ['16:9', '16:9'] }, /presets lists '16:9' twice/],
  ['a safe area off the frame', { safeAreas: { '9:16': { top: 0.7 } } }, /safeAreas\.9:16\.top must be a number/],
  ['a voice without a provider', { voice: { voice: 'x' } }, /voice\.provider is required/],
  ['a negative gap', { gaps: { lead: -1 } }, /gaps\.lead must be a number of seconds/],
  ['a gate listed twice', { gates: [{ name: 'a' }, { name: 'a' }] }, /gates lists 'a' twice/],
  ['a gate name that is no name', { gates: [{ name: '../a' }] }, /gates\[0\]\.name must be a gate name/],
  ['a card that is not there', { cards: { title: 'cards/missing.js' } }, /cards\.title points to 'cards\/missing\.js'/],
  ['a card outside the profile', { cards: { end: '../elsewhere.js' } }, /cards\.end must be a path inside the profile/],
  ['an absolute card path', { cards: { end: '/etc/hosts' } }, /cards\.end must be a path inside the profile/],
  ['a limit of no characters', { subtitles: { maxChars: 0 } }, /subtitles\.maxChars must be a whole number/],
  ['a limit for no language', { subtitles: { maxChars: { English: 30 } } }, /subtitles\.maxChars\.English/],
  ['a check that is not an object', { checks: { hook: 12 } }, /checks\.hook must be an object, not a number/],
];

test('loadProfile rejects what it cannot use, naming the profile and the key', () => {
  const h = tmpHome();
  for (const [what, patch, message] of BAD_PROFILES) {
    profileWith(h, patch);
    const named = (err) => err.message.startsWith("profile 'p': ") && message.test(err.message);
    assert.throws(() => loadProfile('p'), named, what);
  }
});

test('a profile error names the kind of value, never the value, since a secret may sit in the wrong place', () => {
  const h = tmpHome();
  const wronglyPlaced = [
    { loudness: { integrated: 'sk-live-ABC123' } },
    { voice: { provider: 'openai', settings: 'sk-live-ABC123' } },
  ];
  for (const patch of wronglyPlaced) {
    profileWith(h, patch);
    assert.throws(() => loadProfile('p'), (err) => /must be/.test(err.message) && !err.message.includes('sk-live'));
  }
});

test('loadProfile names the file when profile.json cannot be read', () => {
  const h = tmpHome();
  write(h.profiles, 'p/profile.json', '{ "language": ');
  assert.throws(() => loadProfile('p'), /^Error: profile 'p': .*profile\.json is not valid JSON/);
  write(h.profiles, 'p/profile.json', '[]');
  assert.throws(() => loadProfile('p'), /profile\.json must hold a JSON object/);
  mkdirSync(join(h.profiles, 'q'));
  assert.throws(() => loadProfile('q'), /profile 'q' has no profile\.json/);
});

test('loadProfile says when a profile is not there, and which ones are', () => {
  const h = tmpHome();
  assert.throws(() => loadProfile('demo-channel'), /profile 'demo-channel' not found.*none are installed/s);
  profileWith(h, {}, 'mine');
  assert.throws(() => loadProfile('nope'), /profile 'nope' not found.*available: mine/s);
  for (const name of ['', '.', '..', '../mine', 'a/b', 'a\\b', '.hidden', 7]) {
    assert.throws(() => loadProfile(name), /invalid profile name/, JSON.stringify(name));
  }
});

test('the demo profile\'s cards are shot modules that draw only text, and its lexicon is a list of entries', async () => {
  for (const card of ['title', 'end']) {
    const { draw } = await import(pathToFileURL(join(REPO, DEMO, 'cards', `${card}.js`)).href);
    const drawn = [];
    draw({ size: { w: 1920, h: 1080 }, labels: { aiGenerated: 'Illustrations made with AI' }, kit: { text: (...args) => drawn.push(args) } });
    assert.ok(drawn.length > 0, card);
    for (const [id, text, options] of drawn) {
      assert.ok(typeof id === 'string' && id !== '' && typeof text === 'string' && text !== '', card);
      assert.equal(typeof options, 'object', card);
    }
  }
  const { entries } = readJson(REPO, DEMO, 'lexicon.json');
  assert.ok(entries.length > 0);
  for (const entry of entries) assert.deepEqual(Object.keys(entry).sort(), ['say', 'write']);
});

// an address is name@host.tld; an anchor such as 'l03@said.end' (a word's start or end) is not one
const ADDRESS = /[\w.+-]+@[\w-]+\.(?!(?:start|end)\b)\w/;
const PRIVATE = new RegExp(`https?:\\/\\/|${ADDRESS.source}|\\/Users\\/|\\/home\\/|~\\/`);

test('the example profile, the templates and the style hold no link, address or local path', () => {
  const dirs = ['examples/profiles/demo-channel', 'cli/templates/film', 'styles/ink-wash'];
  // the text files that would be kept: git's own list when there is one (an example film's renders, mixes and
  // caches are ignored), else every file; binary media are not text
  const listed = spawnSync('git', ['ls-files', '-co', '--exclude-standard', '--', ...dirs], { cwd: REPO, encoding: 'utf8' });
  const files = (listed.status === 0
    ? listed.stdout.split('\n').filter(Boolean).map((f) => join(REPO, f))
    : dirs.flatMap((dir) => readdirSync(join(REPO, dir), { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name))))
    .filter((f) => !/\.(wav|flac|mp4|png|jpe?g|webp|ttf|otf|woff2?|opus)$/i.test(f));
  assert.ok(files.length > 0);
  for (const file of files) assert.doesNotMatch(read(file), PRIVATE, file);
});

test('that pattern still catches addresses, local paths and links, and lets word anchors through', () => {
  for (const address of ['someone@example.com', 'a.b+c@mail.example.org', 'x@y.endless.net']) assert.match(address, PRIVATE);
  for (const path of ['/Users/someone/film', '/home/someone/film', '~/films', 'https://example.com']) assert.match(path, PRIVATE);
  for (const anchor of ["f.between('l03@said.end', 'l03.end')", "'l06@died.end+0.4'", "'l02@horse.start'"]) assert.doesNotMatch(anchor, PRIVATE);
});

// ---------------------------------------------------------------- new film

test('new creates a loadable film in a CJK path with the demo profile', async () => {
  homeWithDemo();
  const d = tmpDir('影片 一');
  const made = await newFilm(d, { style: 'ink-wash', profile: 'demo-channel', preset: '16:9', lang: 'en' });
  const f = loadFilm(d);
  assert.equal(f.json.fps, 24);
  assert.equal(f.settings.loudness.integrated, -14);
  assert.equal(f.dir, d);
  assert.equal(f.style.slug, 'ink-wash');
  assert.equal(f.profile.name, 'demo-channel');
  assert.deepEqual(made.json, f.json);
});

test('film.json holds the plan\'s keys, with the profile\'s voice and the default budget', async () => {
  homeWithDemo();
  const d = tmpDir('影片 一');
  await newFilm(d, { style: 'ink-wash', profile: 'demo-channel', preset: '9:16', lang: 'en' });
  const json = readJson(d, 'film.json');
  const { seed, ...rest } = json;
  assert.deepEqual(rest, {
    name: 'film',
    title: '影片 一',
    language: 'en',
    style: 'ink-wash',
    profile: 'demo-channel',
    preset: '9:16',
    fps: 24,
    raster: null,
    voice: readJson(REPO, DEMO, 'profile.json').voice,
    images: { provider: null, model: null },
    budget: { images: 10, voice: 3, currency: 'USD' },
    checks: {},
  });
  assert.deepEqual(Object.keys(json), ['name', 'title', 'language', 'style', 'profile', 'preset', 'fps', 'seed',
    'raster', 'voice', 'images', 'budget', 'checks']);
  assert.ok(Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32);
});

test('profile content is never copied into the film folder', async () => {
  const d = await demoFilm();
  assert.equal(existsSync(join(d, 'cards')), false);
  const files = readdirSync(d).sort();
  assert.deepEqual(files, ['.gitignore', 'TREATMENT.md', 'build.sh', 'cover.html', 'cover.js', 'film.js', 'film.json', 'index.html',
    'script.json', 'shots']);
  for (const file of [...files.filter((f) => f !== 'shots'), 'shots/s01.js']) assert.doesNotMatch(read(d, file), /Lantern Hour/, file);
});

test('the name is the folder name as a slug, and the title is the folder name itself', async () => {
  const cases = [
    ['My Film 2', 'my-film-2'],
    ['影片 一', 'film'],
    ['Lantern  Hour!!', 'lantern-hour'],
    ['Café Noir', 'caf-noir'],
    ['2024', '2024'],
  ];
  for (const [folder, name] of cases) {
    const d = tmpDir(folder);
    await newFilm(d, { style: 'ink-wash' });
    const { json } = loadFilm(d);
    assert.deepEqual([json.name, json.title], [name, folder]);
  }
});

test('the seed is random, stored once, and loading does not change it', async () => {
  const seeds = [];
  for (let i = 0; i < 4; i++) {
    const d = tmpDir(`s${i}`);
    await newFilm(d, { style: 'ink-wash' });
    seeds.push(loadFilm(d).json.seed);
    assert.equal(loadFilm(d).json.seed, seeds[i]);
  }
  assert.ok(new Set(seeds).size > 1, 'four films did not all get one seed');
});

test('the language is the argument, else the profile\'s, else en', async () => {
  const h = tmpHome();
  profileWith(h, { language: 'zh' }, 'zh-channel');
  assert.equal((await filmWith({})).json.language, 'en');
  assert.equal((await filmWith({ lang: 'ja' })).json.language, 'ja');
  assert.equal((await filmWith({ profile: 'zh-channel' })).json.language, 'zh');
  assert.equal((await filmWith({ profile: 'zh-channel', lang: 'en' })).json.language, 'en');
});

// A profile's voice speaks the profile's language. A film in another language must not inherit it, and `null`
// in film.json wins over the profile in the settings, so the voice step has to ask for a voice.

test('a film in its profile\'s own language takes the profile\'s voice, in film.json and in its settings', async () => {
  homeWithDemo();
  const { voice, language } = readJson(REPO, DEMO, 'profile.json');
  assert.equal(language, 'en');
  for (const options of [{ lang: 'en' }, {}]) {
    const f = await filmWith({ profile: 'demo-channel', ...options });
    assert.deepEqual(f.json.voice, voice);
    assert.deepEqual(f.settings.voice, voice);
  }
});

test('a film in another language than its profile does not inherit the profile\'s voice', async () => {
  homeWithDemo();
  const f = await filmWith({ profile: 'demo-channel', lang: 'zh' });
  assert.equal(f.json.language, 'zh');
  assert.equal(f.json.voice, null);
  assert.equal(f.settings.voice, null);
});

test('a film with no profile has no voice', async () => {
  tmpHome();
  const f = await filmWith({});
  assert.equal(f.json.voice, null);
  assert.equal(f.settings.voice, null);
});

test('a profile that names no language fits every language, and a profile with no voice gives none', async () => {
  const h = tmpHome();
  const { voice } = readJson(REPO, DEMO, 'profile.json');
  profileWith(h, { language: undefined }, 'any-language');
  profileWith(h, { voice: undefined }, 'silent');
  for (const lang of ['en', 'zh']) {
    assert.deepEqual((await filmWith({ profile: 'any-language', lang })).json.voice, voice, lang);
  }
  assert.equal((await filmWith({ profile: 'silent' })).json.voice, null);
});

test('a profile may be named in any language', async () => {
  const h = tmpHome();
  profileWith(h, {}, '灯火时刻');
  const d = tmpDir('影片');
  await newFilm(d, { style: 'ink-wash', profile: '灯火时刻' });
  assert.equal(readJson(d, 'film.json').profile, '灯火时刻');
  assert.equal(loadFilm(d).profile.dir, join(h.profiles, '灯火时刻'));
});

test('a film with no profile has none, loads with the defaults and the explainer genre, and gets 16:9 unless told otherwise', async () => {
  tmpHome();
  const d = tmpDir('plain');
  await newFilm(d, { style: 'ink-wash' });
  const f = loadFilm(d);
  assert.deepEqual([f.json.profile, f.profile, f.json.preset], [null, null, '16:9']);
  assert.equal(f.settings.genre, 'explainer');
  assert.deepEqual(f.settings.gaps, GENRE_GAPS.explainer); // the defaults' pauses, held 2 s at the end
  assert.deepEqual(f.settings.budget, DEFAULTS.budget);
});

test('new refuses what it cannot make well, and makes nothing', async () => {
  homeWithDemo();
  const base = { style: 'ink-wash', profile: 'demo-channel' };
  const cases = [
    ['no style', { ...base, style: undefined }, /a style is required; available styles:.*\bink-wash\b/],
    ['an unknown style', { ...base, style: 'neon' }, /unknown style 'neon'; available styles:.*\bink-wash\b/],
    ['a style name that climbs out of the styles', { ...base, style: '../cli' }, /unknown style/],
    ['an unknown preset', { ...base, preset: '4:3' }, /unknown preset '4:3'; use one of 16:9, 9:16, 1:1/],
    ['a language that is no code', { ...base, lang: 'English!' }, /'English!' is not a language code/],
    ['a profile that is not installed', { ...base, profile: 'ghost' }, /profile 'ghost' not found/],
  ];
  for (const [what, options, message] of cases) {
    const d = join(tmpDir('parent'), 'new film');
    await assert.rejects(newFilm(d, options), message, what);
    assert.equal(existsSync(d), false, `${what}: nothing was made`);
  }
});

test('new refuses a folder that has something in it, and a path that is a file; an empty folder is fine', async () => {
  const busy = tmpDir('busy');
  write(busy, 'notes.txt', 'mine');
  await assert.rejects(newFilm(busy, { style: 'ink-wash' }), /is not empty/);
  assert.deepEqual(readdirSync(busy), ['notes.txt']);

  const file = write(tmpDir('p'), 'a-file', 'x');
  await assert.rejects(newFilm(file, { style: 'ink-wash' }), /is not a folder/);
  assert.equal(read(file), 'x');

  const d = tmpDir('empty');
  await newFilm(d, { style: 'ink-wash' });
  const before = read(d, 'film.json');
  await assert.rejects(newFilm(d, { style: 'ink-wash' }), /is not empty/);
  assert.equal(read(d, 'film.json'), before, 'a film is not made again over itself');
});

test('a film that cannot be read back is not left behind', async () => {
  const lib = tmpDir('lib');
  copyDir('cli/templates/film', join(lib, 'cli/templates/film'));
  copyDir('styles', join(lib, 'styles'));
  writeJson(join(lib, 'cli/templates/film/film.json'), { ...readJson(REPO, 'cli/templates/film/film.json'), fps: 0 });
  const fresh = join(tmpDir('parent'), 'new film');
  await assert.rejects(newFilm(fresh, { style: 'ink-wash', libDir: lib }), /fps must be a number above 0/);
  assert.equal(existsSync(fresh), false);
});

test('a copy that fails leaves nothing behind', { skip: isWindows && 'needs mkfifo' }, async () => {
  const lib = tmpDir('lib');
  copyDir('cli/templates/film', join(lib, 'cli/templates/film'));
  copyDir('styles', join(lib, 'styles'));
  assert.equal(spawnSync('mkfifo', [join(lib, 'cli/templates/film/pipe')]).status, 0); // a file that cannot be copied
  const fresh = join(tmpDir('parent'), 'new film');
  await assert.rejects(newFilm(fresh, { style: 'ink-wash', libDir: lib }), /FIFO/);
  assert.equal(existsSync(fresh), false);
  const empty = tmpDir('empty');
  await assert.rejects(newFilm(empty, { style: 'ink-wash', libDir: lib }), /FIFO/);
  assert.deepEqual(readdirSync(empty), [], 'a folder that was empty is empty again');
});

test('a new film starts from the templates: the treatment headings, an empty script, and the style\'s starter', async () => {
  const d = tmpDir('templates');
  await newFilm(d, { style: 'ink-wash', lang: 'zh' });
  assert.deepEqual(read(d, 'TREATMENT.md').match(/^## .*$/gm), [
    '## Topic cards or brief',
    '## Logline',
    '## Audience: understand / feel',
    '## Candidate structures (three)',
    '## Chosen structure and why',
    '## Beat sheet and time budget',
    '## First image, last image',
    '## Voice',
    '## References: learn / do not take',
    '## Style and techniques',
    '## Film language',
    '## Music plan',
    '## Facts and sources',
    '## Risks',
    "## How this film differs from the style's example",
  ]);
  assert.deepEqual(readJson(d, 'script.json'), { title: '', language: 'zh', chapters: [], lines: [] });
  assert.match(read(d, 'index.html'), /^<!doctype html>[\s\S]*<meta charset="utf-8">[\s\S]*<title>[^<]+<\/title>/i);
  // the style's starter: a film with an establishing shot, and a cover in every format
  assert.match(read(d, 'film.js'), /defineFilm\(/);
  assert.match(read(d, 'cover.js'), /defineCover\(/);
  assert.match(read(d, 'shots', 's01.js'), /export function draw/);
  assert.match(read(d, '.gitignore'), /^\/out\/$/m);
});

test('build.sh is executable and runs `scenedesk build` on its own folder', { skip: isWindows }, async () => {
  const d = tmpDir('build');
  await newFilm(d, { style: 'ink-wash' });
  assert.ok(statSync(join(d, 'build.sh')).mode & 0o100, 'the owner may run it');
  const r = spawnSync('/bin/sh', [join(d, 'build.sh')], { encoding: 'utf8', env: { ...process.env, SCENEDESK: libRoot() } });
  // an empty film has nothing to build yet, and the build says so
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^scenedesk build: /m);
});

// ---------------------------------------------------------------- loading a film

test('loadFilm names what is wrong with a folder', () => {
  const plain = tmpDir('plain');
  assert.throws(() => loadFilm(plain), /is not a film folder: it has no film\.json/);
  write(plain, 'film.json', '{ nope');
  assert.throws(() => loadFilm(plain), /film\.json is not valid JSON/);
  write(plain, 'film.json', '[]');
  assert.throws(() => loadFilm(plain), /film\.json must hold a JSON object/);
});

const BAD_FILMS = [
  ['a name that is no slug', { name: 'My Film' }, /name must be a lower-case name/],
  ['a title that is no string', { title: 4 }, /title must be a string/],
  ['a language that is no code', { language: 'English' }, /language must be a language code/],
  ['a format that does not exist', { preset: '4:3' }, /preset must be one of 16:9, 9:16, 1:1/],
  ['a frame rate of zero', { fps: 0 }, /fps must be a number above 0/],
  ['a seed that does not fit in 32 bits', { seed: 2 ** 32 }, /seed must be a whole number from 0 to 4294967295/],
  ['a raster that is neither gpu nor software', { raster: 'cpu' }, /raster must be null, 'gpu' or 'software'/],
  ['a voice that is no object', { voice: 5 }, /voice must be an object, or null/],
  ['a budget that is no number', { budget: { images: '10' } }, /budget\.images must be a number, 0 or more/],
  ['a budget that is negative', { budget: { voice: -1 } }, /budget\.voice must be a number, 0 or more/],
  ['a style that does not exist', { style: 'neon' }, /unknown style 'neon'; available styles:.*\bink-wash\b/],
  ['a profile that is not installed', { profile: 'ghost' }, /profile 'ghost' not found/],
];

test('loadFilm rejects a film.json it cannot use, naming the key', async () => {
  tmpHome();
  const d = tmpDir('bad');
  await newFilm(d, { style: 'ink-wash' });
  const json = readJson(d, 'film.json');
  for (const [what, patch, message] of BAD_FILMS) {
    writeJson(join(d, 'film.json'), { ...json, ...patch });
    assert.throws(() => loadFilm(d), message, what);
  }
  writeJson(join(d, 'film.json'), { ...json, fps: undefined });
  assert.throws(() => loadFilm(d), /fps must be a number above 0/, 'a key the plan lists is not optional');
});

test('loadFilm returns script.json and timeline.json as written, when they are there', async () => {
  const d = tmpDir('parts');
  await newFilm(d, { style: 'ink-wash' });
  assert.deepEqual(loadFilm(d).script, { title: '', language: 'en', chapters: [], lines: [] });
  assert.equal('timeline' in loadFilm(d), false);
  writeJson(join(d, 'timeline.json'), { duration: 3, anything: ['goes'] });
  assert.deepEqual(loadFilm(d).timeline, { duration: 3, anything: ['goes'] });
  write(d, 'script.json', '{ broken');
  assert.throws(() => loadFilm(d), /script\.json is not valid JSON/);
});

test('in a loaded film the layers stack as the plan says: defaults < style < profile < film', async () => {
  const lib = tmpDir('lib');
  copyDir('cli/templates/film', join(lib, 'cli/templates/film'));
  writeJson(join(lib, 'styles/quiet/style.json'), {
    slug: 'quiet',
    name: 'Quiet',
    topics: ['x'],
    gaps: { lead: 1, line: 0.5 },
    loudness: { integrated: -16, truePeak: -2 },
    music: { policy: 'the style' },
    checks: { image: { paletteP90: 18 } },
  });
  const h = tmpHome();
  writeJson(join(h.profiles, 'mine/profile.json'), {
    gaps: { lead: 0.6, tail: 1.2 },
    loudness: { integrated: -14, truePeak: -1 },
    music: { policy: 'the profile' },
    checks: { hook: { maxSeconds: 9 } },
  });
  const d = tmpDir('layers');
  await newFilm(d, { style: 'quiet', profile: 'mine', libDir: lib });
  writeJson(join(d, 'film.json'), { ...readJson(d, 'film.json'), gaps: { lead: 0.9 }, loudness: { truePeak: -3 } });
  const { settings } = loadFilm(d, { libDir: lib });
  assert.deepEqual(settings.gaps, { lead: 0.9, line: 0.5, chapter: 0.8, tail: 1.2 });
  assert.deepEqual(settings.loudness, { integrated: -14, truePeak: -3 });
  assert.equal(settings.music.policy, 'the profile');
  // the genre (an explainer: no layer names one) sits under the style
  assert.deepEqual(settings.checks, { ...GENRE_CHECKS.explainer, image: { paletteP90: 18 }, hook: { maxSeconds: 9, warn: true } });
  assert.deepEqual(settings.topics, ['x']);
  assert.deepEqual(settings.subtitles, { burnIn: false });
});

// ---------------------------------------------------------------- gates

test('gates are appended, never rewritten', async () => {
  const d = await demoFilm();
  await gate(d, 'script', 'changes', 'tighten l03');
  const first = readJson(d, 'review/gates.json');
  await gate(d, 'script', 'approved', '');
  const list = readJson(d, 'review/gates.json');
  assert.equal(list.length, 2);
  assert.deepEqual(list[0], first[0]);
  assert.deepEqual(list.map((g) => [g.gate, g.status, g.note]), [
    ['script', 'changes', 'tighten l03'],
    ['script', 'approved', ''],
  ]);
});

test('a gate record is { gate, status, at, note }, and a profile may name gates of its own', async () => {
  const d = await demoFilm();
  const before = Date.now();
  const record = await gate(d, 'outline', 'approved', 'title and cover are fine');
  const [entry] = readJson(d, 'review/gates.json');
  assert.deepEqual(entry, record);
  assert.deepEqual(Object.keys(entry), ['gate', 'status', 'at', 'note']);
  assert.match(entry.at, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
  assert.ok(Date.parse(entry.at) >= before && Date.parse(entry.at) <= Date.now());
});

test('gates recorded at the same moment are all kept, in the order they were asked for', async () => {
  const d = await demoFilm();
  await Promise.all(Array.from({ length: 12 }, (_, i) => gate(d, 'art', 'changes', `round ${i}`)));
  assert.deepEqual(readJson(d, 'review/gates.json').map((g) => g.note), Array.from({ length: 12 }, (_, i) => `round ${i}`));
});

test('a note never holds a secret', async (t) => {
  setEnv(t, { OPENAI_API_KEY: 'sk-test-GATE-SECRET' });
  const d = await demoFilm();
  await gate(d, 'final', 'changes', 'the key sk-test-GATE-SECRET was spoken in the voice-over');
  assert.equal(readJson(d, 'review/gates.json')[0].note, 'the key [redacted] was spoken in the voice-over');
});

test('a gate that cannot be recorded is refused, and nothing is written', async () => {
  const d = await demoFilm();
  await assert.rejects(gate(d, 'script', 'maybe', ''), /invalid gate status 'maybe'; use approved or changes/);
  await assert.rejects(gate(d, '../x', 'approved', ''), /invalid gate name/);
  await assert.rejects(gate(d, 'script', 'approved', 7), /the note must be a string/);
  assert.equal(existsSync(join(d, 'review')), false);

  const plain = tmpDir('plain');
  await assert.rejects(gate(plain, 'script', 'approved', ''), /is not a film folder/);
  assert.deepEqual(readdirSync(plain), []);

  write(d, 'review/gates.json', '{"not":"a list"}');
  await assert.rejects(gate(d, 'script', 'approved', ''), /gates\.json must hold a list/);
  assert.equal(read(d, 'review/gates.json'), '{"not":"a list"}', 'a damaged record is left as it is');
});

// ---------------------------------------------------------------- commands

test('scenedesk new makes the film and says where; a refusal is one line, not a stack trace', async () => {
  const h = homeWithDemo();
  const d = join(tmpDir('cli'), 'Lantern Demo');
  const out = sink();
  const err = sink();
  const args = [d, '--style', 'ink-wash', '--profile=demo-channel', '--preset', '9:16'];
  assert.equal(await runNew(args, { stdout: out, stderr: err }), 0);
  assert.equal(err.text, '');
  assert.match(out.text, /^Created the film 'lantern-demo' in .*Lantern Demo\n/);
  assert.deepEqual(readJson(d, 'film.json').preset, '9:16');
  assert.equal(loadFilm(d).profile.dir, join(h.profiles, 'demo-channel'));

  const again = sink();
  assert.equal(await runNew([d, '--style', 'ink-wash'], { stdout: sink(), stderr: again }), 1);
  assert.match(again.text, /^scenedesk new: .* is not empty/);
  assert.doesNotMatch(again.text, /\n\s+at /);
});

test('scenedesk new needs a folder and a style, and says how to ask', async () => {
  const usage = 'usage: scenedesk new <dir> --style <slug> [--profile <name>] [--preset 16:9|9:16|1:1] [--lang <code>] [--genre explainer|commercial|cinema|documentary]';
  const wrong = [
    [],
    ['d'],
    ['--style', 'ink-wash'],
    ['a', 'b', '--style', 'ink-wash'],
    ['d', '--style', 'ink-wash', '--colour', 'x'],
    ['d', '--style'],
  ];
  for (const args of wrong) {
    const err = sink();
    assert.equal(await runNew(args, { stdout: sink(), stderr: err }), 2, JSON.stringify(args));
    assert.match(err.text, /^scenedesk new: [^\n]+\n/);
    assert.ok(err.text.endsWith(`\n${usage}\n`), err.text);
  }
});

test('scenedesk gate records a decision, and exits 2 when asked wrongly and 1 when it cannot', async () => {
  const d = await demoFilm();
  const out = sink();
  assert.equal(await runGate([d, 'script', 'changes', 'tighten l03'], { stdout: out, stderr: sink() }), 0);
  assert.equal(out.text, "Recorded gate 'script' as changes.\n");
  assert.equal(readJson(d, 'review/gates.json')[0].note, 'tighten l03');
  assert.equal(await runGate([d, 'script', 'approved'], { stdout: sink(), stderr: sink() }), 0);
  assert.equal(readJson(d, 'review/gates.json')[1].note, '');

  for (const args of [[], [d, 'script'], [d, 'script', 'maybe'], [d, 'script', 'approved', 'a', 'b']]) {
    const err = sink();
    assert.equal(await runGate(args, { stdout: sink(), stderr: err }), 2, JSON.stringify(args));
    assert.match(err.text, /^scenedesk gate: .*\nusage: scenedesk gate <dir> <name> <approved\|changes> \["<note>"\]\n$/s);
  }
  const err = sink();
  assert.equal(await runGate([tmpDir('plain'), 'script', 'approved'], { stdout: sink(), stderr: err }), 1);
  assert.match(err.text, /^scenedesk gate: .* is not a film folder/);
});

test('the real CLI: new, then gate, in a path with CJK characters and spaces', () => {
  const h = homeWithDemo();
  const d = join(tmpDir('cli'), '影片 二');
  const env = { ...process.env, SCENEDESK_HOME: h.root };
  const cli = (...args) => spawnSync(process.execPath, [CLI, ...args], { env, encoding: 'utf8' });

  const made = cli('new', d, '--style', 'ink-wash', '--profile', 'demo-channel', '--lang', 'en');
  assert.equal(made.status, 0, made.stderr);
  assert.equal(loadFilm(d).json.title, '影片 二');
  const gated = cli('gate', d, 'art', 'approved', 'the bible is right');
  assert.equal(gated.status, 0, gated.stderr);
  assert.equal(readJson(d, 'review/gates.json')[0].gate, 'art');
  assert.equal(cli('new', d).status, 2);
});
