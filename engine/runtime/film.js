// The film contract (§6.7): defineFilm() turns a film's definition into window.film, which the renderer, the
// preview and the checks drive.
//
//   window.film = {
//     duration, fps, size,      known once `ready` resolves
//     ready,                    fonts, images, timeline, shot modules and the style are loaded; frame 0 is drawn
//     render(t),                draws the frame for film time t, synchronously, as a pure function of t
//     shots,                    [{ id, start, end, module, scene, size, angle }]
//     events(),                 sound cues [{ t, type, shot, key? }] in film time
//     texts(t),                 on-screen text boxes [{ id, text, box, role, family, size }] at t
//     inspect(t),               { shot, size, angle, clock, camera, light, assets: [{ name, box, z }] } at t
//     subtitles,                [{ t0, t1, text, line }]
//   }
//
// A film's film.js calls:
//
//   defineFilm({
//     style: inkWash({ … }),
//     shots: [{ id, from, to?, module: './shots/s01.js', scene, size, angle, camera?, light?, time?,
//               atmosphere?, transition?: { kind, dur, means, why } }],   (a hard cut: { kind: 'cut', means?, why? })
//     subtitles?: 'auto' | [{ t0, t1, text }],
//     timeline?: object,        else ./timeline.json
//   })
//
// A shot module exports draw(f) and, if it wants, cues(f). `f` holds the shot's time and its tools:
//   f.t     film time            f.lt   the shot's clock (seconds since the shot began, keyed time applied)
//   f.dur   the clock at the end f.p    lt / dur, clamped to [0, 1]
//   f.at(anchor)   an anchor in the shot's clock     f.between(a, b, ease?)   0 → 1 as lt goes from a to b
//   f.rand(...keys)   keyed random, named by the shot   f.kit   the style's drawing kit   f.size   the frame
import { resolveAnchor } from './anchors.js';
import { cameraAt } from './camera.js';
import { checkLightKey, flashesOf, lightAt } from './light.js';
import { rand } from './random.js';
import { clockToFilm, shotClock } from './time.js';
import { ease, validateKeys } from './tracks.js';
import { airAt, checkAtmosphere } from './atmosphere.js';
import { fontsLoaded, registerFont } from './text.js';

/** Shot sizes, from far to near. */
export const SIZES = ['wide', 'medium', 'close', 'detail'];
/** Camera angles: eye level is neutral; high makes the subject small; low makes it strong; top reads as a map. */
export const ANGLES = ['eye', 'high', 'low', 'top'];
/** What a transition other than a cut may mean. */
export const MEANINGS = ['time', 'place', 'chapter', 'scale', 'link', 'contrast'];
/** Transition kinds every style draws, with the meanings each may carry. */
export const SHARED_TRANSITIONS = {
  cut: MEANINGS,
  'match-cut': ['link'],
  'zoom-through': ['scale'],
  'foreground-pass': ['place', 'time'],
};

const CARD_SECONDS = { title: 3.2, end: 4.0 };
const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);

async function fetchJson(url, what) {
  let res;
  try {
    res = await fetch(url, { cache: 'no-store' });
  } catch (err) {
    throw new Error(`cannot fetch ${what} (${url}): ${err.message}`);
  }
  if (!res.ok) return undefined;
  try {
    return await res.json();
  } catch {
    throw new Error(`${what} (${url}) is not valid JSON`);
  }
}

// The film's settings as the server resolved them, or what can be read without it.
async function loadEnvironment() {
  // a cover (or any page) may be opened in another of the film's formats: cover.html?preset=9:16
  const askedFormat = new URLSearchParams(globalThis.location?.search ?? '').get('preset');
  const fromServer = await fetchJson(`/@settings${askedFormat ? `?preset=${encodeURIComponent(askedFormat)}` : ''}`, 'the film settings').catch(() => undefined);
  if (fromServer?.size) return fromServer;
  const json = (await fetchJson('./film.json', 'film.json')) ?? {};
  const presets = (await fetchJson('/@scenedesk/engine/presets.json', 'presets.json')) ?? {};
  const preset = presets[json.preset ?? '16:9'] ?? { size: [1920, 1080], safe: {} };
  return {
    film: json,
    settings: {},
    preset: json.preset ?? '16:9',
    size: { w: preset.size[0], h: preset.size[1] },
    safe: preset.safe,
    fps: json.fps ?? 24,
    seed: json.seed ?? 0,
    language: json.language ?? 'en',
    cards: {},
  };
}

