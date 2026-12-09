// Task 14: subtitle cues, CJK line breaking, SRT, the subtitles check.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { buildTimeline, DEFAULT_GAPS } from '../audio/timeline.mjs';
import { cueProblems, subtitlesCheck } from '../checks/subtitles.mjs';
import { buildCues } from '../engine/subtitles/cues.mjs';
import { parseSrt, readSrt, toSrt, writeSrt } from '../engine/subtitles/srt.mjs';
import { loadFilm } from '../lib/film.mjs';
import { readJson, tmpDir, writeJson } from './helpers/index.mjs';
import { copyFixture, openFilm } from './helpers/page.mjs';
import { needs } from './helpers/needs.mjs';

const presets = JSON.parse(readFileSync(new URL('../engine/presets.json', import.meta.url), 'utf8'));

// One line, spoken over a time that suits its length, with word times spread over it.
function cues(text, lang, preset) {
  const script = { language: lang, chapters: [{ id: 'c1', title: '' }], lines: [{ id: 'l01', chapter: 'c1', text }] };
  const seconds = Math.max(1, [...text].length / (lang === 'zh' ? 4.2 : 14));
  const timeline = buildTimeline(script, { l01: { duration: seconds } }, DEFAULT_GAPS, { language: lang });
  return { list: buildCues(timeline, { lang, preset, fps: 24, presets }), line: timeline.lines[0] };
}

test('zh: break at the comma, keep words, no leading punctuation, ≤ 20', () => {
  const { list } = cues('这次最后一轮逐句识别，查出结论句可以不推但别拽', 'zh', '16:9');
  assert.ok(list.length >= 2, JSON.stringify(list));
  assert.ok(list.every((x) => [...x.text].length <= 20 && !/^[，。！？、；：」』）》…]/.test(x.text)), JSON.stringify(list));
  assert.ok(list.some((x) => x.text.includes('识别')));
  assert.ok(list.every((x) => !/[，。、；：]$/.test(x.text)), 'trailing Chinese commas and stops are dropped');
});

test('zh keeps ？ and ！ at the end of a cue', () => {
  const { list } = cues('他的马跑了，邻居都来安慰他。老人却说：这怎么就不是福呢？', 'zh', '16:9');
  assert.ok(list.at(-1).text.endsWith('？'), JSON.stringify(list));
});

test('mixed script keeps AI and 1,000 whole', () => {
  const { list } = cues('AI 时代来了，1,000 人在等', 'zh', '9:16');
  assert.ok(list.every((x) => !/^\d|,\d{3}$/.test(x.text) || /1,000/.test(x.text)), JSON.stringify(list));
  assert.ok(list.some((x) => x.text.includes('AI')));
});

test('en: two balanced lines, no line over the limit', () => {
  const { list } = cues('An old man who lived near the border kept a fine horse, and one spring morning the horse ran off across the frontier.', 'en', '16:9');
  for (const cue of list) {
    const lines = cue.text.split('\n');
    assert.ok(lines.length <= 2 && lines.every((l) => l.length <= 42), JSON.stringify(cue));
  }
});

test('timing: inside line bounds, ≥ 0.8 s, no overlaps', () => {
  const { list, line } = cues('Neighbours came. They said it was bad luck. He said: maybe it is good luck. Who knows?', 'en', '16:9');
  list.forEach((c, i) => {
    assert.ok(c.t0 >= line.start - 1e-9, `cue ${i} starts inside its line`);
    assert.ok(c.t1 - c.t0 >= 0.8 - 1e-9 || (list[i + 1] && c.t1 >= list[i + 1].t0 - 2 / 24 - 1e-9), `cue ${i} is long enough or ends at the next`);
    if (i > 0) assert.ok(c.t0 >= list[i - 1].t1, `cue ${i} does not overlap`);
  });
});

test('SRT written to a CJK path is exact', () => {
  const two = [{ t0: 0.5, t1: 1.25, text: '塞翁失马' }, { t0: 1.3, t1: 3723.456, text: 'Two\nlines' }];
  const expected = '1\n00:00:00,500 --> 00:00:01,250\n塞翁失马\n\n2\n00:00:01,300 --> 01:02:03,456\nTwo\nlines\n';
  const file = writeSrt(join(tmpDir('字幕 一'), 'zh.srt'), two);
  assert.equal(readFileSync(file, 'utf8'), expected);
  assert.equal(readFileSync(file)[0], 0x31, 'no byte-order mark');
  assert.deepEqual(readSrt(file), two);
  assert.deepEqual(parseSrt(toSrt(two)), two);
});

test('the check finds overlaps, empty cues and long lines', () => {
  const items = cueProblems([
    { t0: 0, t1: 1, text: 'fine' },
    { t0: 0.9, t1: 2, text: 'overlaps' },
    { t0: 3, t1: 3, text: 'empty' },
    { t0: 4, t1: 5, text: 'x'.repeat(50) },
    { t0: 6, t1: 7, text: 'one\ntwo\nthree' },
  ], { lang: 'en', preset: '16:9', presetTable: presets });
  assert.deepEqual(items.map((i) => i.problem), ['overlap', 'empty', 'line too long', 'too many lines']);
});

test('burned in: the text on screen must be the cue', async (t) => {
  const dir = copyFixture('basic');
  const json = readJson(dir, 'film.json');
  json.subtitles = { burnIn: true };
  writeJson(join(dir, 'film.json'), json);
  const film = loadFilm(dir);
  const fake = { evaluate: async () => [{ role: 'subtitle', text: 'something else' }] };
  const wrong = await subtitlesCheck(film, { page: fake });
  assert.equal(wrong.status, 'fail');
  assert.ok(wrong.items.every((i) => i.problem === 'on screen differs'));

  // the text the page really draws needs the headless browser
  const missing = needs('browser');
  if (missing) return t.skip(missing);
  const opened = await openFilm(dir);
  t.after(() => opened.close());
  const right = await subtitlesCheck(film, { page: opened.page });
  assert.equal(right.status, 'pass', JSON.stringify(right.items.slice(0, 3)));
  assert.match(right.summary, /burned-in text matches/);
});
