// s05 the Concorde (l06): a high, wide view of a chart: cost climbs and climbs, and the plane rides the line.
// Britain and France stand at the foot of it and keep paying.
import { label, plane, span } from './common.js';

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const x0 = w * 0.34;
  const y0 = h * 0.84;
  k.stroke([[x0, h * 0.2], [x0, y0], [w * 0.92, y0]], { key: 'axes', width: 7, color: k.tokens.ink3, progress: span(f, 'l06', 'l06@britain') });
  label(f, 'axis', 'what was spent', { x: x0 + 24, y: h * 0.16, size: 42, from: 'l06@kept', to: 'l06@paying', align: 'left', color: k.tokens.ink3 });
  // the climb
  const climb = span(f, 'l06@kept', 'l06@plane');
  const pts = Array.from({ length: 24 }, (_, i) => {
    const u = i / 23;
    return [x0 + (w * 0.84 - x0) * u, y0 - (y0 - h * 0.3) * (u ** 1.8)];
  });
  k.stroke(pts, { key: 'cost', width: 12, color: k.tokens.accent, progress: climb, wobble: 0 });
  if (climb > 0.02) {
    const i = Math.min(22, Math.floor(climb * 23));
    const [px, py] = pts[i];
    plane(k, { x: px - h * 0.02, y: py - h * 0.055, s: h * 0.0009, key: 'concorde', tone: 1 });
  }
  label(f, 'concorde', 'Concorde', { x: w * 0.5, y: h * 0.3, size: 96, from: 'l06@concorde', to: 'l06@concorde.end+0.4', role: 'title', weight: 700 });
  // the two governments, small, at the foot of the climb
  k.figure({ key: 'uk', x: w * 0.12, y: y0, h: h * 0.38, pose: 'shrug', facing: 1, mood: 'worried', label: 'Britain', t: f.lt, p: span(f, 'l06@governments', 'l06@britain') });
  k.figure({ key: 'fr', x: w * 0.25, y: y0, h: h * 0.38, pose: 'shrug', facing: 1, mood: 'worried', label: 'France', t: f.lt + 0.4, p: span(f, 'l06@britain', 'l06@and') });
}
