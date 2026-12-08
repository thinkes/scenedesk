// Gallery preview art for cinematic-postcard: atmospheric horizon arcs + curved editorial typography.
import { annotate, request, technique } from '/@scenedesk/library/gallery/parts.js';

export const SUBJECT = { x: 0.5, y: 0.58 };

export function draw(f) {
  const k = f.kit;
  const r = request(import.meta.url);
  const { w, h } = k.size;
  if (technique(f, k, r, (ff, b, which) => {
    k.horizonScene({ mood: which === 'before' ? 'twilight' : 'dawn', p: 0.5 });
  })) return;

  const mood = r.scene === 'a' ? 'twilight' : r.scene === 'b' ? 'mirror' : 'dawn';
  k.horizonScene({ mood, p: f.between(r.from, r.to) });
  k.atmosphereGlow({ t: f.t, glow: 0.14, motes: 10 });
  if (r.scene === 'a') {
    k.arcTitle({ key: 'g-a', text: 'Follow', polarity: 'light', y: h * 0.56, p: 1 });
  } else if (r.scene === 'b') {
    k.horizonWord({ key: 'g-b', text: 'Beyond.', polarity: 'dark', y: h * 0.44, p: 1 });
  } else if (!r.q.get('title')) {
    k.arcTitle({ key: 'g-main', text: 'Horizon', polarity: 'dark', y: h * 0.56, p: 1 });
  }
  annotate(f, k, r, { x: w * 0.5, y: h * 0.54 }, h * 0.2);
}
