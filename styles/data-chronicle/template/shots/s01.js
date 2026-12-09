export function draw(f) {
  f.kit.dataHook({
    p: f.p,
    eyebrow: 'DATA CHRONICLE · 2000 – 2025',
    line1: 'Who held #1 in 2000?',
    line2: '25 Years of Shifts',
    stats: [
      { label: '2000 Total', value: '780 B', accent: '#38bdf8' },
      { label: '2025 Total', value: '7,090 B', accent: '#fb7185' },
      { label: 'Expansion', value: '9.1x', accent: '#fbbf24' },
    ],
    footer: 'Replace shots/series.js with your verified time-series data',
  });
}
