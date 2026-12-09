// Phase 3A: Windows native compatibility helpers, Node bootstrap, genre contracts, genre-aware checks,
// and the `scenedesk profile` CLI (init, list, show).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { cameraCheck } from '../checks/camera.mjs';
import { framingCheck } from '../checks/framing.mjs';
import { hookCheck } from '../checks/hook.mjs';
import { transitionsCheck } from '../checks/transitions.mjs';
import { findExecutable } from '../cli/commands/doctor.mjs';
import { run as runProfile } from '../cli/commands/profile.mjs';
import { newFilm } from '../lib/film.mjs';
import { libRoot } from '../lib/home.mjs';
import { initProfile, listProfiles, loadProfile } from '../lib/profile.mjs';
import { venvPythonPath } from '../lib/py.mjs';
import { npmShimEntry, spawnable } from '../lib/which.mjs';
import { GENRES, GENRE_CHECKS, genreLayer } from '../lib/settings.mjs';
import { tmpDir } from './helpers/index.mjs';

const ROOT = libRoot();

test('venvPythonPath and findExecutable handle Windows paths and PATHEXT extensions', () => {
  assert.match(venvPythonPath('/repo', 'darwin'), /\.venv[\\/]bin[\\/]python$/);
  assert.match(venvPythonPath('/repo', 'linux'), /\.venv[\\/]bin[\\/]python$/);
  assert.match(venvPythonPath('C:\\repo', 'win32'), /\.venv[\\/]Scripts[\\/]python\.exe$/);

  const bin = tmpDir('win-bin');
  writeFileSync(join(bin, 'ffmpeg.exe'), 'stub');
  writeFileSync(join(bin, 'npm.CMD'), 'stub');
  const env = { Path: bin, PATHEXT: '.EXE;.CMD;.BAT' };
  assert.equal(findExecutable('ffmpeg', env, 'win32').toLowerCase(), join(bin, 'ffmpeg.exe').toLowerCase());
  assert.equal(findExecutable('npm', env, 'win32').toLowerCase(), join(bin, 'npm.cmd').toLowerCase());
  assert.equal(findExecutable('missing-tool', env, 'win32'), undefined);
});

test('on Windows the extensionless script npm puts beside a .cmd shim is never taken for the program', () => {
  const bin = tmpDir('npm-global');
  writeFileSync(join(bin, 'codex'), '#!/bin/sh\nexec node "$basedir/node_modules/@openai/codex/bin/codex.js" "$@"\n');
  writeFileSync(join(bin, 'codex.cmd'), 'stub');
  const env = { Path: `C:\\nowhere;${bin}`, PATHEXT: '.COM;.EXE;.BAT;.CMD' };
  assert.equal(findExecutable('codex', env, 'win32').toLowerCase(), join(bin, 'codex.cmd').toLowerCase());
  assert.equal(findExecutable('codex.cmd', env, 'win32').toLowerCase(), join(bin, 'codex.cmd').toLowerCase());
  assert.equal(findExecutable(join(bin, 'codex'), env, 'win32').toLowerCase(), join(bin, 'codex.cmd').toLowerCase(), 'a path is completed the same way');
});

