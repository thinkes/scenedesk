// Bars 7–8 (11.43–14.29 s): the music stops dead; one quiet question holds the screen before the beat drops back in.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  k.raw((ctx) => {
    const g = ctx.createRadialGradient(w * 0.5, h * 0.48, 0, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.65);
    g.addColorStop(0, '#222836');
    g.addColorStop(1, '#121620');
    ctx.fillStyle = g;
    ctx.fillRect(-w * 0.15, -h * 0.15, w * 1.3, h * 1.3);
  }, { z: 1.05 });
  const p = Math.max(0.45, f.between(0, 0.45));
  k.text('s4-q', 'Wait. Can code really feel like cinema?', {
    x: w / 2, y: h * 0.5, size: Math.max(38, h * 0.054), role: 'title', align: 'center', weight: 500, color: '#f5f7fa', maxWidth: k.safe.w * 0.82, alpha: p,
  });
}
