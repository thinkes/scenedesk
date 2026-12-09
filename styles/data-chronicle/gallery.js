// Gallery preview art for data-chronicle: dark fintech contrast hook, 30fps bar chart race, and rank ribbons.
import { annotate, request, technique } from '/@scenedesk/library/gallery/parts.js';

export const SUBJECT = { x: 0.48, y: 0.54 };

const DEMO_DATA = {
  title: 'Top Regions Index · 2000 – 2025',
  subtitle: 'Sample time-series data chronicle',
  unit: 'B',
  totalLabel: 'Total',
  source: 'Sample synthetic series',
  years: [2000, 2005, 2010, 2015, 2020, 2025],
  legend: [
    { label: 'South', color: '#fb7185' },
    { label: 'East', color: '#38bdf8' },
    { label: 'Central', color: '#34d399' },
    { label: 'North', color: '#a78bfa' },
  ],
  milestones: [
    { year: 2010, text: 'Global inflection point' },
    { year: 2020, text: 'Lead overtake' },
  ],
  entities: [
    { id: 'a', name: 'Region A', color: '#fb7185', values: [120, 260, 540, 880, 1290, 1680] },
    { id: 'b', name: 'Region B', color: '#38bdf8', values: [165, 310, 560, 850, 1210, 1610] },
    { id: 'c', name: 'Region C', color: '#38bdf8', values: [180, 285, 450, 680, 910, 1180] },
    { id: 'd', name: 'Region D', color: '#34d399', values: [95, 190, 360, 590, 840, 1090] },
    { id: 'e', name: 'Region E', color: '#a78bfa', values: [140, 220, 340, 480, 610, 790] },
    { id: 'f', name: 'Region F', color: '#34d399', values: [80, 145, 260, 410, 570, 740] },
  ],
};

export function draw(f) {
  const k = f.kit;
  const r = request(import.meta.url);
  const { w, h } = k.size;

  if (technique(f, k, r, (ff, b) => {
    ff.kit.raw((ctx) => {
      const bars = [0.88, 0.76, 0.62, 0.45];
      const cols = ['#fb7185', '#38bdf8', '#34d399', '#a78bfa'];
      const bh = b.h * 0.14;
      bars.forEach((v, i) => {
        ctx.fillStyle = cols[i];
        ctx.fillRect(b.x + b.w * 0.1, b.y + b.h * (0.16 + i * 0.2), b.w * 0.78 * v, bh);
      });
    });
  })) return;

  if (r.scene === 'a') {
    k.dataHook({
      p: 1,
      eyebrow: 'DATA CHRONICLE · 2000 – 2025',
      line1: 'Who led in 2000?',
      line2: '25 Years of Shifts',
      stats: [
        { label: '2000 Leader', value: '180 B', accent: '#38bdf8' },
        { label: '2025 Leader', value: '1,680 B', accent: '#fb7185' },
        { label: 'Expansion', value: '9.3x', accent: '#fbbf24' },
      ],
      footer: 'Source: Demo dataset',
    });
  } else if (r.scene === 'b') {
    k.bumpChart({
      data: DEMO_DATA,
      p: 0.92,
      maxRank: 6,
      title: '25-Year Rank Trajectories',
      subtitle: 'From opening leader to closing finish',
      insight: 'South & East accelerated past early leaders',
    });
  } else {
    const year = k.series.pacedYear(f.between(r.from, r.to), 2000, 2025, { milestones: DEMO_DATA.milestones });
    k.barRace({ data: DEMO_DATA, year, topN: 6, lang: 'en' });
  }
  annotate(f, k, r, { x: w * 0.48, y: h * 0.54 }, h * 0.22);
}
