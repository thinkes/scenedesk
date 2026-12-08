// The film-language test film: a tiny style whose transitions carry declared meanings, shots with sizes,
// angles, camera, light and time keys, and code-drawn art at two depths. s04 comes in on a hard cut that means
// contrast. ?variant=bad-means gives s05 a meaning its transition may not carry; ?variant=no-angle leaves s04
// without an angle; ?variant=bad-cut gives s04's cut a meaning there is no such thing as.
import { defineArt } from '/@scenedesk/engine/runtime/art.js';
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { plainStyle } from '/@scenedesk/engine/runtime/plain.js';

const variant = new URLSearchParams(location.search).get('variant');

defineArt('hill', 400, 200, (ctx, w, h) => {
  ctx.fillStyle = '#555';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.quadraticCurveTo(w / 2, -h * 0.6, w, h);
  ctx.fill();
});
defineArt('old-man', 120, 300, (ctx, w, h) => {
  ctx.fillStyle = '#222';
  ctx.fillRect(w * 0.3, h * 0.2, w * 0.4, h * 0.8);
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.12, w * 0.18, 0, Math.PI * 2);
  ctx.fill();
});

const style = plainStyle();
style.meta = {
  ...style.meta,
  transitions: {
    'ink-bloom': { means: ['time', 'place', 'chapter'] },
    'paper-fade': { means: ['chapter', 'time'] },
  },
};

const s04 = {
  id: 's04', from: 'l02@away', module: './shots/plain.js', scene: 'road', size: 'close', angle: 'low',
  transition: { kind: 'cut', means: variant === 'bad-cut' ? 'surprise' : 'contrast', why: 'the empty road close up, against the wide one' },
};
if (variant === 'no-angle') delete s04.angle;

defineFilm({
  style,
  shots: [
    {
      id: 's01', from: 'film.start', module: './shots/village.js', scene: 'village', size: 'wide', angle: 'eye',
      camera: [{ at: 'l01', x: 0 }, { at: 'l01@horse', x: 0 }, { at: 'l01.end', x: 120, why: 'follow the horse to the border' }],
      light: [{ at: 'l01', warmth: 0.4 }, { at: 'l01.end', warmth: -0.2, why: 'the evening cools as the horse leaves' }],
    },
    { id: 's02', from: 'l01.end', module: './shots/plain.js', scene: 'village', size: 'close', angle: 'high' },
    {
      id: 's03', from: 'l02', module: './shots/plain.js', scene: 'road', size: 'wide', angle: 'eye',
      transition: { kind: 'ink-bloom', dur: 0.6, means: 'place', why: 'we leave the village for the road' },
      time: [{ at: 'l02', rate: 1 }, { at: 'l02@horse', rate: 0, ease: 'step', why: 'freeze to circle the horse' }, { at: 'l02@ran', rate: 1, ease: 'step', why: 'the horse runs on' }],
    },
    s04,
    {
      id: 's05', from: 'l03', module: './shots/plain.js', scene: 'frontier', size: 'wide', angle: 'top',
      transition: { kind: 'ink-bloom', dur: 0.8, means: variant === 'bad-means' ? 'contrast' : 'time', why: 'months pass' },
    },
  ],
});
