// The style kit: the only surface shots and techniques draw with (§6.7). A style supplies a painter that knows
// how its marks look; the kit puts every call through the camera at its depth z, records what the checks read
// (texts for reading time and contrast, assets for framing), and reports what can make a sound.
//
// Coordinates are scene units: frame pixels of the film's format at rest. z is the depth, 1 the subject
// plane, larger farther (§6.14). Draw far layers first.
//
//   kit.size, kit.safe          the frame { w, h } and its safe area { x, y, w, h }
//   kit.tokens                  the style's palette
//   kit.camera                  { state, project(z) }, read-only
//   kit.light                   the light state, read-only
//   kit.stroke(points, { width, tone, progress, dry, key, z, color, sound })
//   kit.text(id, str, { x, y, size, role, align, family, z, color, alpha, reveal, p, weight, maxWidth, vertical, flow, rotate })
//     vertical: true writes a CJK column, one character under the next; its `write` reveal then runs down the
//     column (flow 'down'; 'across' otherwise). Several columns are several calls, laid out right to left.
//   kit.asset(name, { x, y, h, w, alpha, reveal, p, key, pose, z, flip, anchor, rotate })
//   kit.mark(kind, { … })       arrow | circle | underline | seal | cross | bracket | dot
//   kit.wash({ x, y, w, h, tone, color, alpha, soft, shape, z })
//   kit.path(points, { fill, stroke, width, closed, tone, color, alpha, z, smooth })
//   kit.cue(type, value, key)   a sound event when value rises above 0
//
// A call with `progress` or `p` below 1 is being drawn; when it starts (rises above 0) the kit reports an
// event the sound layer can follow (§6.14): a stroke's `sound` (default 'brush'), a revealed text 'write', a
// revealed asset 'ink' or 'brush', a seal 'seal' when it touches the paper. A call drawn whole reports none.
import { layerTransform, project } from './camera.js';
import { frameOfClip } from './media.js';
import { drawText, drawTextWritten, measureText, wrapText } from './text.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
/** The line step of vertical writing: CJK characters are square, so a column sits closer than lines of text. */
const VERTICAL_LINE = 1.08;
/** A column of vertical writing: one character per line, spaces dropped. */
const column = (str) => [...String(str).replace(/\s+/gu, '')].join('\n');

/**
 * @param {object} painter the style's drawing functions: target(layer, z), stroke, text?, asset, mark, wash, path,
 *   image(name), haze(z), tokens
 * @param {object} env what the film page knows: size, safe, fontRoles, emit
 */
