import { SERIES } from './series.js';

export function draw(f) {
  const startYear = SERIES.years[0];
  const endYear = SERIES.years[SERIES.years.length - 1];
  const year = f.kit.series.pacedYear(f.p, startYear, endYear, {
    startHold: 0.05,
    endHold: 0.14,
    milestones: SERIES.milestones,
  });
  f.kit.barRace({ data: SERIES, year, topN: 6, lang: 'en' });
}
