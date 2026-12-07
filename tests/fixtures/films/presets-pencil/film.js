// The same test film for the coloured-pencil style: one 2.5 s shot for every camera, light, atmosphere and transition preset in the
// library, applied with its defaults through usePreset(), and one shot with plain camera keys for promote.
// ?only=<kind> keeps the shots of one kind.
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { colouredPencil } from '/@scenedesk/styles/coloured-pencil/engine/index.js';

const LEN = 2.5;
const size = { w: 480, h: 270 };
const index = await (await fetch('/@scenedesk/library/index.json')).json();
const only = new URLSearchParams(location.search).get('only');
const kinds = ['camera', 'light', 'atmosphere', 'transition'].filter((k) => !only || k === only);
const shots = [{ id: 'cam', from: 0, module: './shots/scene.js', scene: 'cam', size: 'wide', angle: 'eye',
  camera: [{ at: 0, x: 0, push: 0, why: 'rest' }, { at: 1.2, x: 30, push: 0.05, why: 'a little in', ease: 'sine' }, { at: 2.2, x: 30, push: 0.05 }] }];
for (const row of index.filter((r) => kinds.includes(r.kind) && (r.styles ?? []).includes('coloured-pencil'))) {
  const from = shots.length * LEN;
  const ctx = presetContext({ from, to: from + LEN, dur: LEN, size, subject: { x: 300, y: 150 } });
  const value = await usePreset(row.kind, row.id, {}, ctx);
  const shot = { id: `${row.kind}-${row.id}`, from, module: './shots/scene.js', scene: `${row.kind}-${row.id}`, size: 'wide', angle: 'eye' };
  if (row.kind === 'camera') shot.camera = value;
  if (row.kind === 'light') shot.light = value;
  if (row.kind === 'atmosphere') shot.atmosphere = value;
  if (row.kind === 'transition' && value) shot.transition = value;
  shots.push(shot);
}
defineFilm({ style: colouredPencil(), shots, timeline: { ...(await (await fetch('./timeline.json')).json()), duration: shots.length * LEN + 0.5 } });
