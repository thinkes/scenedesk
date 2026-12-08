// Four Seasons — flagship 24 s voiceless match-cut commercial anthem in cinematic-postcard style.
// 30 cuts = 30 completely unique living 1920x1080 photographs locked to 10 exact bars at 100 BPM.
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { presetContext, usePreset } from '/@scenedesk/engine/runtime/library.js';
import { cinematicPostcard } from '/@scenedesk/styles/cinematic-postcard/engine/index.js';
import { PLAN } from './shots/plan.js';

const { size } = await (await fetch('/@settings')).json();

const shots = [];
for (const p of PLAN) {
  const ctx = presetContext({ from: p.from, to: p.to, dur: p.to - p.from, size });
  const isSlow = p.to - p.from >= 2.0;
  shots.push({
    id: p.id,
    from: p.from,
    to: p.to,
    module: './shots/cut.js',
    scene: p.plate,
    size: 'wide',
    angle: 'eye',
    camera: await usePreset('camera', 'hold-breathe', { push: isSlow ? 0.025 : 0.012 }, ctx),
    light: await usePreset('light', 'day', {}, ctx),
    ...(p.transition ? { transition: p.transition } : {}),
  });
}

defineFilm({
  style: cinematicPostcard(),
  shots,
});
