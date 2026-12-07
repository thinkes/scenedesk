// Task 23: techniques — side by side, counting and proportion, relationship map.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { prerenderChecks } from '../engine/render/prerender.mjs';
import { countGrid } from '../techniques/counting/index.js';
import { relationMap } from '../techniques/relation-map/index.js';
import { sideBySide } from '../techniques/side-by-side/index.js';
import { drawCount, record, summary } from './helpers/mockkit.mjs';
import { fixturePath } from './helpers/page.mjs';

const text = (id, str) => (f, box) => f.kit.text(id, str, { x: box.x, y: box.y, reveal: 'write', p: box.p });
const sideBySideCase = { fn: sideBySide, opts: { left: { title: 'They said', draw: text('l', 'Bad luck') }, right: { title: 'He said', draw: text('r', 'Maybe') }, reveal: 'left-first' } };
const countCase = { fn: countGrid, opts: { n: 10, cols: 5, highlight: 9, item: 'dot', label: '9 / 10' } };
const mapCase = {
  fn: relationMap,
  opts: { nodes: [{ id: 'a', x: 100, y: 100, label: 'A', at: 0 }, { id: 'b', x: 500, y: 100, label: 'B', at: 1 }, { id: 'c', x: 900, y: 100, label: 'C', at: 2 }], edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c', label: 'then' }] },
};

test('countGrid n=10 k=9 at p=1: ten items, nine accented, one label', () => {
  assert.deepEqual(summary(record(countGrid, { n: 10, cols: 5, highlight: 9, item: 'dot', label: '9 / 10', p: 1 })), { asset: 10, accent: 9, text: 1 });
  // with a picture as the item, the accent is a wash behind each of the k pictures
  assert.deepEqual(summary(record(countGrid, { n: 6, highlight: 2, item: 'horse', p: 1 })), { asset: 6, accent: 2, text: 0 });
  // before the accent phase, nothing is red yet
  assert.equal(summary(record(countGrid, { ...countCase.opts, p: 0.55 })).accent, 0);
});

test('reveals are monotone in p', () => {
  for (const c of [sideBySideCase, countCase, mapCase]) {
    const counts = [0, 0.2, 0.5, 0.8, 1].map((p) => drawCount(record(c.fn, { ...c.opts, p })));
    for (let i = 1; i < counts.length; i++) assert.ok(counts[i] >= counts[i - 1], `${c.fn.name}: ${counts}`);
    assert.ok(counts[4] > counts[0], `${c.fn.name} draws more at the end: ${counts}`);
  }
  // the map also follows the shot's clock
  const byClock = [0, 0.5, 1.2, 2.5, 4].map((lt) => drawCount(record(relationMap, mapCase.opts, { lt })));
  for (let i = 1; i < byClock.length; i++) assert.ok(byClock[i] >= byClock[i - 1], `${byClock}`);
});

test('no Math.random', () => {
  const real = Math.random;
  Math.random = () => {
    throw new Error('Math.random was called');
  };
  try {
    for (const c of [sideBySideCase, countCase, mapCase]) record(c.fn, { ...c.opts, p: 1 });
    record(countGrid, { ...countCase.opts, order: 'scatter', p: 1 });
  } finally {
    Math.random = real;
  }
});

test('a scatter is the same for the same seed and keeps the count', () => {
  const a = record(countGrid, { ...countCase.opts, order: 'scatter', p: 1 });
  const b = record(countGrid, { ...countCase.opts, order: 'scatter', p: 1 });
  assert.deepEqual(a, b);
  assert.deepEqual(summary(a), { asset: 10, accent: 9, text: 1 });
});

test('an edge to a node that is not there is named', () => {
  assert.throws(() => record(relationMap, { nodes: [{ id: 'a', x: 0, y: 0, at: 0 }], edges: [{ from: 'a', to: 'z' }] }), /a → z/);
});

test('each technique renders through ink-wash without pre-render failures', async () => {
  const result = await prerenderChecks(fixturePath('techniques'), { raster: 'software' });
  assert.equal(result.status, 'pass', JSON.stringify(result.items?.filter((i) => i.status === 'fail'), null, 1));
});