// --------------------------------------------------------------------------------------------- checking

function checkShot(shot, styleMeta, timeline) {
  const id = shot.id;
  if (typeof id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(id)) {
    throw new Error(`a shot id must be letters, digits, hyphens and underscores, not ${JSON.stringify(id)}`);
  }
  if (typeof shot.scene !== 'string' || shot.scene === '') {
    throw new Error(`shot ${id}: scene is required (shots of one place share a scene)`);
  }
  if (!SIZES.includes(shot.size)) throw new Error(`shot ${id}: size is required (${SIZES.join(', ')})`);
  if (!ANGLES.includes(shot.angle)) throw new Error(`shot ${id}: angle is required (${ANGLES.join(', ')})`);
  validateKeys(shot.camera, 'camera', id, timeline);
  validateKeys(shot.light, 'light', id, timeline);
  for (const key of shot.light ?? []) checkLightKey(key, id);
  validateKeys(shot.time, 'time', id, timeline);
  for (const air of shot.atmosphere ?? []) checkAtmosphere(air, id, timeline);
  const maxPush = typeof styleMeta?.maxPush === 'number' ? styleMeta.maxPush : null;
  for (const key of shot.camera ?? []) {
    if (key.push !== undefined && !(key.push < 0.9)) throw new Error(`shot ${id}: camera key at '${key.at}' pushes too far (push < 0.9)`);
    if (maxPush !== null && key.push !== undefined && key.push > maxPush + 1e-9) {
      throw new Error(`shot ${id}: camera key at '${key.at}' pushes ${key.push}; this style allows at most ${maxPush} (a ${(1 / (1 - maxPush)).toFixed(2)}× zoom on the subject)`);
    }
  }

  const tr = shot.transition;
  if (tr === undefined || tr === null || tr === 'cut') return;
  if (typeof tr !== 'object' || typeof tr.kind !== 'string') {
    throw new Error(`shot ${id}: transition must be { kind, dur, means, why }`);
  }
  if (tr.kind === 'cut') {
    // A hard cut may say what it means ({ kind: 'cut', means: 'contrast', why }): the eye-trace and framing checks
    // read it. Without a meaning it is the plain cut.
    if (tr.means === undefined) return;
    if (!MEANINGS.includes(tr.means)) throw new Error(`shot ${id}: a cut's means must be one of ${MEANINGS.join(', ')}`);
    if (typeof tr.why !== 'string' || tr.why.trim() === '') throw new Error(`shot ${id}: a cut that means ${tr.means} needs a why: what it tells the viewer`);
    return;
  }
  const allowed = styleMeta?.transitions?.[tr.kind]?.means ?? SHARED_TRANSITIONS[tr.kind];
  if (!allowed) {
    const known = [...Object.keys(styleMeta?.transitions ?? {}), ...Object.keys(SHARED_TRANSITIONS)];
    throw new Error(`shot ${id}: unknown transition '${tr.kind}' in this style (known: ${known.join(', ')})`);
  }
  if (!MEANINGS.includes(tr.means)) {
    throw new Error(`shot ${id}: transition ${tr.kind} needs means, one of ${MEANINGS.join(', ')}`);
  }
  if (!allowed.includes(tr.means)) {
    throw new Error(`shot ${id}: transition ${tr.kind} cannot mean '${tr.means}' in this style (it may mean ${allowed.join(', ')})`);
  }
  if (typeof tr.why !== 'string' || tr.why.trim() === '') {
    throw new Error(`shot ${id}: transition ${tr.kind} needs a why: what it tells the viewer`);
  }
  if (!(typeof tr.dur === 'number' && tr.dur > 0 && tr.dur <= 6)) {
    throw new Error(`shot ${id}: transition ${tr.kind} needs dur, in seconds (more than 0, at most 6)`);
  }
}

// ---------------------------------------------------------------------------------------------- defining

/**
 * Define the film. Sets window.film and returns it.
 * @param {object} def
 */
