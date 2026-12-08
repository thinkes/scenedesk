export function draw(f) {
  const k = f.kit;
  const { h } = k.size;
  k.horizonScene({ mood: 'twilight', p: f.between(0, 4) });
  k.atmosphereGlow({ t: f.t, glow: 0.16, motes: 12 });
  k.arcTitle({ key: 't1', text: 'Beyond the arc', polarity: 'light', y: h * 0.56, p: f.between(0.15, 0.9) });
}
