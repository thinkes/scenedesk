// A StyleKit that records what is drawn instead of drawing it, for testing techniques without a browser.
export const TOKENS = { ink: '#1b1a17', ink2: '#3b3832', paper: '#efe8da', accent: '#b8312f', seal: '#b8312f' };

/** A recording kit: calls[] holds { method, args } for every call. */
export function mockKit({ w = 1920, h = 1080 } = {}) {
  const calls = [];
  const rec = (method) => (...args) => {
    calls.push({ method, args });
    if (method === 'asset') return { x: 0, y: 0, w: 10, h: 10 };
    return undefined;
  };
  const kit = {
    calls,
    size: { w, h },
    safe: { x: w * 0.05, y: h * 0.05, w: w * 0.9, h: h * 0.9 },
    tokens: TOKENS,
    camera: { state: { x: 0, y: 0, push: 0 } },
    light: {},
  };
  for (const m of ['stroke', 'text', 'asset', 'mark', 'wash', 'path', 'raw', 'cue']) kit[m] = rec(m);
  kit.measure = () => ({ w: 100, h: 40 });
  return kit;
}

/** A frame for a technique: keyed random that is deterministic, and a clock. */
export function mockFrame(kit, { lt = 10, seed = 1 } = {}) {
  let h = 2166136261 ^ seed;
  const rand = (...keys) => {
    let x = h;
    for (const ch of keys.join('\0')) x = Math.imul(x ^ ch.charCodeAt(0), 16777619);
    return ((x >>> 0) % 100000) / 100000;
  };
  h >>>= 0;
  return { kit, lt, t: lt, p: 1, size: kit.size, rand, at: (s) => (typeof s === 'number' ? s : 0), between: () => 1 };
}

/** Record one technique call: fn(kit, f, opts). */
export function record(fn, opts, { lt = 10 } = {}) {
  const kit = mockKit();
  fn(kit, mockFrame(kit, { lt }), opts);
  return kit.calls;
}

/** How many items, accents and texts a recording drew. Items are dots and assets. */
export function summary(calls) {
  const out = { asset: 0, accent: 0, text: 0 };
  for (const { method, args } of calls) {
    const opts = method === 'mark' || method === 'asset' || method === 'text' ? args[args.length - 1] : args[0];
    if ((method === 'mark' && args[0] === 'dot') || method === 'asset') out.asset++;
    if (method === 'text') out.text++;
    if (opts?.color === TOKENS.accent) out.accent++;
  }
  return out;
}

/** Calls that put something visible on the paper: a progress or p above 0, or none given. */
export function drawCount(calls) {
  return calls.filter(({ args }) => {
    const opts = args[args.length - 1] ?? {};
    const v = opts.progress ?? opts.p;
    return v === undefined || v > 0;
  }).length;
}
