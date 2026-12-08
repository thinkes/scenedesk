// Cover for a cinematic-postcard film: clean horizon arc with centered editorial serif title.
import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { cinematicPostcard } from '/@scenedesk/styles/cinematic-postcard/engine/index.js';

const film = await (await fetch('./film.json')).json();

defineCover({
  style: cinematicPostcard(),
  draw(k) {
    const { h } = k.size;
    k.horizonScene({ mood: 'mirror', p: 0.5 });
    k.horizonWord({ key: 'title', text: film.title || 'Horizon', polarity: 'dark', size: h * 0.082, y: h * 0.44, p: 1 });
  },
});
