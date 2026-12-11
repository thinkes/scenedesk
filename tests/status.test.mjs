// `scenedesk status`: where a film stands, read from its folder alone, and the one step that comes next.
import assert from 'node:assert/strict';
import { mkdirSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { run as statusCli } from '../cli/commands/status.mjs';
import { newFilm } from '../lib/film.mjs';
import { printScript } from '../lib/script.mjs';
import { checkStatuses, filmStatus, treatmentWritten } from '../lib/status.mjs';
import { tmpDir, tmpHome } from './helpers/index.mjs';

const write = (dir, rel, text) => {
  mkdirSync(join(dir, rel, '..'), { recursive: true });
  writeFileSync(join(dir, rel), text);
};
const json = (dir, rel, value) => write(dir, rel, `${JSON.stringify(value, null, 2)}\n`);
/** Make a file look as if it were written `seconds` after the start of the test. */
const touch = (dir, rel, seconds) => {
  const t = new Date(Date.now() + seconds * 1000);
  utimesSync(join(dir, rel), t, t);
};
const step = (dir) => filmStatus(dir).next;

test('status walks a film from its empty folder to delivery, one next step at a time', async () => {
  tmpHome('status-home');
  const dir = join(tmpDir('status'), 'pump');
  await newFilm(dir, { style: 'archive', lang: 'en' });
  assert.match(step(dir), /^write TREATMENT\.md/);
  assert.equal(treatmentWritten(join(dir, 'TREATMENT.md')), false, 'the template is only headings');

  write(dir, 'TREATMENT.md', '# Treatment\n\n## Logline\n\nA doctor maps deaths to a pump.\n\nAudience: the curious.\n\nBeats: four.\n');
  assert.match(step(dir), /^write script\.json/);

  const lines = [
    { id: 'l01', text: 'Why did five hundred people die on one street?', marks: [{ kind: 'hook', phrase: 'Why did five hundred people die' }] },
    { id: 'l02', text: 'A doctor drew every death on a map.' },
  ];
  json(dir, 'script.json', { title: 'Pump', language: 'en', chapters: [], lines });
  assert.match(step(dir), /scenedesk script .* check/);
  write(dir, 'review/script.md', '# Pump\n');
  touch(dir, 'review/script.md', 10);
  assert.match(step(dir), /scenedesk voice plan/);

  json(dir, 'voice/voice.json', { l01: { provider: 'system' }, l02: { provider: 'system' } });
  assert.match(step(dir), /scenedesk timeline/);
  json(dir, 'timeline.json', { duration: 20, lines: [], chapters: [] });
  touch(dir, 'timeline.json', 20);
  assert.match(step(dir), /^draw the shots/, 'one template shot does not make a 20-second film');

  write(dir, 'shots/s02.js', 'export function draw() {}\n');
  assert.match(step(dir), /scenedesk music compose/);
  json(dir, 'music/cues.json', [{ id: 'score' }]);
  assert.match(step(dir), /scenedesk still .* --at 1\.5,5,10,15,19/);
  write(dir, 'review/stills/1_50s.png', 'png');
  touch(dir, 'review/stills/1_50s.png', 30);
  assert.match(step(dir), /scenedesk storyboard/);
  write(dir, 'review/storyboard.md', '# Shots\n');
  touch(dir, 'review/storyboard.md', 30);
  assert.match(step(dir), /director-notes\.md/);
  write(dir, 'review/director-notes.md', '# Notes\n');
  assert.match(step(dir), /scenedesk build/);

  write(dir, 'out/film.mp4', 'mp4');
  touch(dir, 'out/film.mp4', 40);
  write(dir, 'review/checks.md', '| name | status | summary |\n|---|---|---|\n| black | fail | black from 3 to 4 s |\n| sound | warn | crowded |\n');
  assert.deepEqual(checkStatuses(join(dir, 'review', 'checks.md')), { black: 'fail', sound: 'warn' });
  assert.match(step(dir), /^fix what failed \(black/);
  write(dir, 'review/checks.md', '| name | status | summary |\n|---|---|---|\n| black | pass | none |\n');
  assert.match(step(dir), /scenedesk deliver/);

  write(dir, 'out/pump.mp4', 'mp4');
  write(dir, 'out/LISTENING.md', '# Listen\n');
  touch(dir, 'out/pump.mp4', 50);
  const done = filmStatus(dir);
  assert.match(done.next, /^delivered: out\/pump\.mp4.*No person has watched/);
  assert.ok(done.stages.every((s) => s.done));

  // an edit to a shot makes the stills, the build and the delivery stale again
  touch(dir, 'shots/s02.js', 60);
  assert.match(step(dir), /scenedesk still/);
});

test('a voiceless beat-grid film skips the script and the voice; gated mode waits at each gate', async () => {
  tmpHome('status-home-2');
  const dir = join(tmpDir('status-2'), 'spot');
  await newFilm(dir, { style: 'kinetic-type', lang: 'en' });
  write(dir, 'TREATMENT.md', '# Treatment\n\nBrief: a launch.\n\nProposition: one idea.\n\nAction: try it.\n');
  json(dir, 'timeline.json', { duration: 10, bpm: 120, beats: [0, 0.5, 1], lines: [] });
  const s = filmStatus(dir);
  assert.equal(s.stages.find((x) => x.n === '3').detail, 'voiceless: cut to a beat grid of 120 bpm');
  assert.match(s.next, /scenedesk music compose/, 'a 10-second spot may live in one shot file');

  const gated = join(tmpDir('status-3'), 'fable');
  await newFilm(gated, { style: 'ink-wash', lang: 'en' });
  json(gated, 'film.json', { ...JSON.parse((await import('node:fs')).readFileSync(join(gated, 'film.json'), 'utf8')), mode: 'gated' });
  write(gated, 'TREATMENT.md', '# Treatment\n\nA fable.\n\nOne horse.\n\nOne turn.\n');
  json(gated, 'script.json', { title: 'Horse', language: 'en', chapters: [], lines: [{ id: 'l01', text: 'Why was losing his horse lucky?', marks: [{ kind: 'hook', phrase: 'Why was losing his horse lucky' }] }] });
  write(gated, 'review/script.md', '# Horse\n');
  touch(gated, 'review/script.md', 10);
  assert.match(step(gated), /^show the person gate 1 \(review\/script\.md\), then `scenedesk gate .* script <approved\|changes>/);
  json(gated, 'review/gates.json', [{ gate: 'script', status: 'approved', at: 'now', note: 'yes' }]);
  assert.match(step(gated), /scenedesk voice plan/);

  let out = '';
  assert.equal(await statusCli([gated], { stdout: { write: (x) => { out += x; } }, stderr: { write: () => {} } }), 0);
  assert.match(out, /explainer in ink-wash, en, gated\n {2}✓ 1 treatment/);
  assert.match(out, /\nnext: `scenedesk voice plan/);
});

test('a copied or checked-out film stays as made when only its file times changed; a changed source makes it stale', async () => {
  tmpHome('status-home-4');
  const dir = join(tmpDir('status-4'), 'pump');
  await newFilm(dir, { style: 'archive', lang: 'en' });
  write(dir, 'TREATMENT.md', '# Treatment\n\n## Logline\n\nA doctor maps deaths to a pump.\n\nAudience: the curious.\n\nBeats: four.\n');
  const script = { title: 'Pump', language: 'en', chapters: [], lines: [{ id: 'l01', text: 'Why did five hundred people die in a few streets?', marks: [{ kind: 'hook', phrase: 'Why did five hundred people die' }] }] };
  json(dir, 'script.json', script);
  await printScript(dir, script); // writes review/script.md and records what it was made from
  assert.match(step(dir), /scenedesk voice plan/);

  // a checkout or a copy: the script now looks newer than its print, but its contents are the ones printed
  touch(dir, 'review/script.md', 5);
  touch(dir, 'script.json', 30);
  assert.match(step(dir), /scenedesk voice plan/, 'the record says the print was made from this script');

  // an edit: the same times, other contents
  json(dir, 'script.json', { ...script, lines: [...script.lines, { id: 'l02', text: 'A doctor counted them.' }] });
  touch(dir, 'script.json', 30);
  assert.match(step(dir), /scenedesk script/, 'a changed script needs printing again');
});
