export function apply(p) {
  return {
    shots: [
      {
        role: 'contrast-hook',
        size: 'wide',
        angle: 'eye',
        dur: 3.6,
        camera: { preset: 'hold-breathe', params: { push: 0.008 } },
        light: { preset: 'day', params: {} },
        note: '3.6 s immediate contrast hook (kit.dataHook) framing the start-vs-end surprise',
      },
      {
        role: 'live-data-race',
        size: 'wide',
        angle: 'eye',
        dur: p.raceSeconds,
        transition: { preset: 'data-wipe', params: { dur: 0.55, means: 'chapter' } },
        camera: { preset: 'hold-breathe', params: { push: 0.005 } },
        light: { preset: 'day', params: {} },
        note: '60 fps PCHIP spline bar chart race (kit.barRace) with sub-pixel rank gliding, tabular numerals and acoustic glockenspiel chimes',
      },
      {
        role: 'rank-ribbon-recap',
        size: 'wide',
        angle: 'eye',
        dur: 7.2,
        transition: { preset: 'data-wipe', params: { dur: 0.55, means: 'contrast' } },
        camera: { preset: 'hold-breathe', params: { push: 0.005 } },
        light: { preset: 'day', params: {} },
        note: '7.2 s animated bump-chart trajectory recap (kit.bumpChart) holding the closing insight and authoritative source',
      },
    ],
    sound: ['pack:cine-sub-whoosh', 'pack:cine-step-chime'],
    music: { world: 'chrono-pulse', mood: 'bright' },
  };
}