export function createKit(painter, env) {
  let draw = null;
  let mode = 'draw';
  let calls = 0;
  const size = env.size;
  const safe = {
    x: size.w * (env.safe?.left ?? 0.05),
    y: size.h * (env.safe?.top ?? 0.05),
    w: size.w * (1 - (env.safe?.left ?? 0.05) - (env.safe?.right ?? 0.05)),
    h: size.h * (1 - (env.safe?.top ?? 0.05) - (env.safe?.bottom ?? 0.05)),
  };

  const familyFor = (role, family) => family ?? env.fontRoles?.[role] ?? env.fontRoles?.label ?? 'serif';
  const shotId = () => draw?.shot.id ?? 'shot';
  const emit = (type, value, key) => {
    if (mode === 'events') env.emit?.(type, value, key, shotId());
  };
  // A call given a progress reports it; film.events() finds the moment it rises above 0. A call without one
  // is drawn whole from the start of its shot and makes no sound.
  const report = (type, p, key) => {
    if (p !== undefined) emit(type, p, key);
  };

  // The context for a layer, set to draw scene units at depth z through the camera.
  function at(z = 1, layer = 'ink') {
    const ctx = painter.target(layer, z);
    const m = layerTransform(z, draw.camera, size);
    ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
    return ctx;
  }

  function logAsset(name, ctx, x, y, w, h, z) {
    const log = globalThis.__scenedesk?.assetLog;
    if (!Array.isArray(log)) return;
    const m = ctx.getTransform();
    const xs = [x, x + w].map((px) => m.a * px + m.e);
    const ys = [y, y + h].map((py) => m.d * py + m.f);
    log.push({
      name,
      z,
      shot: shotId(),
      box: { x: Math.min(...xs), y: Math.min(...ys), w: Math.abs(xs[1] - xs[0]), h: Math.abs(ys[1] - ys[0]) },
    });
  }

  const kit = {
    size,
    safe,
    get tokens() {
      return painter.tokens ?? {};
    },
    get fonts() {
      return env.fontRoles ?? {};
    },
    get camera() {
      return { state: draw?.camera, project: (z) => project(z, draw.camera) };
    },
    get light() {
      return draw?.light;
    },
    get mode() {
      return mode;
    },
    get shot() {
      return draw?.shot;
    },

    /** Bind the kit to one draw (a shot at a frame). The style calls this before draw.paint(). */
    bind(d, m = 'draw') {
      draw = d;
      mode = m;
      calls = 0;
      d.f.kit = kit;
    },

    stroke(points, opts = {}) {
      calls++;
      const key = opts.key ?? `stroke:${calls}`;
      report(opts.sound ?? 'brush', opts.progress, key);
      if (mode === 'events' || points.length < 2) return;
      const z = opts.z ?? 1;
      painter.stroke(at(z, opts.layer), points, { ...opts, key: `${shotId()}/${key}`, progress: clamp01(opts.progress ?? 1), haze: painter.haze(z) });
    },

    text(id, str, opts = {}) {
      calls++;
      const p = opts.p;
      if (opts.reveal && opts.reveal !== 'none') report('write', p, `text:${id}`);
      if (mode === 'events') return null;
      const z = opts.z ?? 1;
      const role = opts.role ?? 'label';
      const family = familyFor(role, opts.family);
      const ctx = at(z, opts.layer ?? (role === 'subtitle' ? 'over' : 'ink'));
      const vertical = opts.vertical === true;
      let text = vertical ? column(str) : String(str);
      if (opts.maxWidth && !vertical) text = wrapText(ctx, text, { size: opts.size ?? 48, family, weight: opts.weight, maxWidth: opts.maxWidth }).join('\n');
      const written = opts.reveal && opts.reveal !== 'none' ? clamp01(p ?? 1) : 1;
      const spec = { id, text, progress: written, x: opts.x ?? size.w / 2, y: opts.y ?? size.h / 2, size: opts.size ?? 48, family, align: opts.align ?? 'center', baseline: opts.baseline ?? 'middle', color: opts.color ?? painter.tokens?.ink ?? '#1b1a17', role, weight: opts.weight, italic: opts.italic, alpha: (opts.alpha ?? 1) * painter.haze(z).alpha, lineHeight: opts.lineHeight ?? (vertical ? VERTICAL_LINE : undefined), stroke: opts.stroke };
      const flow = opts.flow ?? (vertical ? 'down' : 'across');
      // words on something set at an angle (a label on a tilted sheet) turn about their own (x, y)
      if (opts.rotate) {
        ctx.translate(spec.x, spec.y);
        ctx.rotate(opts.rotate);
        ctx.translate(-spec.x, -spec.y);
      }
      if (painter.text) return painter.text(ctx, spec, { reveal: opts.reveal ?? 'none', p: clamp01(p ?? 1), flow });
      // a style with no writing of its own: the words are written in along the line, as the pen goes
      if (opts.reveal && opts.reveal !== 'none') return drawTextWritten(ctx, spec, { p: written, flow });
      return drawText(ctx, spec);
    },

    /** Measure text in scene units without drawing it. */
    measure(str, opts = {}) {
      const ctx = painter.target('ink');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const vertical = opts.vertical === true;
      return measureText(ctx, { text: vertical ? column(str) : String(str), x: opts.x ?? 0, y: opts.y ?? 0, size: opts.size ?? 48, family: familyFor(opts.role ?? 'label', opts.family), weight: opts.weight, align: opts.align ?? 'center', baseline: opts.baseline ?? 'middle', lineHeight: opts.lineHeight ?? (vertical ? VERTICAL_LINE : undefined) });
    },

    asset(name, opts = {}) {
      calls++;
      const reveal = opts.reveal ?? 'none';
      if (reveal !== 'none') report(reveal === 'bleed' ? 'ink' : reveal === 'wipe' ? 'brush' : 'paper', opts.p, `asset:${opts.key ?? name}`);
      if (mode === 'events') return null;
      const img = painter.image(name);
      if (!img) throw new Error(`shot ${shotId()}: no asset called '${name}' (add it to art/manifest.json)`);
      const z = opts.z ?? 1;
      const ctx = at(z, opts.layer);
      const iw = img.width;
      const ih = img.height;
      const h = opts.h ?? (opts.w ? (opts.w * ih) / iw : ih);
      const w = opts.w ?? (h * iw) / ih;
      const anchor = opts.anchor ?? 'center';
      const x = (opts.x ?? size.w / 2) - (anchor === 'center' || anchor === 'bottom' ? w / 2 : 0);
      const y = (opts.y ?? size.h / 2) - (anchor === 'center' ? h / 2 : anchor === 'bottom' ? h : 0);
      logAsset(name, ctx, x, y, w, h, z);
      painter.asset(ctx, img, { ...opts, x, y, w, h, z, reveal, p: clamp01(opts.p ?? 1), key: `${shotId()}/${opts.key ?? name}`, haze: painter.haze(z), name });
      return { x, y, w, h };
    },

    mark(kind, opts = {}) {
      calls++;
      const key = opts.key ?? `${kind}:${calls}`;
      if (kind === 'seal') {
        // the seal reports when it touches the paper, halfway through its press
        if (opts.p !== undefined && mode === 'events') emit('seal', opts.p - 0.5, key);
      } else report(opts.sound ?? 'brush', opts.p, key);
      if (mode === 'events') return;
      const z = opts.z ?? 1;
      painter.mark(at(z, opts.layer), kind, { ...opts, key: `${shotId()}/${key}`, p: clamp01(opts.p ?? 1), haze: painter.haze(z) });
    },

    wash(opts = {}) {
      calls++;
      if (mode === 'events') return;
      const z = opts.z ?? 1;
      painter.wash(at(z, opts.layer), { ...opts, haze: painter.haze(z), key: `${shotId()}/${opts.key ?? `wash:${calls}`}` });
    },

    path(points, opts = {}) {
      calls++;
      if (opts.progress !== undefined) report(opts.sound ?? 'brush', opts.progress, opts.key ?? `path:${calls}`);
      if (mode === 'events' || points.length < 2) return;
      const z = opts.z ?? 1;
      painter.path(at(z, opts.layer), points, { ...opts, haze: painter.haze(z), key: `${shotId()}/${opts.key ?? `path:${calls}`}` });
    },

    /** Draw with the raw 2D context of a layer at depth z, through the camera. For effects the kit lacks. */
    raw(fn, { z = 1, layer = 'ink' } = {}) {
      calls++;
      if (mode === 'events') return;
      const ctx = at(z, layer);
      ctx.save();
      try {
        fn(ctx, painter.haze(z));
      } finally {
        ctx.restore();
      }
    },

    image(name) {
      return painter.image?.(name);
    },

    /** Draw a deterministic video clip frame from `media/manifest.json` through the multiplane camera at depth z. */
    clip(name, opts = {}) {
      calls++;
      if (mode === 'events') return { x: 0, y: 0, w: 0, h: 0 };
      const entry = painter.clip?.(name);
      if (!entry) throw new Error(`kit.clip: unknown clip '${name}' (not in media/manifest.json)`);
      const img = frameOfClip(entry, opts);
      if (!img) return { x: 0, y: 0, w: 0, h: 0 };
      const z = opts.z ?? 1;
      const ctx = at(z, opts.layer);
      const x = opts.x ?? 0;
      const y = opts.y ?? 0;
      const w = opts.w ?? size.w;
      const h = opts.h ?? size.h;
      const fit = opts.fit ?? 'cover';
      const iw = img.naturalWidth || img.width || 1;
      const ih = img.naturalHeight || img.height || 1;
      const scale = fit === 'contain' ? Math.min(w / iw, h / ih) : Math.max(w / iw, h / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = x + (w - dw) / 2;
      const dy = y + (h - dh) / 2;
      logAsset(`clip:${name}`, ctx, x, y, w, h, z);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      const baseAlpha = (opts.alpha ?? 1) * clamp01(opts.p ?? 1) * (painter.haze(z)?.alpha ?? 1);
      if (opts.filter) ctx.filter = opts.filter;
      ctx.globalAlpha *= baseAlpha;
      ctx.drawImage(img, dx, dy, dw, dh);
      if (opts.stepPrint) {
        const dt = 1 / (opts.stepFps || 8);
        const prev = frameOfClip(entry, { ...opts, t: Math.max(0, (opts.t ?? 0) - dt) });
        if (prev && prev !== img) {
          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = baseAlpha * 0.28;
          ctx.drawImage(prev, dx + (opts.smearX ?? 12), dy + (opts.smearY ?? 0), dw, dh);
        }
      }
      ctx.restore();
      return { x, y, w, h };
    },

    cue(type, value, key) {
      calls++;
      emit(type, value, key ?? `cue:${type}:${calls}`);
    },
  };

  // Style-specific helpers (scenery and the like) hang off the kit under their own names.
  for (const [name, helper] of Object.entries(painter.helpers ?? {})) {
    kit[name] = (...args) => {
      calls++;
      if (mode === 'events') return undefined;
      return helper(kit, { at, draw, size }, ...args);
    };
  }
  return kit;
}
