// Cover for 1978-2025 China Provincial GDP Chronicle: centered dark fintech cinema cover with decorative glowing bars.
import { defineCover } from '/@scenedesk/engine/runtime/cover.js';
import { dataChronicle } from '/@scenedesk/styles/data-chronicle/engine/index.js';

defineCover({
  style: dataChronicle(),
  draw(k) {
    const { w, h } = k.size;
    // Decorative low-key glowing bar silhouettes behind title band (centered & high-contrast safe)
    k.raw((ctx) => {
      const bars = [
        { y: 0.14, len: 0.72, col: '#fb7185' },
        { y: 0.21, len: 0.68, col: '#38bdf8' },
        { y: 0.76, len: 0.56, col: '#38bdf8' },
        { y: 0.83, len: 0.44, col: '#34d399' },
      ];
      ctx.save();
      ctx.globalAlpha = 0.2;
      for (const b of bars) {
        const bw = w * b.len;
        const bx = (w - bw) / 2;
        const by = h * b.y;
        const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        g.addColorStop(0, 'rgba(5, 10, 20, 0)');
        g.addColorStop(0.5, b.col);
        g.addColorStop(1, 'rgba(5, 10, 20, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(bx, by, bw, Math.round(h * 0.022));
      }
      ctx.restore();
    }, { z: 1 });

    k.text('cover-eyebrow', '1978 – 2025 · 数据编年史', {
      x: w / 2, y: h * 0.33, size: Math.round(h * 0.032), role: 'label', weight: 600, align: 'center', color: '#38bdf8',
    });
    k.text('cover-title', '中国各省 GDP 47 年风云录', {
      x: w / 2, y: h * 0.49, size: Math.round(h * 0.082), role: 'title', weight: 700, align: 'center', color: '#f3f7fd',
    });
    k.text('cover-sub', '381 倍扩张 · 15 省市排名变迁全记录', {
      x: w / 2, y: h * 0.64, size: Math.round(h * 0.036), role: 'label', weight: 500, align: 'center', color: '#cbd5e1',
    });
  },
});
