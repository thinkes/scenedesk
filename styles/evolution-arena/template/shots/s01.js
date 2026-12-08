export function draw(f) {
  f.kit.coldOpen3D({
    t: f.t,
    p: f.p,
    eyebrow: 'EVOLUTION CHRONICLE · 2024 – 2026',
    titleTop: 'Side by Side',
    titleAccent: '3 Factions · Live',
    subtitle: 'Replace this starter schematic with your topic blueprint',
    factions: [
      { label: 'Faction A', color: '#2dd4bf' },
      { label: 'Faction B', color: '#fb923c' },
      { label: 'Faction C', color: '#60a5fa' },
    ],
    windowTitle: 'schematic.svg',
    prompt: '> render --live',
    drawPreview(ctx, box, p, t) {
      const cx = box.x + box.w / 2;
      const cy = box.y + box.h * 0.52;
      const r = Math.min(box.w, box.h) * 0.28;
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, p * 1.4));
      ctx.stroke();
      ctx.strokeStyle = '#60a5fa';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(t * 2) * r * 0.8, cy + Math.sin(t * 2) * r * 0.8);
      ctx.stroke();
    },
  });
}
