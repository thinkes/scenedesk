// External local audio folder (`scenedesk library audio-dir <folder>` / SCENEDESK_AUDIO_DIR): kept outside both
// the repository and <user data>, searched via INDEX.json or directory walk, resolved safely via `user:<rel>`,
// never listed in `library/index.json`, and guarded by `privateCheck`.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { addMusic } from '../audio/music.mjs';
import { resolveSound } from '../audio/sounds.mjs';
import { privateCheck } from '../checks/private.mjs';
import { run as runLibrary } from '../cli/commands/library.mjs';
import { loadFilm, newFilm } from '../lib/film.mjs';
import { libRoot, saveUserAudioDir, userAudioDir } from '../lib/home.mjs';
import { buildIndex, libraryRoots, search } from '../lib/library.mjs';
import { writeWav } from '../lib/wav.mjs';
import { tmpDir, tmpHome, writeJson } from './helpers/index.mjs';

function makeTone(samples = 24000, hz = 220) {
  const pcm = new Float32Array(samples);
  for (let i = 0; i < samples; i++) pcm[i] = 0.4 * Math.sin((2 * Math.PI * hz * i) / 48000) * (1 - i / samples);
  return pcm;
}

test('external audio folder with INDEX.json: CJK search, sfx/bed/music resolution, path traversal refused, repo index untouched', async () => {
  tmpHome();
  const ext = tmpDir('local-audio');
  mkdirSync(join(ext, 'sfx', 'transitions-whoosh', '转场'), { recursive: true });
  mkdirSync(join(ext, 'ambience', 'nature-weather'), { recursive: true });
  mkdirSync(join(ext, 'sfx', 'comedy-variety'), { recursive: true });
  mkdirSync(join(ext, 'music', 'bgm'), { recursive: true });

  writeWav(join(ext, 'sfx', 'transitions-whoosh', '转场', 'swish-01.wav'), [makeTone(9600, 330)]);
  writeWav(join(ext, 'ambience', 'nature-weather', 'mountain-wind.wav'), [makeTone(48000 * 2, 110)]);
  writeWav(join(ext, 'sfx', 'comedy-variety', 'boing-tv.wav'), [makeTone(9600, 440)]);
  writeWav(join(ext, 'music', 'bgm', '古琴慢板.wav'), [makeTone(48000, 262), makeTone(48000, 330)]);

  writeJson(join(ext, 'INDEX.json'), {
    schema_version: 1,
    files: [
      { path: 'sfx/transitions-whoosh/转场/swish-01.wav', category: 'sfx', subcategory: 'transitions-whoosh', group: '转场', tags: ['古风转场', '呼啸掠过'] },
      { path: 'ambience/nature-weather/mountain-wind.wav', category: 'ambience', subcategory: 'nature-weather', group: '风声', tags: ['山谷风声'] },
      { path: 'sfx/comedy-variety/boing-tv.wav', category: 'sfx', subcategory: 'comedy-variety', group: '综艺', tags: ['搞笑综艺'] },
      { path: 'music/bgm/古琴慢板.wav', category: 'music', subcategory: 'bgm', group: '古乐', tags: ['古琴', '传统古乐'] },
    ],
  });

  assert.equal(saveUserAudioDir(ext), ext);
  assert.equal(userAudioDir(), ext);

  const index = buildIndex(libraryRoots(), { externalAudio: true });
  // CJK substring matching finds '转场' inside '古风转场'
  const sfxHits = search(index, '转场', { kind: 'sound' });
  assert.equal(sfxHits[0]?.id, 'sfx/transitions-whoosh/转场/swish-01.wav');
  assert.equal(sfxHits[0]?.layer, 'transition');
  assert.equal(sfxHits[0]?.root, 'audio-dir');

  // music tracks stay in kind 'music', out of kind 'sound'
  assert.equal(search(index, '古琴', { kind: 'sound' }).length, 0);
  const musicHits = search(index, '古乐', { kind: 'music' });
  assert.equal(musicHits[0]?.id, 'music/bgm/古琴慢板.wav');

  // repository index and default gallery index never include external local audio
  const repoOnly = buildIndex([{ name: 'repo', dir: join(libRoot(), 'library') }], { userPacks: false });
  assert.equal(repoOnly.some((r) => r.root === 'audio-dir'), false);
  assert.equal(buildIndex(libraryRoots()).some((r) => r.root === 'audio-dir'), false);

  // resolveSound loads, cleans, and assigns the right layer and loop flag
  const whoosh = await resolveSound('user:sfx/transitions-whoosh/转场/swish-01.wav');
  assert.deepEqual([whoosh.layer, whoosh.loop, whoosh.takes.length], ['transition', false, 1]);
  const wind = await resolveSound('user:ambience/nature-weather/mountain-wind.wav');
  assert.deepEqual([wind.layer, wind.loop, wind.takes.length], ['bed', true, 1]);
  assert.ok(Math.abs(wind.takes[0].loudness - -26) < 1, `bed levelled near -26 dBFS, got ${wind.takes[0].loudness}`);
  const comic = await resolveSound('user:sfx/comedy-variety/boing-tv.wav');
  assert.equal(comic.layer, 'comic');

  // path traversal outside audioDir is refused
  await assert.rejects(resolveSound('user:../outside.wav'), /stay inside your local audio folder/);
  await assert.rejects(resolveSound('user:/etc/passwd'), /relative path/);

  // addMusic accepts user:<rel> and CJK filenames without --id, without writing ext path to cues.json
  const filmDir = join(tmpDir('film'), 'demo');
  await newFilm(filmDir, { style: 'ink-wash', lang: 'zh' });
  const added = await addMusic(loadFilm(filmDir), 'user:music/bgm/古琴慢板.wav', {
    title: 'Guqin Slow', author: 'Local Archive', licence: 'own', why: 'quiet opening', meaning: 'stillness',
  });
  assert.equal(added.cue.id, 'track');
  assert.equal(added.cue.file, 'music/track.wav');

  // privateCheck automatically treats the configured audioDir path as private
  const fakeRepo = tmpDir('fake-repo');
  mkdirSync(join(fakeRepo, 'docs'));
  writeFileSync(join(fakeRepo, 'docs', 'leak.md'), `Sounds live in ${ext}/sfx\n`);
  execFileSync('git', ['init', '-q'], { cwd: fakeRepo });
  execFileSync('git', ['add', '.'], { cwd: fakeRepo });
  const priv = privateCheck({ root: fakeRepo });
  assert.equal(priv.status, 'fail');
  assert.deepEqual(priv.items.map((i) => i.file), ['docs/leak.md']);

  // CLI audio-dir --clear removes it
  let out = '';
  const code = await runLibrary(['audio-dir', '--clear'], { stdout: { write: (s) => { out += s; } }, stderr: { write: () => {} } });
  assert.equal(code, 0);
  assert.equal(userAudioDir(), null);
});

test('external audio folder without INDEX.json falls back to walking audio files', async () => {
  tmpHome();
  const ext = tmpDir('plain-audio');
  mkdirSync(join(ext, 'foley', 'paper'), { recursive: true });
  writeWav(join(ext, 'foley', 'paper', 'page-turn.wav'), [makeTone(8000, 300)]);
  saveUserAudioDir(ext);

  const hits = search(buildIndex(libraryRoots(), { externalAudio: true }), 'page turn', { kind: 'sound' });
  assert.equal(hits[0]?.id, 'foley/paper/page-turn.wav');
  const resolved = await resolveSound('user:foley/paper/page-turn');
  assert.equal(resolved.takes.length, 1);
});
