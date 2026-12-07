// Library items in a film (§6.15): presets for transitions, camera, light and atmosphere, and shot recipes.
// Pure helpers shared by the page and Node, and usePreset() for film.js, which loads an item through the film
// server's /@lib/ route (the film's own library/, then the user's, then the repository's).
//
//   const establish = await usePreset('camera', 'establish-push', { push: 0.1 }, presetContext({ from: 'l01', to: 'l02', size }));
//   defineFilm({ shots: [{ id: 's01', from: 'l01', camera: establish, … }] })
//
// A preset's index.js exports apply(params, ctx). ctx: { from, to, dur, size: { w, h }, subject: { x, y }, at(dt) }:
// from and to are the anchors the part runs between, dur its length in seconds when known, and at(dt) an anchor
// dt seconds after `from`.
const OFFSET = /([+-])(\d+(?:\.\d+)?|\.\d+)$/;

/** An anchor dt seconds after `anchor` (a number, or an anchor string with or without an offset). */
export function offsetAnchor(anchor, dt) {
  if (dt === 0) return anchor;
  if (typeof anchor === 'number') return Math.round((anchor + dt) * 1e6) / 1e6;
  const m = OFFSET.exec(anchor);
  // "intro-2" may be a line called intro-2: only a number after the sign that the anchor ends with is an offset
  const base = m ? anchor.slice(0, m.index) : anchor;
  const before = m ? (m[1] === '-' ? -1 : 1) * Number(m[2]) : 0;
  const total = Math.round((before + dt) * 1e6) / 1e6;
  return total === 0 ? base : `${base}${total > 0 ? '+' : '-'}${Math.abs(total)}`;
}

/**
 * The context a preset is applied in.
 * @param {{ from: string | number, to?: string | number, dur?: number, size?: { w: number, h: number }, subject?: { x: number, y: number } }} o
 */
export function presetContext({ from = 'film.start', to, dur, size = { w: 1920, h: 1080 }, subject } = {}) {
  return {
    from, to: to ?? offsetAnchor(from, dur ?? 4), dur: dur ?? null, size,
    subject: subject ?? { x: size.w / 2, y: size.h / 2 },
    at: (dt) => offsetAnchor(from, dt),
  };
}

/** The item's parameters, the defaults filled in, each checked against its range and options. */
export function withDefaults(item, params = {}) {
  const out = {};
  for (const [name, spec] of Object.entries(item.params ?? {})) {
    const v = params[name] === undefined ? spec.default : params[name];
    if (spec.type === 'number') {
      if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`${item.id}: ${name} must be a number`);
      if ((spec.min !== undefined && v < spec.min) || (spec.max !== undefined && v > spec.max)) throw new Error(`${item.id}: ${name} must be from ${spec.min} to ${spec.max}, not ${v}`);
    }
    if (spec.options && !spec.options.includes(v)) throw new Error(`${item.id}: ${name} must be one of ${spec.options.join(', ')}, not ${v}`);
    out[name] = v;
  }
  for (const name of Object.keys(params)) if (!(name in out)) throw new Error(`${item.id} has no parameter '${name}'; it has ${Object.keys(item.params ?? {}).join(', ') || 'none'}`);
  return out;
}

/** In film.js: load a library item through the film server and apply it. */
export async function usePreset(kind, id, params = {}, ctx = presetContext()) {
  const base = `/@lib/${kind}/${id}/`;
  const res = await fetch(`${base}item.json`);
  if (!res.ok) throw new Error(`there is no ${kind} '${id}' in the film's, the user's or the scenedesk library`);
  const item = await res.json();
  const mod = await import(`${base}index.js`);
  return mod.apply(withDefaults(item, params), ctx);
}
