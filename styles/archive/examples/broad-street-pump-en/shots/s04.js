// Shot 4: after loupe-zoom, the archivist's loupe presses directly over the Broad Street pump cluster.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  const map = k.document({ key: 's4-map', kind: 'map', x: w * 0.5, y: h * 0.52, w: s.w * 0.8, h: s.h * 0.82, rotate: 0, title: 'BROAD STREET · SOHO' });
  k.raw((ctx, haze) => {
    const alpha = haze?.alpha ?? 1;
    ctx.save();
    ctx.strokeStyle = k.tokens.ink2;
    ctx.globalAlpha = 0.65 * alpha;
    ctx.lineWidth = Math.max(3, h * 0.004);
    ctx.beginPath();
    ctx.moveTo(map.x - map.w * 0.38, map.y + map.h * 0.03);
    ctx.lineTo(map.x + map.w * 0.38, map.y - map.h * 0.03);
    ctx.moveTo(map.x, map.y - map.h * 0.3);
    ctx.lineTo(map.x, map.y + map.h * 0.3);
    ctx.stroke();
    // dense bars surrounding the pump at centre
    ctx.fillStyle = k.tokens.ink;
    ctx.globalAlpha = 0.9 * alpha;
    const ringPts = [[-55, -24, 6], [-25, -34, 8], [22, -30, 7], [52, -12, 5], [-48, 22, 6], [-18, 32, 7], [24, 28, 6], [56, 18, 4]];
    for (const [dx, dy, n] of ringPts) {
      for (let j = 0; j < n; j++) ctx.fillRect(map.x + dx * (h / 1080), map.y + (dy - j * 9) * (h / 1080), 16 * (h / 1080), 5.5 * (h / 1080));
    }
    // the pump marker in red at exact centre
    ctx.fillStyle = k.tokens.accent;
    ctx.beginPath();
    ctx.arc(map.x, map.y, 11 * (h / 1080), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
  k.mark('circle', { key: 's4-ring', x: map.x, y: map.y, r: h * 0.14, p: f.between(1.0, 2.2) });
  k.loupe({ key: 's4-loupe', x: map.x, y: map.y, r: h * 0.18, zoom: 1.9, p: f.between(1.6, 2.8) });
  k.label({ key: 's4-lbl', x: w * 0.78, y: h * 0.84, text: 'BROAD ST. PUMP', rotate: 1, p: f.between(2.6, 3.8) });
}
