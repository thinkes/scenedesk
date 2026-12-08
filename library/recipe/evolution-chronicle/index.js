export function apply(p, ctx) {
  const coldDur = 4.8;
  const arenaDur = Math.max(coldDur, (p.generations - 1) * p.stepSeconds + p.stepSeconds * 1.5);
  return {
    shots: [
      {
        role: 'cold-open-3d',
        size: 'wide',
        angle: 'eye',
        dur: coldDur,
        camera: { preset: 'hold-breathe', params: { push: 0.01 } },
        light: { preset: 'day', params: {} },
        note: '16:9 split-hero 3D blueprint cold open (kit.coldOpen3D); no narration, zero background noise',
      },
      {
        role: 'synchronous-arena',
        size: 'wide',
        angle: 'eye',
        dur: arenaDur,
        transition: { preset: 'portal-zoom', params: { dur: 0.65, means: 'scale' } },
        camera: { preset: 'hold-breathe', params: { push: 0.006 } },
        light: { preset: 'day', params: {} },
        note: `2-to-4-lane clean synchronous arena (kit.timelineBar + kit.arenaLanes) stepping ${p.generations} generations together every ${p.stepSeconds}s`,
      },
    ],
    sound: ['pack:cine-sub-whoosh', 'pack:cine-step-chime'],
    music: { world: 'chrono-pulse', mood: 'bright' },
  };
}
