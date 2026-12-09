// Bars 5–6 (7.62–11.43 s): live accelerating capability counters with beat-snapped bar sweep.
const BEAT = 60 / 126;

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const b = f.lt / BEAT;
  if (b < 4) {
    const p = Math.min(1, Math.max(0.08, b / 2.6));
    k.counter({ key: 's3-c1', from: 1, to: 10, suffix: ' STYLES', label: 'EXPLAINER · COMMERCIAL · ONE ENGINE', y: h * 0.44, p });
    k.bar({ key: 's3-b1', x: w * 0.2, y: h * 0.72, w: w * 0.6, h: 16, value: 1, p });
  } else {
    const p = Math.min(1, Math.max(0.08, (b - 4) / 2.6));
    k.raw((ctx) => {
      ctx.fillStyle = '#f5f2eb';
      ctx.fillRect(-w * 0.15, -h * 0.15, w * 1.3, h * 1.3);
    }, { z: 1.05 });
    k.counter({ key: 's3-c2', from: 10, to: 139, suffix: '', label: 'PRESETS · CAMERAS · SOUNDS · RECIPES', color: '#090a0d', y: h * 0.44, p });
    k.text('s3-sub', 'EVERY FRAME DETERMINISTIC', { x: w / 2, y: h * 0.72, size: Math.max(26, h * 0.036), role: 'label', align: 'center', weight: 700, color: '#7a1204', alpha: Math.min(1, p * 2.5) });
  }
}