test('an npm .cmd shim on Windows runs through the JavaScript file it names, so no argument passes through cmd.exe', () => {
  const bin = tmpDir('npm shims');
  const today = '@ECHO off\r\nGOTO start\r\n:find_dp0\r\nSET dp0=%~dp0\r\nEXIT /b\r\n:start\r\nSETLOCAL\r\nCALL :find_dp0\r\n' +
    'endLocal & goto #_undefined_# 2>NUL || title %COMSPEC% & "%_prog%"  "%dp0%\\node_modules\\@openai\\codex\\bin\\codex.js" %*\r\n';
  const older = '@IF EXIST "%~dp0\\node.exe" (\r\n  "%~dp0\\node.exe"  "%~dp0\\node_modules\\agy\\cli.mjs" %*\r\n) ELSE (\r\n  node  "%~dp0\\node_modules\\agy\\cli.mjs" %*\r\n)\r\n';
  writeFileSync(join(bin, 'codex.cmd'), today);
  writeFileSync(join(bin, 'agy.cmd'), older);
  writeFileSync(join(bin, 'tool.bat'), '@echo off\r\nsomething.exe %*\r\n');
  const codexJs = join(bin, 'node_modules', '@openai', 'codex', 'bin', 'codex.js');
  assert.equal(npmShimEntry(join(bin, 'codex.cmd')), codexJs);
  assert.equal(npmShimEntry(join(bin, 'agy.cmd')), join(bin, 'node_modules', 'agy', 'cli.mjs'));
  assert.equal(npmShimEntry(join(bin, 'tool.bat')), undefined);

  const prompt = 'a horse & a fence | "quoted" %PATH% ^caret';
  assert.deepEqual(spawnable(join(bin, 'codex.cmd'), ['exec', prompt], 'win32'), { command: process.execPath, args: [codexJs, 'exec', prompt] });
  assert.throws(() => spawnable(join(bin, 'tool.bat'), ['x'], 'win32'), /batch file/);
  assert.deepEqual(spawnable('/usr/local/bin/codex', ['--version'], 'darwin'), { command: '/usr/local/bin/codex', args: ['--version'] });
  assert.deepEqual(spawnable('C:\\tools\\ffmpeg.exe', ['-version'], 'win32'), { command: 'C:\\tools\\ffmpeg.exe', args: ['-version'] });
});

test('skill/bootstrap.mjs resolves a linked library and prints SCENEDESK=<path>', () => {
  const homeDir = tmpDir('boot-mjs-home');
  symlinkSync(ROOT, join(homeDir, 'lib'), 'dir');
  const r = spawnSync(process.execPath, [join(ROOT, 'skill', 'bootstrap.mjs')], {
    encoding: 'utf8',
    env: { ...process.env, SCENEDESK_HOME: homeDir, SCENEDESK_REPO: '' },
  });
  assert.equal(r.status, 0, r.stderr);
  const last = r.stdout.trim().split(/\r?\n/).at(-1);
  assert.equal(last, `SCENEDESK=${ROOT}`);
});

test('genre contracts provide per-genre defaults and allow profile/film overrides', async () => {
  assert.deepEqual([...GENRES], ['explainer', 'commercial', 'cinema', 'documentary']);
  assert.equal(genreLayer('commercial').checks.hook.maxSeconds, 3.5);
  assert.equal(genreLayer('explainer').checks.transitions.perMinute, 2);

  const dir = join(tmpDir('genre-film'), 'spot');
  const film = await newFilm(dir, { style: 'stick-figure', genre: 'commercial', lang: 'en' });
  assert.equal(film.json.genre, 'commercial');
  assert.equal(film.settings.genre, 'commercial');
  assert.equal(film.settings.checks.hook.maxSeconds, GENRE_CHECKS.commercial.hook.maxSeconds);
  assert.equal(film.settings.checks.transitions.perMinute, GENRE_CHECKS.commercial.transitions.perMinute);
  assert.equal(film.settings.checks.camera.maxPanShare, GENRE_CHECKS.commercial.camera.maxPanShare);
  assert.equal(film.settings.checks.framing.minRatio, GENRE_CHECKS.commercial.framing.minRatio);
});

