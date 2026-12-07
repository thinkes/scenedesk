// Task 10: the preview and its notes.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startPreview } from '../cli/commands/preview.mjs';
import { newFilmPage } from '../engine/render/browser.mjs';
import { listNotes, resolveNote } from '../lib/notes.mjs';
import { readJson } from './helpers/index.mjs';
import { copyFixture, sharedBrowser } from './helpers/page.mjs';

test('the preview: notes from parallel posts, refusals, resolving, scrubbing and markers', async (t) => {
  const d = copyFixture('basic');
  const preview = await startPreview(d);
  t.after(() => preview.close());
  const post = (body) => fetch(`${preview.server.url}/@notes`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  await t.test('ten parallel notes get unique ids and all persist', async () => {
    const replies = await Promise.all(Array.from({ length: 10 }, (_, i) => post({ t: i / 2, shot: 's01', line: 'l01', text: `n${i}` })));
    assert.ok(replies.every((r) => r.status === 201));
    const notes = readJson(d, 'review/notes.json');
    assert.equal(notes.length, 10);
    assert.equal(new Set(notes.map((n) => n.id)).size, 10);
    assert.equal(notes.find((n) => n.text === 'n4').frame, 48);
  });

  await t.test('a bad note is refused', async () => {
    assert.equal((await post({ t: -1, text: 'x' })).status, 400);
    assert.equal((await post({ t: 1, text: '' })).status, 400);
    assert.equal((await post({ t: 99, text: 'after the end' })).status, 400);
    assert.equal((await post({ t: 1, text: 'x'.repeat(2001) })).status, 400);
  });

  await t.test('resolving keeps the record', async () => {
    await resolveNote(d, 'n001', 'moved the label');
    const all = await listNotes(d, { all: true });
    assert.equal(all.length, 10);
    assert.equal(all[0].status, 'resolved');
    assert.equal(all[0].resolution, 'moved the label');
    assert.equal((await listNotes(d)).length, 9);
  });

  await t.test('scrubbing to 2.0 s reads frame 48 and shows every shot marker', async () => {
    const { browser } = await sharedBrowser();
    const page = await newFilmPage(browser, { url: preview.server.url, size: { w: 1280, h: 800 }, raster: 'software', seed: 7 });
    try {
      await page.goto(preview.url);
      await page.waitForFunction(() => Boolean(window.__preview), null, { timeout: 10000 });
      await page.evaluate(() => window.__preview.ready);
      await page.evaluate(() => window.__preview.scrub(2.0));
      assert.match(await page.evaluate(() => window.__preview.readout()), /frame 48 · shot s01 · line l01/);
      assert.equal(await page.evaluate(() => window.__preview.markerCount()), 2);
    } finally {
      await page.close();
    }
  });
});
