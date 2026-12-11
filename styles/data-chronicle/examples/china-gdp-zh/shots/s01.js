// Act I (0.0 - 3.2 s): Living 3-second contrast hook with continuous smooth count-up stat cards.
export function draw(f) {
  f.kit.dataHook({
    p: f.p,
    eyebrow: '数据编年史 · 1978 – 2025 · 47 年全景',
    line1: '1978 年省级 GDP 第一名',
    line2: '既不是广东，也不是江苏',
    stats: [
      { label: '1978 全国 GDP', value: '3,685 亿', countFrom: 1200, countTo: 3685, decimals: 0, suffix: ' 亿', accent: '#38bdf8' },
      { label: '2025 全国 GDP', value: '140.2 万亿', countFrom: 42.0, countTo: 140.2, decimals: 1, suffix: ' 万亿', accent: '#fb7185' },
      { label: '47 年名义扩张', value: '约 380 倍', countFrom: 100, countTo: 380, decimals: 0, prefix: '约 ', suffix: ' 倍', accent: '#fbbf24' },
    ],
    footer: '数据来源：国家统计局及各省统计公报',
  });
}
