// Sound pack v1, the part made in code: every sound here is synthesised by audio/foley-synth.mjs or arranged
// from those sounds by audio/arrange.mjs, so the pack can be rebuilt anywhere, offline, byte for byte, and is
// CC0. `scenedesk library build-sounds --synth` builds it into <user data>/sounds-packs/scenedesk-v1/, where
// `pack:<id>` finds it. Recordings (the owner's session) and CC0 instrument samples join it through
// `scenedesk library build-sounds <folder> --list <list.json>`; see docs/library.md.
const own = { licence: 'CC0-1.0', source: 'synth', author: 'scenedesk contributors' };
const s = (id, category, layer, kind, opts, extra = {}) => ({ id, category, layer, synth: { kind, opts }, ...own, ...extra });
const drums = { low: { kind: 'drum', opts: { pitch: -5 } }, high: { kind: 'drum', opts: { pitch: 4 } } };

export const SYNTH_PACK = [
  // paper-world foley
  s('paper-rustle', 'paper-foley', 'foley', 'paper', {}, { tags: ['paper', 'page', 'rustle'], styles: ['ink-wash', 'any'] }),
  s('brush-stroke', 'paper-foley', 'foley', 'brush', {}, { tags: ['brush', 'stroke', 'swoosh'] }),
  s('seal-press', 'paper-foley', 'accent', 'seal', {}, { tags: ['seal', 'stamp', 'chop'] }),
  s('ink-drop', 'paper-foley', 'foley', 'ink', {}, { tags: ['ink', 'drop', 'drip'] }),
  s('ink-dab', 'paper-foley', 'foley', 'tap', {}, { tags: ['dab', 'tap', 'count', 'dot'] }),
  // transitions
  s('air-swell', 'transitions', 'transition', 'air', {}, { tags: ['air', 'swell', 'whoosh', 'mist'] }),
  // ambience and beds
  s('room-tone', 'ambience', 'bed', 'room', {}, { tags: ['room', 'tone', 'silence', 'interior'] }),
  s('wind-bed', 'nature-weather', 'bed', 'wind', {}, { tags: ['wind', 'snow', 'open', 'mountain'] }),
  s('rain-bed', 'nature-weather', 'bed', 'rain', {}, { tags: ['rain', 'storm', 'weather'] }),
  s('radio-static', 'machines-tech', 'bed', 'static', {}, { tags: ['radio', 'static', 'noise'] }),
  s('thunder', 'nature-weather', 'sting', 'thunder', {}, { tags: ['thunder', 'storm', 'lightning'] }),
  // the body
  s('heartbeat-calm', 'body', 'accent', 'heartbeat', { bpm: 60, seconds: 6 }, { tags: ['heart', 'calm', 'body'] }),
  s('heartbeat-fast', 'body', 'accent', 'heartbeat', { bpm: 120, seconds: 6 }, { tags: ['heart', 'fear', 'tension', 'body'] }),
  s('heartbeat-slowing', 'body', 'accent', 'heartbeat', { bpm: 110, to: 45, seconds: 8 }, { tags: ['heart', 'slowing', 'death', 'calm'] }),
  // water and science
  s('bubble-small', 'water-science', 'foley', 'bubble', { size: 0.6 }, { tags: ['bubble', 'water', 'lab'] }),
  s('bubble-large', 'water-science', 'foley', 'bubble', { size: 1.6 }, { tags: ['bubble', 'water', 'deep'] }),
  s('bubbles-run', 'water-science', 'foley', 'bubble', { size: 0.8, count: 6 }, { tags: ['bubbles', 'water', 'boil', 'lab'] }),
  s('beep-pip', 'machines-tech', 'accent', 'beep', { hz: 1000 }, { tags: ['beep', 'pip', 'machine', 'signal'] }),
  // animals
  s('bird-call', 'animals', 'accent', 'bird', {}, { tags: ['bird', 'song', 'morning', 'garden'] }),
  s('hooves-gallop', 'animals', 'foley', 'hooves', { gait: 'gallop', seconds: 4 }, { tags: ['horse', 'gallop', 'hooves', 'ride', 'war'] }),
  s('hooves-trot', 'animals', 'foley', 'hooves', { gait: 'trot', seconds: 4 }, { tags: ['horse', 'trot', 'hooves'] }),
  s('hooves-walk', 'animals', 'foley', 'hooves', { gait: 'walk', seconds: 4 }, { tags: ['horse', 'walk', 'hooves'] }),
  // war and ancient times
  s('frame-drum-hit', 'war-ancient', 'accent', 'drum', {}, { tags: ['drum', 'hit', 'ancient'] }),
  { id: 'war-drums-slow', category: 'war-ancient', layer: 'accent', tags: ['war', 'drums', 'march', 'ancient'], arrange: { samples: drums, spec: { bpm: 70, beats: 8, hits: [{ at: 0, sample: 'low', every: 2 }, { at: 1, sample: 'low', every: 2, velocity: 0.6 }, { at: 1.5, sample: 'high', every: 4, velocity: 0.45 }] } }, ...own },
  { id: 'war-drums-fast', category: 'war-ancient', layer: 'accent', tags: ['war', 'drums', 'charge', 'battle'], arrange: { samples: drums, spec: { bpm: 132, beats: 16, hits: [{ at: 0, sample: 'low', every: 1, velocity: 0.75 }, { at: 0, sample: 'low', every: 4, velocity: 0.4 }, { at: 0.5, sample: 'high', every: 1, velocity: 0.45 }] } }, ...own },
  { id: 'drum-roll', category: 'war-ancient', layer: 'sting', tags: ['drum', 'roll', 'reveal', 'tension'], arrange: { samples: drums, spec: { bpm: 120, beats: 8, tail: 2, hits: [{ at: 0, sample: 'high', every: 0.125, until: 7.5, velocity: 0.35, humanize: 0.004 }, { at: 7.5, sample: 'low', velocity: 1 }] } }, ...own },
  // stings
  s('gong-strike', 'stings', 'sting', 'gong', {}, { tags: ['gong', 'temple', 'court', 'announce'] }),
  s('gong-deep', 'stings', 'sting', 'gong', { pitch: -5 }, { tags: ['gong', 'deep', 'doom', 'emperor'] }),
  s('temple-bell', 'stings', 'accent', 'bell', {}, { tags: ['bell', 'temple', 'reveal'] }),
  // money and numbers
  s('coin-drop', 'money-numbers', 'foley', 'coin', {}, { tags: ['coin', 'money', 'price'] }),
  s('abacus-beads', 'money-numbers', 'foley', 'abacus', { beads: 4 }, { tags: ['abacus', 'count', 'trade'] }),
  s('clock-tick', 'money-numbers', 'accent', 'tick', { bpm: 60, seconds: 6 }, { tags: ['clock', 'time', 'tick', 'waiting'] }),
  // comic (not for ink-wash: its style says no comic sounds)
  s('boing', 'comic', 'comic', 'boing', {}, { tags: ['spring', 'comic', 'bounce'], styles: ['any'] }),
];