test('camera, framing, transitions and hook checks honour genre thresholds', () => {
  // Pan of 400 px/s at 1920x1080@24fps: > 1920/7 (~274 px/s) fails explainer, passes commercial (0.35 * 1920 = 672)
  const frames = [];
  for (let k = 0; k <= 24; k++) {
    frames.push({ t: k / 24, shot: 's1', camera: { x: (k / 24) * 400, y: 0, push: 0, moving: true, why: 'fast ad pan', follow: false } });
  }
  const facts = { fps: 24, size: { w: 1920, h: 1080 }, frames };
  assert.equal(cameraCheck({ settings: genreLayer('explainer') }, facts).status, 'fail');
  assert.equal(cameraCheck({ settings: genreLayer('commercial') }, facts).status, 'pass');

  // Framing ratio 1.3x: fails explainer (1.4x), passes commercial (1.25x) and cinema (1.3x)
  const frameFacts = {
    shots: [
      { id: 's1', scene: 'a', size: 'wide', angle: 'eye' },
      { id: 's2', scene: 'a', size: 'medium', angle: 'eye' },
    ],
    frames: [
      { shot: 's1', assets: [{ h: 100 }] },
      { shot: 's2', assets: [{ h: 130 }] },
    ],
  };
  assert.equal(framingCheck({ settings: genreLayer('explainer') }, frameFacts).status, 'fail');
  assert.equal(framingCheck({ settings: genreLayer('commercial') }, frameFacts).status, 'pass');
  assert.equal(framingCheck({ settings: genreLayer('cinema') }, frameFacts).status, 'pass');

  // 4 transitions in 60s: fails explainer (max 2), passes commercial (max 6)
  const trFacts = {
    duration: 60,
    shots: [10, 20, 30, 40].map((start, i) => ({
      id: `s${i + 1}`,
      start,
      transition: { kind: 'wipe', dur: 0.4, means: 'chapter', why: 'beat' },
    })),
  };
  assert.equal(transitionsCheck({ settings: genreLayer('explainer'), timeline: { marks: [] } }, trFacts).status, 'fail');
  assert.equal(transitionsCheck({ settings: genreLayer('commercial'), timeline: { marks: [] } }, trFacts).status, 'pass');

  // Hook at 4.2s: commercial fails (> 3.5s), documentary passes (<= 6s), explainer passes (<= 8s) and warns over 8s
  const timeline = { marks: [{ kind: 'hook', line: 'l01', phrase: 'hook', start: 0.5, end: 4.2 }] };
  assert.equal(hookCheck({ settings: genreLayer('commercial'), timeline }).status, 'fail');
  assert.equal(hookCheck({ settings: genreLayer('documentary'), timeline }).status, 'pass');
  assert.equal(hookCheck({ settings: genreLayer('explainer'), timeline }).status, 'pass');
  const lateTimeline = { marks: [{ kind: 'hook', line: 'l01', phrase: 'hook', start: 0.5, end: 9.2 }] };
  assert.equal(hookCheck({ settings: genreLayer('explainer'), timeline: lateTimeline }).status, 'warn');
});

test('scenedesk profile init, list, show create and inspect private profiles cleanly', async () => {
  const prevHome = process.env.SCENEDESK_HOME;
  const userHome = tmpDir('sd-home');
  process.env.SCENEDESK_HOME = userHome;
  try {
    assert.deepEqual(listProfiles(), []);
    let out = '';
    let err = '';
    const io = {
      stdout: { write: (s) => (out += s) },
      stderr: { write: (s) => (err += s) },
    };
    const code1 = await runProfile(
      ['init', 'my-brand', '--lang', 'zh-CN', '--genre', 'commercial', '--presets', '9:16,16:9', '--mode', 'gated', '--hook', '3', '--burn-in', '--cards'],
      io,
    );
    assert.equal(code1, 0, err);
    assert.match(out, /Created profile 'my-brand'/);
    assert.deepEqual(listProfiles(), ['my-brand']);

    const p = loadProfile('my-brand');
    assert.equal(p.json.language, 'zh-CN');
    assert.equal(p.json.genre, 'commercial');
    assert.equal(p.json.mode, 'gated');
    assert.deepEqual(p.json.presets, ['9:16', '16:9']);
    assert.equal(p.json.checks.hook.maxSeconds, 3);
    assert.equal(p.json.subtitles.burnIn, true);
    assert.ok(existsSync(join(p.dir, 'cards', 'title.js')));
    assert.ok(existsSync(join(p.dir, 'cards', 'end.js')));
    assert.ok(existsSync(join(p.dir, 'lexicon.json')));

    // Refuses overwrite without --force
    assert.throws(() => initProfile('my-brand'), /already exists/);

    out = '';
    assert.equal(await runProfile(['list'], io), 0);
    assert.equal(out.trim(), 'my-brand');

    out = '';
    assert.equal(await runProfile(['show', 'my-brand'], io), 0);
    assert.match(out, /"genre": "commercial"/);

    // New film inherits profile's genre, language, mode and hook threshold
    const filmDir = join(tmpDir('brand-film'), 'launch');
    const film = await newFilm(filmDir, { style: 'stick-figure', profile: 'my-brand' });
    assert.equal(film.settings.genre, 'commercial');
    assert.equal(film.settings.mode, 'gated');
    assert.equal(film.settings.checks.hook.maxSeconds, 3);
    assert.equal(film.json.language, 'zh-CN');
  } finally {
    if (prevHome === undefined) delete process.env.SCENEDESK_HOME;
    else process.env.SCENEDESK_HOME = prevHome;
  }
});
