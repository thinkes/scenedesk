// Shot 3: Snow maps each fatal address as a black bar across Soho's streets.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  const map = k.document({ key: 's3-map', kind: 'map', x: w * 0.5, y: h * 0.52, w: s.w * 0.72, h: s.h * 0.76, rotate: -1, title: 'SOHO · LONDON · 1854', p: f.between(0.2, 1.1) });
  // Soho street grid + clustered death bars drawn around Broad Street (centre)
  const bars = [
    [-0.08, -0.05, 5], [-0.04, -0.02, 7], [0.02, -0.04, 8], [0.06, 0.01, 6],
    [-0.06, 0.05, 6], [-0.01, 0.06, 7], [0.04, 0.07, 5], [-0.14, 0.02, 3],
    [0.14, -0.06, 3], [0.11, 0.09, 2], [-0.12, -0.11, 2], [0.0, -0.11, 4],
  ];
  const bp = f.between(1.4, 4.6);
  k.raw((ctx, haze) => {
    const alpha = haze?.alpha ?? 1;
    // Broad Street and intersecting lanes
    ctx.save();
    ctx.strokeStyle = k.tokens.ink3;
    ctx.globalAlpha = 0.55 * alpha;
    ctx.lineWidth = Math.max(2, h * 0.003);
    ctx.beginPath();
    ctx.moveTo(map.x - map.w * 0.36, map.y + map.h * 0.04);
    ctx.lineTo(map.x + map.w * 0.36, map.y - map.h * 0.04);
    ctx.moveTo(map.x - map.w * 0.06, map.y - map.h * 0.28);
    ctx.lineTo(map.x + map.w * 0.04, map.y + map.h * 0.28);
    ctx.stroke();
    // stacked black death bars
    const shown = Math.floor(bp * bars.length);
    ctx.fillStyle = k.tokens.ink;
    ctx.globalAlpha = 0.9 * alpha;
    for (let i = 0; i < shown; i++) {
      const [ux, uy, n] = bars[i];
      const bx = map.x + map.w * ux;
      const by = map.y + map.h * uy;
      for (let j = 0; j < n; j++) ctx.fillRect(bx, by - j * h * 0.009, h * 0.016, h * 0.0055);
    }
    ctx.restore();
  });
  k.label({ key: 's3-lbl', x: w * 0.22, y: h * 0.84, text: 'Each bar = one death', rotate: -1, p: f.between(2.6, 3.8) });
  k.tag({ key: 's3-tag', x: w * 0.82, y: h * 0.84, text: 'Snow, 1855 map', rotate: 2, tie: { x: map.x + map.w * 0.34, y: map.y + map.h * 0.28 }, p: f.between(3.8, 5.0) });
}
