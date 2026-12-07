export function draw(f) {
  const k = f.kit;
  k.clipping({ key: 's1-cl', kicker: 'BRIEF', headline: 'The Hidden Shift', body: 'Measured across five years of public records.', source: 'Data Desk', p: f.between(0.15, 1.0) });
  k.chart({ key: 's1-ch', title: 'Growth Trend', unit: '%', p: f.between(0.4, 1.4) });
}
