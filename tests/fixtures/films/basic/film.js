// A two-shot test film in the plain style. ?variant=random draws with Math.random (which render must not);
// ?variant=loadrandom reads Math.random once while the page loads (which is allowed and seeded).
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { plainStyle } from '/@scenedesk/engine/runtime/plain.js';

const variant = new URLSearchParams(location.search).get('variant');
if (variant === 'loadrandom') window.__loadRandom = Math.random();

defineFilm({
  style: plainStyle(),
  shots: [
    { id: 's01', from: 'film.start', module: variant === 'random' ? './shots/random.js' : './shots/s01.js', scene: 'farm', size: 'wide', angle: 'eye' },
    { id: 's02', from: 'l02', module: './shots/s02.js', scene: 'road', size: 'medium', angle: 'eye' },
  ],
});
