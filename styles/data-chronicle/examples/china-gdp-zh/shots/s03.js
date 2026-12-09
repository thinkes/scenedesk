// Act III (34.8 - 42.0 s): Animated Rank-Trajectory Ribbon Finale across 47 years.
import { CHINA_GDP } from './series.js';

export function draw(f) {
  f.kit.bumpChart({
    data: CHINA_GDP,
    p: f.p,
    maxRank: 15,
    focusIds: ['gd', 'js', 'sd', 'zj', 'sc', 'fj', 'sh', 'ln'],
    title: '47 年经济版图变迁全景（1978 – 2025）',
    subtitle: '8 个代表省份排位轨迹 · 绿色为跃升 · 红色为回落',
    insight: '47 年重心南移：浙闽跃升 7–8 位，粤苏破 14 万亿，山东破 10 万亿',
    source: '注：1997 年前四川含重庆 · 数据来源：国家统计局及各省统计公报',
  });
}
