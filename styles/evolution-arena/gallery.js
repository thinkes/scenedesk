// Gallery preview art for evolution-arena: 3D split-hero cold open & 3-lane synchronous arena.
import { annotate, request, technique } from '/@scenedesk/library/gallery/parts.js';

export const SUBJECT = { x: 0.5, y: 0.56 };

const DEMO_LANES = [
  { name: 'Lab A', color: '#2dd4bf', generations: [{ version: 'v1.0', date: '2024' }, { version: 'v2.0', date: '2026' }] },
  { name: 'Lab B', color: '#fb923c', generations: [{ version: 'v1.0', date: '2024' }, { version: 'v2.0', date: '2026' }] },
  { name: 'Lab C', color: '#60a5fa', generations: [{ version: 'v1.0', date: '2024' }, { version: 'v2.0', date: '2026' }] },
];

function drawDemoBlueprint(ctx, box, p, t) {
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h * 0.54;
  const r = Math.min(box.w, box.h) * 0.24;
  ctx.save();
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx - r * 1.15, cy + r * 0.35, r * 0.65, 0, Math.PI * 2 * Math.min(1, p * 2));
  ctx.stroke();
  ctx.strokeStyle = '#60a5fa';
  ctx.beginPath();
  ctx.arc(cx + r * 1.15, cy + r * 0.35, r * 0.65, 0, Math.PI * 2 * Math.min(1, p * 2));
  ctx.stroke();
  ctx.strokeStyle = '#fb923c';
  ctx.beginPath();
  ctx.moveTo(cx - r * 1.15, cy + r * 0.35);
  ctx.lineTo(cx, cy - r * 0.45);
  ctx.lineTo(cx + r * 1.15, cy + r * 0.35);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

export function draw(f) {
  const k = f.kit;
  const r = request(import.meta.url);
  const { w, h } = k.size;

  if (technique(f, k, r, (ff, b) => {
    ff.kit.raw((ctx) => drawDemoBlueprint(ctx, b, 1, ff.t));
  })) return;

  if (r.scene === 'a') {
    k.coldOpen3D({
      t: f.t,
      p: 0.9,
      eyebrow: 'LIVE BENCHMARK · 2024 – 2026',
      titleTop: '36 Seconds',
      titleAccent: '3 Labs · 6 Eras',
      subtitle: 'Same prompt · live procedural vector comparison',
      factions: DEMO_LANES.map((l) => ({ label: l.name, color: l.color })),
      windowTitle: 'benchmark.svg',
      prompt: '> <svg> live evolution',
      drawPreview: drawDemoBlueprint,
    });
  } else {
    k.timelineBar({ title: 'Multi-Faction Evolution Chronicle', startLabel: '2024', endLabel: '2026', total: 6, active: r.scene === 'b' ? 5 : 2 });
    k.arenaLanes({
      t: f.t,
      lanes: DEMO_LANES,
      genIndex: r.scene === 'b' ? 1 : 0,
      prevGenIndex: 0,
      stepP: f.between(r.from, r.to),
      drawLane: (ctx, box, { lane, genIndex, t }) => {
        const bg = ctx.createLinearGradient(0, box.y, 0, box.y + box.h);
        bg.addColorStop(0, genIndex === 0 ? '#111827' : '#0c1b2e');
        bg.addColorStop(1, '#090d18');
        ctx.fillStyle = bg;
        ctx.fillRect(box.x, box.y, box.w, box.h);
        ctx.save();
        ctx.strokeStyle = lane.color;
        ctx.lineWidth = genIndex === 0 ? 2 : 3.5;
        const cx = box.x + box.w / 2;
        const cy = box.y + box.h * 0.56;
        const rad = Math.min(box.w, box.h) * (genIndex === 0 ? 0.18 : 0.26);
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.stroke();
        const a = t * 2.2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
        ctx.stroke();
        ctx.restore();
      },
    });
  }
  annotate(f, k, r, { x: w * 0.5, y: h * 0.56 }, h * 0.22);
}
