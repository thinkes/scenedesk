// Shared 30-shot visual plan for Four Seasons (100 BPM, 10 exact bars = 24.00 s, 30/30 unique living plates).
const SPRING = { key: 'word-spring', text: 'Spring', size: 0.08, y: 0.31, tracking: 0.045 };
const SUMMER = { key: 'word-summer', text: 'Summer', size: 0.08, y: 0.31, tracking: 0.045 };
const AUTUMN = { key: 'word-autumn', text: 'Autumn', size: 0.08, y: 0.31, tracking: 0.045 };
const WINTER = { key: 'word-winter', text: 'Winter', size: 0.08, y: 0.31, tracking: 0.045 };
const FINAL = { mode: 'horizon', key: 'word-final', text: 'Four Seasons.', polarity: 'dark', size: 0.082, y: 0.69, tracking: 0.08, lift: 0.28 };

export const PLAN = [
  // Act I — Dawn Stillness (Bar 1: 0.00 -> 2.40 s)
  { id: 's01', from: 0.0, to: 2.4, scene: 'dawn', plate: 'p01-dawn-mist', scaleFrom: 1.02, scaleTo: 1.07, panYFrom: 0.008, panYTo: -0.006, glow: { glow: 0.12, motes: 10, color: '236, 244, 255' } },

  // Act II — Spring (Bars 2-3: 2.40 -> 7.20 s, 4 x 2 beats = 1.20 s)
  { id: 's02', from: 2.4, to: 3.6, scene: 'spring', plate: 'p02-cherry-sky', scaleFrom: 1.03, scaleTo: 1.07, panXFrom: -0.01, panXTo: 0.01, skyScrim: { color: '#0d1b2a', alpha: 0.2, stop: 0.6 }, title: { ...SPRING, polarity: 'light', lift: 0.28 }, titleEnter: 0.28 },
  { id: 's03', from: 3.6, to: 4.8, scene: 'spring', plate: 'p03-tea-hills', scaleFrom: 1.03, scaleTo: 1.07, panXFrom: 0.01, panXTo: -0.01, skyScrim: { color: '#f6f2e8', alpha: 0.14, stop: 0.54 }, title: { ...SPRING, polarity: 'dark', lift: 0.16 } },
  { id: 's04', from: 4.8, to: 6.0, scene: 'spring', plate: 'p04-spring-meadow', scaleFrom: 1.07, scaleTo: 1.03, warmLift: 0.1, skyScrim: { color: '#f6f2e8', alpha: 0.12, stop: 0.52 }, title: { ...SPRING, polarity: 'dark', lift: 0.14 } },
  { id: 's05', from: 6.0, to: 7.2, scene: 'spring', plate: 'p05-pink-canopy', scaleFrom: 1.03, scaleTo: 1.08, skyScrim: { color: '#1b0d14', alpha: 0.34, stop: 0.68 }, title: { ...SPRING, polarity: 'light', lift: 0.36 } },

  // Act IIIa — Summer (Bar 4: 7.20 -> 9.60 s, 4 x 1 beat = 0.60 s)
  { id: 's06', from: 7.2, to: 7.8, scene: 'summer', plate: 'p06-sunflowers', scaleFrom: 1.03, scaleTo: 1.06, skyScrim: { color: '#f6f2e8', alpha: 0.16, stop: 0.54 }, title: { ...SUMMER, polarity: 'dark', lift: 0.18 }, titleEnter: 0.25 },
  { id: 's07', from: 7.8, to: 8.4, scene: 'summer', plate: 'p07-ocean-wave', scaleFrom: 1.03, scaleTo: 1.07, skyScrim: { color: '#081b1e', alpha: 0.18, stop: 0.6 }, title: { ...SUMMER, polarity: 'light', lift: 0.16 } },
  { id: 's08', from: 8.4, to: 9.0, scene: 'summer', plate: 'p08-alpine-lake', scaleFrom: 1.07, scaleTo: 1.03, skyScrim: { color: '#11161c', alpha: 0.36, stop: 0.64 }, title: { ...SUMMER, polarity: 'light', lift: 0.32 } },
  { id: 's09', from: 9.0, to: 9.6, scene: 'summer', plate: 'p09-ocean-sunset', scaleFrom: 1.03, scaleTo: 1.06, warmLift: 0.08, title: { ...SUMMER, polarity: 'dark', lift: 0.12 } },

  // Act IIIb — Autumn (Bar 5: 9.60 -> 12.00 s, 4 x 1 beat = 0.60 s)
  { id: 's10', from: 9.6, to: 10.2, scene: 'autumn', plate: 'p10-autumn-aerial', scaleFrom: 1.03, scaleTo: 1.07, skyScrim: { color: '#16120e', alpha: 0.36, stop: 0.68 }, title: { ...AUTUMN, polarity: 'light', lift: 0.34 }, titleEnter: 0.25 },
  { id: 's11', from: 10.2, to: 10.8, scene: 'autumn', plate: 'p11-red-maple', scaleFrom: 1.03, scaleTo: 1.07, skyScrim: { color: '#160b0a', alpha: 0.24, stop: 0.64 }, title: { ...AUTUMN, polarity: 'light', lift: 0.28 } },
  { id: 's12', from: 10.8, to: 11.4, scene: 'autumn', plate: 'p12-autumn-road', scaleFrom: 1.02, scaleTo: 1.07, skyScrim: { color: '#18120e', alpha: 0.28, stop: 0.62 }, title: { ...AUTUMN, polarity: 'light', lift: 0.28 } },
  { id: 's13', from: 11.4, to: 12.0, scene: 'autumn', plate: 'p13-autumn-lake', scaleFrom: 1.06, scaleTo: 1.02, skyScrim: { color: '#101412', alpha: 0.2, stop: 0.58 }, title: { ...AUTUMN, polarity: 'light', lift: 0.24 } },

  // Act IIIc — Winter (Bar 6: 12.00 -> 14.40 s, 4 x 1 beat = 0.60 s)
  { id: 's14', from: 12.0, to: 12.6, scene: 'winter', plate: 'p14-winter-pines', scaleFrom: 1.03, scaleTo: 1.07, skyScrim: { color: '#f6f2e8', alpha: 0.2, stop: 0.58 }, title: { ...WINTER, polarity: 'dark', lift: 0.18 }, titleEnter: 0.25 },
  { id: 's15', from: 12.6, to: 13.2, scene: 'winter', plate: 'p15-alpenglow-peak', scaleFrom: 1.07, scaleTo: 1.03, title: { ...WINTER, polarity: 'dark', lift: 0.1 } },
  { id: 's16', from: 13.2, to: 13.8, scene: 'winter', plate: 'p16-winter-tea', scaleFrom: 1.03, scaleTo: 1.06, skyScrim: { color: '#0f1318', alpha: 0.26, stop: 0.62 }, title: { ...WINTER, polarity: 'light', lift: 0.26 } },
  { id: 's17', from: 13.8, to: 14.4, scene: 'winter', plate: 'p17-mirror-lake', scaleFrom: 1.02, scaleTo: 1.06, skyScrim: { color: '#f6f2e8', alpha: 0.14, stop: 0.54 }, title: { ...WINTER, polarity: 'dark', lift: 0.14 } },

  // Act IIId — Second Cycle Rising (Bar 7: 14.40 -> 16.80 s, 4 x 1 beat = 0.60 s, visual breath as 4s riser begins)
  { id: 's18', from: 14.4, to: 15.0, scene: 'cycle', plate: 'p18-mist-slope', scaleFrom: 1.03, scaleTo: 1.07 },
  { id: 's19', from: 15.0, to: 15.6, scene: 'cycle', plate: 'p19-summer-surf', scaleFrom: 1.03, scaleTo: 1.07 },
  { id: 's20', from: 15.6, to: 16.2, scene: 'cycle', plate: 'p20-autumn-fire', scaleFrom: 1.03, scaleTo: 1.08, warmLift: 0.14 },
  { id: 's21', from: 16.2, to: 16.8, scene: 'cycle', plate: 'p21-winter-moon', scaleFrom: 1.06, scaleTo: 1.02 },

  // Act IV — Climax Kaleidoscope (Bar 8: 16.80 -> 19.20 s, 8 x half-beat = 0.30 s, all 8 fresh unseen plates)
  { id: 's22', from: 16.8, to: 17.1, scene: 'climax', plate: 'p22-white-blossom', scaleFrom: 1.04, scaleTo: 1.08, ease: 'linear' },
  { id: 's23', from: 17.1, to: 17.4, scene: 'climax', plate: 'p23-ocean-ripple', scaleFrom: 1.04, scaleTo: 1.08, ease: 'linear' },
  { id: 's24', from: 17.4, to: 17.7, scene: 'climax', plate: 'p24-gold-canopy', scaleFrom: 1.04, scaleTo: 1.08, ease: 'linear' },
  { id: 's25', from: 17.7, to: 18.0, scene: 'climax', plate: 'p25-tirol-peaks', scaleFrom: 1.08, scaleTo: 1.04, ease: 'linear' },
  { id: 's26', from: 18.0, to: 18.3, scene: 'climax', plate: 'p26-meadow-bloom', scaleFrom: 1.04, scaleTo: 1.08, ease: 'linear' },
  { id: 's27', from: 18.3, to: 18.6, scene: 'climax', plate: 'p27-golden-dune', scaleFrom: 1.04, scaleTo: 1.08, ease: 'linear' },
  { id: 's28', from: 18.6, to: 18.9, scene: 'climax', plate: 'p28-mountain-pass', scaleFrom: 1.04, scaleTo: 1.08, ease: 'linear' },
  { id: 's29', from: 18.9, to: 19.2, scene: 'climax', plate: 'p29-cloud-valley', scaleFrom: 1.04, scaleTo: 1.09, ease: 'linear' },

  // Act V — Release Finale (Bars 9-10: 19.20 -> 24.00 s, graphic match-cut from rolling fog into Himalayan sunrise)
  {
    id: 's30',
    from: 19.2,
    to: 24.0,
    scene: 'release',
    plate: 'p30-summit-dawn',
    scaleFrom: 1.01,
    scaleTo: 1.05,
    panYFrom: 0.008,
    panYTo: -0.005,
    glow: { glow: 0.14, motes: 8, y: 0.45, color: '255, 240, 206' },
    title: FINAL,
    titleEnter: 0.22,
    transition: { kind: 'light-bloom', dur: 0.55, means: 'chapter', why: 'release double-time four-season crescendo into serene Himalayan sunrise above clouds' },
  },
];

export const PLAN_BY_ID = Object.fromEntries(PLAN.map((s) => [s.id, s]));
