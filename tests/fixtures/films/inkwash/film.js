// The ink-wash test film. ?variant= picks what it shows:
//   half      one shot: a 50 % ink wash over the whole frame on the subject plane
//   far       the same wash on a far layer (z = 2)
//   blank     bare paper (light variants: &light=<json> sets the shot's one light key)
//   bloom     s1 bare paper, s2 full ink, ink-bloom from 3.0 s for 1.2 s; also paper-fade, brush-sweep … via &kind=
//   pass      the same with bare paper on both sides, so only what the transition draws shows
//   seal      a seal pressed between 1.5 and 2.5 s (it touches the paper at 2.0 s)
//   pan       a camera pan of 120 px across the shot
//   label     a label in ink on the paper (for the contrast check; &light= darkens it)
//   column    a column of vertical writing, written from 1.0 s to 2.0 s
//   written   a label written slowly, from 0.5 s to 4.5 s (half written at the middle of its time on screen)
import { defineFilm } from '/@scenedesk/engine/runtime/film.js';
import { inkWash } from '/@scenedesk/styles/ink-wash/engine/index.js';

const q = new URLSearchParams(location.search);
const variant = q.get('variant') ?? 'half';
const light = q.get('light') ? [{ at: 'film.start', why: 'the test light', ...JSON.parse(q.get('light')) }] : undefined;
const kind = q.get('kind') ?? 'ink-bloom';
const means = { 'ink-bloom': 'time', 'paper-fade': 'chapter', 'brush-sweep': 'place', 'ink-drip': 'time', 'mist-dissolve': 'time', scroll: 'place', 'zoom-through': 'scale', 'foreground-pass': 'place', 'match-cut': 'link' }[kind];

const one = (module) => [{ id: 's1', from: 'film.start', module, scene: 'a', size: 'wide', angle: 'eye', light,
  camera: variant === 'pan' ? [{ at: 'film.start', x: 0, why: 'rest' }, { at: 'l01.end', x: 120, why: 'pan right' }] : undefined }];

const shots = variant === 'bloom' || variant === 'pass'
  ? [
      { id: 's1', from: 'film.start', module: `./shots/blank.js`, scene: 'a', size: 'wide', angle: 'eye' },
      { id: 's2', from: 'l02', module: variant === 'pass' ? './shots/blank.js' : './shots/half.js?tone=1', scene: 'b', size: 'wide', angle: 'eye', transition: { kind, dur: 1.2, means, why: 'the test transition' } },
    ]
  : one(`./shots/${variant === 'pan' || variant === 'blank' ? 'blank' : variant}.js`);

defineFilm({ style: inkWash(), shots });