export function defineFilm(def) {
  const fk = globalThis.__scenedesk ?? { inRender: 0 };
  const film = {
    duration: undefined,
    fps: undefined,
    size: undefined,
    shots: [],
    subtitles: [],
    ready: undefined,
    render,
    events,
    texts,
    inspect,
  };
  let style;
  let timeline;
  let env;
  let shots = []; // resolved shots, in order
  let mode = 'draw';
  let emitted = null; // the event log while events() samples

  // The shot clock and the frame tools for one shot at film time t.
  function frameFor(shot, t) {
    const lt = shotClock(shot.time, shot, t, timeline);
    const dur = shot.clockDuration;
    const at = (spec) => {
      const filmTime = resolveAnchor(spec, timeline);
      return shotClock(shot.time, shot, filmTime, timeline);
    };
    const localOf = (x) => (typeof x === 'number' ? x : at(x));
    return {
      t,
      lt,
      dur,
      p: dur > 0 ? clamp01(lt / dur) : 1,
      shot: shot.id,
      scene: shot.scene,
      size: env.size,
      language: env.language,
      preset: env.preset,
      labels: env.labels ?? {},
      at,
      between(a, b, easeName = 'inOut') {
        const from = localOf(a);
        const to = localOf(b);
        if (to <= from) return lt >= to ? 1 : 0;
        return ease(easeName, (lt - from) / (to - from));
      },
      rand: (...keys) => rand(shot.id, ...keys),
      ease,
      lerp: (a, b, e) => a + (b - a) * e,
      clamp01,
      kit: null, // set by the style before it calls paint()
    };
  }

  // What is drawn at film time t: one shot, or two inside a transition window [cut, cut + dur].
  function drawsAt(t) {
    if (shots.length === 0) return [];
    let i = shots.findIndex((s) => t < s.end);
    if (i < 0) i = shots.length - 1;
    const current = shots[i];
    const tr = current.transition;
    const inWindow = i > 0 && tr && t >= current.start && t < current.start + tr.dur;
    const make = (shot, role, p) => {
      const f = frameFor(shot, t);
      const camera = cameraAt(shot.camera, t, timeline, shot.id);
      const light = lightAt(shot.light, t, timeline, shot.id);
      const view = { size: env.size, camera, pools: light.pools, t };
      const air = shot.atmosphere ? airAt(shot.atmosphere, f.lt, view, shot.id, timeline, shot) : [];
      f.camera = camera;
      f.light = light;
      return {
        shot,
        f,
        role,
        p,
        camera,
        light,
        air,
        transition: role === 'in' ? tr : null,
        paint: () => shot.module.draw(f),
      };
    };
    if (!inWindow) return [make(current, 'only', 1)];
    const p = clamp01((t - current.start) / tr.dur);
    return [make(shots[i - 1], 'out', p), make(current, 'in', p)];
  }

  function emit(type, value, key, shotId) {
    if (emitted) emitted.push({ type, value, key, shot: shotId });
  }

  function render(t) {
    fk.inRender++;
    try {
      style.frame(t, drawsAt(t), { mode, emit });
    } finally {
      fk.inRender--;
    }
  }

  // Render at t with one of the logs on, and return it.
  function withLog(name, t) {
    const log = [];
    const before = fk[name];
    fk[name] = log;
    try {
      render(t);
    } finally {
      fk[name] = before;
    }
    return log;
  }

  function texts(t) {
    return withLog('textLog', t);
  }

  function inspect(t) {
    const draws = drawsAt(t);
    const main = draws.at(-1);
    const assets = withLog('assetLog', t);
    return {
      shot: main?.shot.id,
      size: main?.shot.size,
      angle: main?.shot.angle,
      scene: main?.shot.scene,
      clock: main?.f.lt,
      camera: main && { x: main.camera.x, y: main.camera.y, push: main.camera.push, moving: main.camera.moving, why: main.camera.why, follow: main.camera.follow },
      light: main && { ...main.light },
      transition: main?.transition ? { kind: main.transition.kind, p: main.p } : null,
      assets: assets.map(({ name, box, z, shot }) => ({ name, box, z, shot })),
    };
  }

  // The kit's events found by sampling: a value that rises above 0 between two frames is an event at the
  // moment it did, found by bisection to the millisecond.
  function sampledEvents() {
    const step = 1 / env.fps;
    const frames = Math.round(film.duration * env.fps);
    const sample = (t) => {
      emitted = [];
      render(t);
      const out = emitted;
      emitted = null;
      return out;
    };
    const found = [];
    let previous = new Map();
    mode = 'events';
    try {
      for (let n = 0; n <= frames; n++) {
        const t = Math.min(n * step, film.duration);
        const now = new Map();
        for (const e of sample(t)) now.set(`${e.shot}\0${e.key}`, e);
        for (const [id, e] of now) {
          const before = previous.get(id)?.value ?? 0; // not drawn last frame counts as 0
          if (!(e.value > 0 && before <= 0)) continue;
          found.push(n === 0 ? { t: 0, type: e.type, shot: e.shot, key: e.key } : refine(sample, id, t - step, t, e));
        }
        previous = now;
      }
    } finally {
      mode = 'draw';
      emitted = null;
    }
    return found;
  }

  function refine(sample, id, lo, hi, e) {
    const valueAt = (t) => {
      for (const x of sample(t)) if (`${x.shot}\0${x.key}` === id) return x.value;
      return 0;
    };
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      if (valueAt(mid) > 0) hi = mid;
      else lo = mid;
    }
    return { t: Math.round(hi * 1e4) / 1e4, type: e.type, shot: e.shot, key: e.key };
  }

  function events() {
    const list = [];
    for (const shot of shots) {
      if (typeof shot.module.cues === 'function') {
        const f = frameFor(shot, shot.start);
        for (const cue of shot.module.cues(f) ?? []) {
          const local = typeof cue.at === 'string' ? f.at(cue.at) : cue.t ?? cue.at;
          list.push({ ...cue, t: clockToFilm(shot.time, shot, local, timeline), shot: shot.id });
        }
      }
      if (shot.transition && shot.transition.kind !== 'cut') {
        list.push({ t: shot.start, type: `transition:${shot.transition.kind}`, shot: shot.id, means: shot.transition.means });
      }
      for (const flash of flashesOf(shot.light, timeline)) {
        list.push({ t: flash.t, type: 'lightning', shot: shot.id, gain: flash.gain });
      }
    }
    list.push(...sampledEvents());
    for (const e of list) e.t = Math.round(e.t * 1e4) / 1e4;
    return list.sort((a, b) => a.t - b.t || String(a.type).localeCompare(String(b.type)));
  }

  // ------------------------------------------------------------------------------------------- ready

  async function load() {
    env = await loadEnvironment();
    timeline = def.timeline ?? (await fetchJson('./timeline.json', 'timeline.json'));
    if (!timeline) {
      throw new Error('this film has no timeline.json yet: run `scenedesk timeline <film>` (or `--estimate` for a draft)');
    }
    style = def.style;
    if (!style || typeof style.frame !== 'function') throw new Error('defineFilm needs a style with frame(t, draws)');
    for (const font of env.fonts ?? []) registerFont(font.family, font.url);

    // shots, with the profile's cards around them
    const defs = [...(def.shots ?? [])];
    const cards = env.cards ?? {};
    const cardTimes = timeline.cards ?? {};
    if (cards.title && cardTimes.title) {
      defs.unshift({ id: 'card-title', from: cardTimes.title[0], to: cardTimes.title[1], module: cards.title, scene: 'card-title', size: 'wide', angle: 'eye', card: true });
    }
    if (cards.end && cardTimes.end) {
      defs.push({ id: 'card-end', from: cardTimes.end[0], to: cardTimes.end[1], module: cards.end, scene: 'card-end', size: 'wide', angle: 'eye', card: true });
    }
    if (defs.length === 0) throw new Error('defineFilm needs at least one shot');

    film.duration = timeline.duration;
    film.fps = env.fps;
    film.size = env.size;

    // times: a shot starts at its `from` (or where the last one ended) and ends at its `to` (or where the next
    // one starts, or the end of the film)
    const starts = defs.map((s, i) => (s.from === undefined ? (i === 0 ? 0 : undefined) : resolveAnchor(s.from, timeline)));
    shots = defs.map((s, i) => ({ ...s, start: starts[i] }));
    for (let i = 0; i < shots.length; i++) {
      if (shots[i].start === undefined) shots[i].start = shots[i - 1].end;
      const next = shots[i + 1];
      const nextStart = next && next.from !== undefined ? resolveAnchor(next.from, timeline) : undefined;
      shots[i].end = shots[i].to !== undefined ? resolveAnchor(shots[i].to, timeline) : nextStart ?? (i === shots.length - 1 ? film.duration : undefined);
      if (shots[i].end === undefined) {
        // the next shot has no `from` either: it starts where this one ends, which must then be given
        throw new Error(`shot ${shots[i].id}: give it a 'to' anchor, or give the shot after it a 'from'`);
      }
      if (!(shots[i].end > shots[i].start)) {
        throw new Error(`shot ${shots[i].id}: it ends (${shots[i].end.toFixed(3)} s) before it starts (${shots[i].start.toFixed(3)} s)`);
      }
      if (i > 0 && shots[i].start < shots[i - 1].end - 1e-6) {
        throw new Error(`shot ${shots[i].id} starts before shot ${shots[i - 1].id} ends`);
      }
    }
    if (shots[0].start > 1e-6) throw new Error(`shot ${shots[0].id} starts at ${shots[0].start} s; the first shot starts at 0`);

    // the style first: shots are checked against what its transitions may mean
    await style.init({ ...env, timeline, emit, film });
    const meta = style.meta ?? {};
    const ids = new Set();
    for (const shot of shots) {
      if (ids.has(shot.id)) throw new Error(`two shots are called ${shot.id}`);
      ids.add(shot.id);
      checkShot(shot, meta, timeline);
      if (shot.transition === 'cut') shot.transition = null;
      if (shot.transition && shot.transition.kind === 'cut') {
        const { means, why } = shot.transition;
        shot.cut = means ? { means, why } : null; // a hard cut draws nothing; what it means is kept for the checks
        shot.transition = null;
      }
    }
    if (shots[0].transition) throw new Error(`shot ${shots[0].id}: the first shot has nothing to transition from`);
    for (const shot of shots) {
      if (shot.transition && shot.transition.dur > shot.end - shot.start) {
        throw new Error(`shot ${shot.id}: its ${shot.transition.kind} (${shot.transition.dur} s) is longer than the shot (${(shot.end - shot.start).toFixed(2)} s)`);
      }
    }

    // shot modules
    for (const shot of shots) {
      let mod = shot.module;
      if (typeof mod === 'string') {
        shot.modulePath = mod;
        mod = await import(new URL(mod, document.baseURI).href);
      }
      if (!mod || typeof mod.draw !== 'function') throw new Error(`shot ${shot.id}: its module must export draw(f)`);
      shot.module = mod;
      shot.clockDuration = shotClock(shot.time, shot, shot.end, timeline);
      shot.clockAt = (t) => shotClock(shot.time, shot, t, timeline);
    }

    film.shots = shots.map(({ id, start, end, modulePath, scene, size, angle, transition, cut, atmosphere }) => ({
      id, start, end, module: modulePath ?? `shots/${id}.js`, scene, size, angle, air: (atmosphere ?? []).map((a) => a.kind),
      transition: transition ? { kind: transition.kind, dur: transition.dur, means: transition.means, why: transition.why } : null,
      cut: cut ?? null,
    }));

    // a shot's keys as written, each with its time in the film: what `scenedesk library promote` keeps
    const timed = (keys) => (keys ?? []).map((k) => ({ ...k, t: resolveAnchor(k.at, timeline) }));
    film.keys = (id) => {
      const s = shots.find((shot) => shot.id === id);
      if (!s) throw new Error(`there is no shot '${id}'`);
      return {
        id, start: s.start, end: s.end, camera: timed(s.camera), light: timed(s.light), time: timed(s.time),
        atmosphere: (s.atmosphere ?? []).map((a) => ({ ...a, keys: timed(a.keys) })),
        transition: s.transition ? { ...s.transition } : null,
      };
    };

    if (Array.isArray(def.subtitles)) film.subtitles = def.subtitles;
    else if (def.subtitles === 'auto' || (def.subtitles === undefined && env.subtitles?.cues)) film.subtitles = env.subtitles?.cues ?? [];
    style.subtitles = env.settings?.subtitles?.burnIn ? film.subtitles : [];

    if (style.ready) await style.ready;
    await fontsLoaded();
    if (document.fonts) await document.fonts.ready;
    if (typeof style.afterFonts === 'function') await style.afterFonts();
    render(0);
  }

  film.ready = load();
  globalThis.film = film;
  return film;
}
