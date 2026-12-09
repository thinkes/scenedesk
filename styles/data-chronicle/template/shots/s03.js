import { SERIES } from './series.js';

export function draw(f) {
  f.kit.bumpChart({
    data: SERIES,
    p: f.p,
    maxRank: 6,
    title: '25-Year Rank Trajectories',
    subtitle: 'Rise and fall across every milestone year',
    insight: 'Fast movers reshaped the entire top table',
  });
}
