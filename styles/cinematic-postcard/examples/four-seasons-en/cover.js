// Cover for Four Seasons: sunlit Himalayan peaks above morning clouds with centered serif title.
import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { cinematicPostcard } from '/@scenedesk/styles/cinematic-postcard/engine/index.js';

defineCover({
  style: cinematicPostcard(),
  draw(k) {
    const { h } = k.size;
    k.matchPlate('p30-summit-dawn', { p: 0.5, scaleFrom: 1.02, scaleTo: 1.02 });
    k.atmosphereGlow({ t: 21.5, glow: 0.14, motes: 8, y: 0.45, color: '255, 240, 206' });
    k.horizonWord({
      key: 'cover-title',
      text: 'Four Seasons.',
      polarity: 'dark',
      size: h * 0.084,
      y: h * 0.69,
      tracking: 0.08,
      lift: 0.28,
      p: 1,
    });
  },
});
