// Cover for SVG Benchmark Chronicle: centered dark-aurora title cleanly above glowing blueprint schematic.
import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { evolutionArena } from '/@scenedesk/styles/evolution-arena/engine/index.js';
import { drawColdOpenBlueprint } from './shots/pelican-renderer.js';

defineCover({
  style: evolutionArena(),
  draw(k) {
    const { w, h } = k.size;
    k.text('cover-eyebrow', 'SVG CODING BENCHMARK · 2024 – 2026', {
      x: w / 2, y: h * 0.17, size: Math.round(h * 0.025), role: 'seal', align: 'center', color: '#2dd4bf',
    });
    k.text('cover-title', '36 Seconds · 3 Labs · 6 Eras', {
      x: w / 2, y: h * 0.28, size: Math.round(h * 0.078), role: 'title', weight: 700, align: 'center', color: '#f4f7fc',
    });
    k.text('cover-sub', 'OpenAI · Anthropic · Google — Pelican on a Bicycle', {
      x: w / 2, y: h * 0.38, size: Math.round(h * 0.032), role: 'label', weight: 500, align: 'center', color: '#cbd5e1',
    });
    k.raw((ctx) => {
      const box = { x: w * 0.22, y: h * 0.44, w: w * 0.56, h: h * 0.48 };
      ctx.save();
      ctx.globalAlpha = 0.88;
      drawColdOpenBlueprint(ctx, box, 1, 2.2);
      ctx.restore();
    }, { z: 1 });
  },
});
