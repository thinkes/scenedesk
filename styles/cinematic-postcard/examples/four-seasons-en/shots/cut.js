// Reusable full-bleed photographic postcard shot renderer.
import { PLAN_BY_ID } from './plan.js';

export function draw(f) {
  const k = f.kit;
  const { h } = k.size;
  const d = PLAN_BY_ID[f.shot];
  if (!d) return;

  k.matchPlate(d.plate, {
    p: f.p,
    ease: d.ease ?? 'out',
    scaleFrom: d.scaleFrom ?? 1.03,
    scaleTo: d.scaleTo ?? 1.07,
    panXFrom: d.panXFrom ?? 0,
    panXTo: d.panXTo ?? 0,
    panYFrom: d.panYFrom ?? 0,
    panYTo: d.panYTo ?? 0,
    shiftY: d.shiftY ?? 0,
    skyScrim: d.skyScrim,
    warmLift: d.warmLift,
  });

  if (d.glow) {
    k.atmosphereGlow({ t: f.t, ...d.glow });
  }

  if (d.title) {
    const enter = d.titleEnter ? Math.min(1, f.p / d.titleEnter) : 1;
    if (d.title.mode === 'horizon') {
      k.horizonWord({
        key: d.title.key,
        text: d.title.text,
        polarity: d.title.polarity ?? 'dark',
        size: h * (d.title.size ?? 0.072),
        y: h * (d.title.y ?? 0.28),
        tracking: d.title.tracking ?? 0.08,
        lift: d.title.lift ?? 0.24,
        p: enter,
      });
    } else {
      k.arcTitle({
        key: d.title.key,
        text: d.title.text,
        polarity: d.title.polarity ?? 'light',
        size: h * (d.title.size ?? 0.068),
        y: h * (d.title.y ?? 0.45),
        tracking: d.title.tracking ?? 0.04,
        lift: d.title.lift ?? 0.34,
        p: enter,
      });
    }
  }
}
