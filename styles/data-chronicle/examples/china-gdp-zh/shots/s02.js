// Act II (3.2 - 27.2 s): 60 fps Liquid-Silk Horizontal Bar Chart Race with PCHIP spline & sub-pixel rank gliding.
import { CHINA_GDP } from './series.js';

export function draw(f) {
  const startYear = CHINA_GDP.years[0];
  const endYear = CHINA_GDP.years[CHINA_GDP.years.length - 1];
  const year = f.kit.series.pacedYear(f.p, startYear, endYear, {
    startHold: 0.015,
    endHold: 0.045,
  });
  f.kit.barRace({
    data: CHINA_GDP,
    year,
    topN: 10,
    lang: 'zh',
    rankWindow: 0.34,
  });
}
