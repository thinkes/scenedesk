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
//   kit.text(id, str, { x, y, size, role, align, family, z, color, alpha, reveal, p, sound, weight, maxWidth, vertical, flow, rotate })
//     vertical: true writes a CJK column, one character under the next; its `write` reveal then runs down the
//     column (flow 'down'; 'across' otherwise). Several columns are several calls, laid out right to left.
//   kit.asset(name, { x, y, h, w, alpha, reveal, p, key, pose, z, flip, anchor, rotate })
//   kit.mark(kind, { … })       arrow | circle | underline | seal | cross | bracket | dot
//   kit.wash({ x, y, w, h, tone, color, alpha, soft, shape, z })
//   kit.path(points, { fill, stroke, width, closed, tone, color, alpha, z, smooth })
//   kit.cue(type, value, key)   a sound event when value rises above 0
//   kit.image(name)             the picture itself, for kit.raw (its use is logged, without a box)
//
// A call with `progress` or `p` below 1 is being drawn; when it starts (rises above 0) the kit reports an
// event the sound layer can follow (§6.14): a stroke's `sound` (default 'brush'), a revealed text 'write', a
// revealed asset 'ink' or 'brush', a seal 'seal' when it touches the paper. A call drawn whole reports none.
import { focusBlur, layerTransform, project } from './camera.js';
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

  const familyFor = (role, family) => family ?? env.fontRoles?.[role] ?? (role === 'flash' ? env.fontRoles?.title : null) ?? env.fontRoles?.label ?? 'serif';
  const shotId = () => draw?.shot.id ?? 'shot';
  const emit = (type, value, key) => {
    if (mode === 'events') env.emit?.(type, value, key, shotId());
  };
  // A call given a progress reports it; film.events() finds the moment it rises above 0. A call without one
  // is drawn whole from the start of its shot and makes no sound.
  const report = (type, p, key) => {
    if (p !== undefined) emit(type, p, key);
  };

  // The context for a layer, set to draw scene units at depth z through the camera (and depth-of-field blur when focus is keyed).
  function at(z = 1, layer = 'ink') {
    const ctx = painter.target(layer, z);
    const m = layerTransform(z, draw.camera, size);
    ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
    const logging = Boolean(globalThis.__scenedesk?.textLog || globalThis.__scenedesk?.assetLog);
    const blur = logging || layer === 'over' ? 0 : focusBlur(z, draw.camera);
    if ('filter' in ctx) ctx.filter = blur > 0.1 ? `blur(${blur.toFixed(2)}px)` : 'none';
    return ctx;
  }

  function logAsset(name, ctx, x, y, w, h, z) {
    const log = globalThis.__scenedesk?.assetLog;
    if (!Array.isArray(log)) return;
    const m = ctx.getTransform();
    const corners = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]];
    const xs = corners.map(([px, py]) => m.a * px + m.c * py + m.e);
    const ys = corners.map(([px, py]) => m.b * px + m.d * py + m.f);
    log.push({
      name,
      z,
      shot: shotId(),
      box: { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) },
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
      // a revealed text sounds as it is written; `sound` names another cue, and `sound: null` keeps it silent (a word
      // that is part of a thing already heard, such as a node's name or a document's second line)
      if (opts.reveal && opts.reveal !== 'none' && opts.sound !== null) report(opts.sound ?? 'write', p, `text:${id}`);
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

    /** A picture itself, to draw with kit.raw. Its use is logged without a box, so the checks that read what a
     * frame shows (reconstruction labels) see it; the ones that measure it (framing, eye trace) cannot. */
    image(name) {
      const img = painter.image?.(name);
      const log = globalThis.__scenedesk?.assetLog;
      if (img && Array.isArray(log) && mode !== 'events') log.push({ name, z: null, shot: shotId(), box: null });
      return img;
    },

    /**
     * Draw a full-bleed or cropped photographic/illustrated plate with smooth Ken Burns zoom/pan, optional dark
     * scrim (for guaranteed title readability over bright sky/highlights), and optional step-print smear echo.
     */
    plate(name, opts = {}) {
      calls++;
      if (mode === 'events') return { x: 0, y: 0, w: 0, h: 0 };
      const img = painter.image?.(name);
      if (!img) throw new Error(`shot ${shotId()}: no art plate called '${name}' (add it to art/manifest.json)`);
      const z = opts.z ?? 1.4;
      const ctx = at(z, opts.layer);
      const x = opts.x ?? 0;
      const y = opts.y ?? 0;
      const w = opts.w ?? size.w;
      const h = opts.h ?? size.h;
      const iw = img.naturalWidth || img.width || 1;
      const ih = img.naturalHeight || img.height || 1;
      const zoom = Math.max(0.5, opts.zoom ?? 1);
      const fit = opts.fit ?? 'cover';
      const baseScale = fit === 'contain' ? Math.min(w / iw, h / ih) : Math.max(w / iw, h / ih);
      const sc = baseScale * zoom;
      const dw = iw * sc;
      const dh = ih * sc;
      const fx = opts.fx ?? 0.5;
      const fy = opts.fy ?? 0.5;
      const dx = x + w / 2 - dw * fx + (opts.panX ?? 0);
      const dy = y + h / 2 - dh * fy + (opts.panY ?? 0);
      const alpha = (opts.alpha ?? 1) * clamp01(opts.p ?? 1) * (painter.haze(z)?.alpha ?? 1);
      logAsset(name, ctx, x, y, w, h, z);
      if (globalThis.__scenedesk?.textLog || globalThis.__scenedesk?.assetLog) return { x, y, w, h };
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.globalAlpha *= alpha;
      ctx.drawImage(img, dx, dy, dw, dh);
      if (opts.stepPrint) {
        ctx.globalCompositeOperation = 'screen';
        const copies = opts.copies ?? 2;
        const smX = opts.smearX ?? 16;
        const smY = opts.smearY ?? 0;
        for (let i = 1; i <= copies; i++) {
          ctx.globalAlpha = alpha * (0.28 / i);
          ctx.drawImage(img, dx + smX * i, dy + smY * i, dw, dh);
        }
        ctx.globalCompositeOperation = 'source-over';
      }
      if ((opts.scrim ?? 0) > 0) {
        ctx.globalAlpha = alpha * clamp01(opts.scrim);
        ctx.fillStyle = opts.scrimColor ?? '#07090b';
        ctx.fillRect(x, y, w, h);
      }
      ctx.restore();
      return { x, y, w, h };
    },

    /**
     * Nike-style split-screen graphic match-cut: pairs two plates across a razor-clean vertical or horizontal seam
     * so horizons, motion vectors or body geometry lock together across different worlds.
     */
    splitMatch(leftName, rightName, opts = {}) {
      const split = opts.split ?? 0.5;
      const gap = opts.gap ?? 4;
      const horizontal = opts.axis === 'horizontal';
      const { w, h } = size;
      const p = clamp01(opts.p ?? 1);
      const z = opts.z ?? 1.25;
      const ease = 1 - (1 - p) ** 3;
      if (horizontal) {
        const cutY = Math.round(h * split);
        kit.plate(leftName, {
          x: 0, y: 0, w, h: Math.max(1, cutY - gap / 2), z,
          zoom: opts.leftZoom ?? 1.06, fx: opts.leftFx ?? 0.5, fy: opts.leftFy ?? 0.5,
          panX: (opts.leftPanX ?? 0) - (1 - ease) * 40, panY: opts.leftPanY ?? 0, scrim: opts.scrim ?? 0,
        });
        kit.plate(rightName, {
          x: 0, y: cutY + gap / 2, w, h: Math.max(1, h - cutY - gap / 2), z,
          zoom: opts.rightZoom ?? 1.06, fx: opts.rightFx ?? 0.5, fy: opts.rightFy ?? 0.5,
          panX: (opts.rightPanX ?? 0) + (1 - ease) * 40, panY: opts.rightPanY ?? 0, scrim: opts.scrim ?? 0,
        });
        if (gap > 0) kit.raw((ctx) => { ctx.fillStyle = opts.dividerColor ?? '#07090b'; ctx.fillRect(0, cutY - gap / 2, w, gap); }, { z: z - 0.05 });
      } else {
        const cutX = Math.round(w * split);
        kit.plate(leftName, {
          x: 0, y: 0, w: Math.max(1, cutX - gap / 2), h, z,
          zoom: opts.leftZoom ?? 1.08, fx: opts.leftFx ?? 0.5, fy: opts.leftFy ?? 0.5,
          panX: opts.leftPanX ?? 0, panY: (opts.leftPanY ?? 0) + (1 - ease) * 32, scrim: opts.scrim ?? 0,
        });
        kit.plate(rightName, {
          x: cutX + gap / 2, y: 0, w: Math.max(1, w - cutX - gap / 2), h, z,
          zoom: opts.rightZoom ?? 1.08, fx: opts.rightFx ?? 0.5, fy: opts.rightFy ?? 0.5,
          panX: opts.rightPanX ?? 0, panY: (opts.rightPanY ?? 0) - (1 - ease) * 32, scrim: opts.scrim ?? 0,
        });
        if (gap > 0) kit.raw((ctx) => { ctx.fillStyle = opts.dividerColor ?? '#07090b'; ctx.fillRect(cutX - gap / 2, 0, gap, h); }, { z: z - 0.05 });
      }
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
