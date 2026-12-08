const LANES = [
  { name: 'Faction A', color: '#2dd4bf', generations: [{ version: 'Gen 1', date: '2024' }, { version: 'Gen 2', date: '2025' }, { version: 'Gen 3', date: '2026' }] },
  { name: 'Faction B', color: '#fb923c', generations: [{ version: 'Gen 1', date: '2024' }, { version: 'Gen 2', date: '2025' }, { version: 'Gen 3', date: '2026' }] },
  { name: 'Faction C', color: '#60a5fa', generations: [{ version: 'Gen 1', date: '2024' }, { version: 'Gen 2', date: '2025' }, { version: 'Gen 3', date: '2026' }] },
];

export function draw(f) {
  const stepDur = 4.8;
  const raw = Math.floor(f.lt / stepDur);
  const genIndex = Math.min(2, Math.max(0, raw));
  const local = f.lt - genIndex * stepDur;
  const stepP = genIndex === 0 ? 1 : Math.min(1, local / 0.72);

  f.kit.timelineBar({ title: 'Synchronous Evolution Arena', startLabel: '2024', endLabel: '2026', total: 3, active: genIndex });
  f.kit.arenaLanes({
    t: f.t,
    lanes: LANES,
    genIndex,
    prevGenIndex: Math.max(0, genIndex - 1),
    stepP,
    drawLane(ctx, box, { lane, genIndex: g, t }) {
      const cx = box.x + box.w / 2;
      const cy = box.y + box.h * 0.54;
      const r = Math.min(box.w, box.h) * (0.16 + g * 0.06);
      ctx.strokeStyle = lane.color;
      ctx.lineWidth = 2 + g * 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      const spokes = 4 + g * 4;
      for (let i = 0; i < spokes; i++) {
        const a = t * (1.6 + g * 0.5) + (i * Math.PI * 2) / spokes;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        ctx.stroke();
      }
    },
  });
}
