// The archivist's tools on the light table: the loupe that magnifies what is under it, push pins, reference tags on
// a string, tape, rubber stamps, redaction bars, the red thread between pinned things, and typed labels. All draw
// through the kit; the loupe magnifies the shot's own drawing after it is painted (applyLenses). Each sounds once,
// as it lands: a tag's or a label's words are part of it, and strings (a tag's, the red thread) are quiet.
//
//   kit.loupe({ key, x, y, r, zoom, p, z })            pressed down over a detail; p 0 → 1 brings it in and down
//   kit.pin({ key, x, y, color, p, z })                a push pin
//   kit.tag({ key, x, y, w, text, rotate, tie, p, z }) a manila tag; `tie` { x, y } is where its string goes
//   kit.tape({ key, x, y, w, h, rotate, p, z })        a strip of tape
//   kit.stamp({ key, x, y, text, rotate, color, size, p, z })  a rubber stamp, pressed once
//   kit.redact({ key, x, y, w, h, rotate, p, z })      a black bar over what may not be read
//   kit.thread({ key, from, to, sag, p, z })           the red thread between two pinned things
//   kit.label({ key, x, y, text, size, rotate, p, z }) a typed label strip; its words are typed in with p
import { makeCanvas } from '../../../engine/runtime/canvas.js';
import { curve, ring } from '../../../engine/runtime/lines.js';
import { rand } from '../../../engine/runtime/random.js';
import { onScratch, speckle } from './pen.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const span = (p, a, b) => clamp01((p - a) / (b - a));
const rad = (deg) => (deg * Math.PI) / 180;
const QUIET = 'pen';
const turn = (cx, cy, angle) => (u, v) => [cx + u * Math.cos(angle) - v * Math.sin(angle), cy + u * Math.sin(angle) + v * Math.cos(angle)];

/** The loupe: it registers a lens for the shot being painted; applyLenses draws it once the shot is painted. */
export function loupe(kit, lenses, o = {}) {
  const { key, x = kit.size.w / 2, y = kit.size.h / 2, r = kit.size.h * 0.16, zoom = 2.2, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.loupe needs a key');
  // the sound of it being set down on the table
  if (o.p !== undefined) kit.cue('tap', p - 0.55, `${key}:down`);
  if (kit.mode === 'events' || p <= 0) return { x, y, r };
  const e = 1 - (1 - p) ** 3;
  const lx = x + (1 - e) * kit.size.w * 0.35;
  const ly = y + (1 - e) * kit.size.h * 0.5;
  const { scale, dx, dy } = kit.camera.project(z);
  const c = { x: kit.size.w / 2, y: kit.size.h / 2 };
  lenses.push({ key, x: c.x + (lx - c.x) * scale + dx, y: c.y + (ly - c.y) * scale + dy, r: r * scale, zoom: 1 + (zoom - 1) * span(p, 0.55, 1), lift: 1 - span(p, 0.55, 1) });
  return { x: lx, y: ly, r };
}

let copy;

/** Draw the lenses registered for a shot onto its canvas (screen units): what is under each, magnified, and its rim. */
export function applyLenses(ctx, canvas, lenses, tokens) {
  if (lenses.length === 0) return;
  const W = canvas.width;
  const H = canvas.height;
  if (!copy || copy.canvas.width !== W || copy.canvas.height !== H) copy = makeCanvas(W, H);
  copy.ctx.setTransform(1, 0, 0, 1, 0, 0);
  copy.ctx.clearRect(0, 0, W, H);
  copy.ctx.drawImage(canvas, 0, 0);
  for (const L of lenses) {
    const { x, y, r, zoom, lift } = L;
    // its shadow on the table, larger while it is lifted
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    const sh = r * (0.06 + 0.12 * lift);
    const g = ctx.createRadialGradient(x + sh, y + sh, r * 0.9, x + sh, y + sh, r * 1.25);
    g.addColorStop(0, 'rgba(30,26,20,0.28)');
    g.addColorStop(1, 'rgba(30,26,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x + sh, y + sh, r * 1.25, 0, Math.PI * 2);
    ctx.fill();
    // inside: the table's light through clear glass, and what lies under it, magnified
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.clearRect(x - r, y - r, 2 * r, 2 * r);
    ctx.fillStyle = 'rgba(255,253,244,0.55)';
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    const s = r / zoom;
    ctx.drawImage(copy.canvas, x - s, y - s, 2 * s, 2 * s, x - r, y - r, 2 * r, 2 * r);
    ctx.restore();
    // the rim: a dark ring, and a glint on the glass
    ctx.save();
    ctx.strokeStyle = tokens.ink;
    ctx.lineWidth = Math.max(3, r * 0.09);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = Math.max(1.5, r * 0.025);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.84, -2.5, -1.6);
    ctx.stroke();
    ctx.restore();
  }
  lenses.length = 0;
}

/** A push pin: its round head, a glint, a short shadow. */
export function pin(kit, o = {}) {
  const { key, x = kit.size.w / 2, y = kit.size.h / 2, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.pin needs a key');
  const r = o.r ?? kit.size.h * 0.016;
  const color = o.color ? kit.tokens[o.color] ?? o.color : kit.tokens.accent;
  if (o.p !== undefined) kit.cue('tap', p - 0.5, `${key}:in`);
  if (p <= 0) return { x, y };
  const k = 1 + 1.2 * (1 - span(p, 0, 0.5));
  kit.path(ring(x + r * 0.5, y + r * 0.6, r * 0.9, r * 0.6, { n: 16 }), { key: `${key}:shadow`, fill: true, color: kit.tokens.ink, alpha: 0.22 * span(p, 0.3, 0.6), z });
  kit.path(ring(x, y, r * k, r * k, { n: 20 }), { key: `${key}:head`, fill: true, color, alpha: span(p, 0, 0.3), z });
  kit.path(ring(x - r * 0.3, y - r * 0.3, r * 0.28, r * 0.28, { n: 10 }), { key: `${key}:glint`, fill: true, color: '#ffffff', alpha: 0.6 * span(p, 0.3, 0.6), z });
  return { x, y };
}

/** A manila tag with a reinforced hole and a string to `tie`, and a reference typed on it. */
export function tag(kit, o = {}) {
  const { key, x = kit.size.w / 2, y = kit.size.h / 2, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.tag needs a key');
  const size = o.size ?? kit.size.h * 0.034;
  const text = String(o.text ?? '');
  const tw = text ? kit.measure(text, { size, role: 'label' })?.w ?? text.length * size * 0.6 : size * 4;
  const w = o.w ?? tw + size * 2.6;
  const h = size * 2.2;
  const angle = rad(o.rotate ?? -4);
  const at = turn(x, y, angle);
  const alpha = span(p, 0, 0.35);
  if (o.p !== undefined) kit.cue('paper', p, `${key}:hang`);
  if (alpha <= 0) return { x, y, w, h };
  // the tag's shape: square at the end, cut corners at the hole
  const c = h * 0.32;
  const shape = [at(-w / 2 + c, -h / 2), at(w / 2, -h / 2), at(w / 2, h / 2), at(-w / 2 + c, h / 2), at(-w / 2, h / 2 - c), at(-w / 2, -h / 2 + c)];
  kit.path(shape.map(([px, py]) => [px + 2, py + 3]), { key: `${key}:shadow`, fill: true, color: kit.tokens.ink, alpha: 0.12 * alpha, z });
  kit.path(shape, { key: `${key}:card`, fill: true, color: kit.tokens.manila, alpha, z });
  const hole = at(-w / 2 + h * 0.42, 0);
  kit.path(ring(hole[0], hole[1], h * 0.2, h * 0.2, { n: 16 }), { key: `${key}:ring`, fill: true, color: kit.tokens.sheet, alpha, z });
  kit.path(ring(hole[0], hole[1], h * 0.09, h * 0.09, { n: 12 }), { key: `${key}:hole`, fill: true, color: kit.tokens.paper, alpha, z });
  if (o.tie) {
    const mid = [(hole[0] + o.tie.x) / 2, Math.max(hole[1], o.tie.y) + h * 0.8];
    kit.stroke(curve(hole, mid, [o.tie.x, o.tie.y], 14), { key: `${key}:string`, width: Math.max(1.2, h * 0.04), color: kit.tokens.ink3, z, progress: p < 1 ? span(p, 0.3, 0.7) : undefined, sound: QUIET });
  }
  if (text) {
    const [tx, ty] = at(-w / 2 + h * 0.85, 0);
    // the reference is part of the tag, heard as it hung
    kit.text(`${key}:ref`, text, { x: tx, y: ty, size, role: 'label', align: 'left', rotate: angle, z, reveal: p < 1 ? 'write' : undefined, p: p < 1 ? span(p, 0.4, 1) : undefined, sound: null });
  }
  return { x, y, w, h, hole: { x: hole[0], y: hole[1] } };
}

/** A strip of tape, its ends torn. */
export function tape(kit, o = {}) {
  const { key, x = kit.size.w / 2, y = kit.size.h / 2, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.tape needs a key');
  const w = o.w ?? kit.size.h * 0.16;
  const h = o.h ?? kit.size.h * 0.045;
  const at = turn(x, y, rad(o.rotate ?? -30));
  if (o.p !== undefined) kit.cue('tap', p, `${key}:press`);
  if (p <= 0) return;
  const teeth = 5;
  const edge = (side) => Array.from({ length: teeth + 1 }, (_, i) => at(side * (w / 2 + (i % 2 ? h * 0.08 : 0) * (rand('tape', key, side, i) + 0.5)), -h / 2 + (h * i) / teeth));
  const right = edge(1);
  const left = edge(-1).reverse();
  kit.path([...right, ...left], { key: `${key}:strip`, fill: true, color: kit.tokens.tape, alpha: 0.62 * span(p, 0, 0.4), z });
}

/** A rubber stamp pressed once: a double frame, its words, uneven ink. */
export function stamp(kit, o = {}) {
  const { key, x = kit.size.w / 2, y = kit.size.h / 2, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.stamp needs a key');
  const size = o.size ?? kit.size.h * 0.05;
  const text = String(o.text ?? '').toUpperCase();
  // the sound when it touches the paper, halfway through its press
  if (o.p !== undefined) kit.cue('seal', p - 0.5, `${key}:press`);
  if (kit.mode === 'events' || p <= 0.5) return;
  const color = o.color ? kit.tokens[o.color] ?? o.color : kit.tokens.accent;
  const k = 1 + 0.12 * (1 - span(p, 0.5, 0.75));
  const tw = (kit.measure(text, { size, role: 'title', weight: 700 })?.w ?? text.length * size * 0.6) + size * 1.2;
  const th = size * 1.7;
  kit.raw((ctx, haze) => {
    onScratch(ctx, haze.alpha * 0.85 * span(p, 0.5, 0.6), (c) => {
      c.translate(x, y);
      c.rotate(rad(o.rotate ?? -8));
      c.scale(k, k);
      c.strokeStyle = color;
      c.fillStyle = color;
      c.lineWidth = size * 0.14;
      c.strokeRect(-tw / 2, -th / 2, tw, th);
      c.lineWidth = size * 0.05;
      c.strokeRect(-tw / 2 + size * 0.2, -th / 2 + size * 0.2, tw - size * 0.4, th - size * 0.4);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `700 ${size}px "${kit.fonts.title ?? 'serif'}", serif`;
      // the words are recorded below (alpha 0) and painted here; the contrast check hides them by that record
      if (!globalThis.__scenedesk?.hideTexts?.has?.(`${key}:words`)) c.fillText(text, 0, size * 0.05);
      speckle(c, Math.max(tw, th) * 0.6, key);
    });
  }, { z });
  // the words are recorded for the checks, painted by the stamp above
  kit.text(`${key}:words`, text, { x, y, size, role: 'title', align: 'center', rotate: rad(o.rotate ?? -8), z, weight: 700, color, alpha: 0 });
}

/** A black bar over what may not be read, laid down left to right. */
export function redact(kit, o = {}) {
  const { key, x = kit.size.w / 2, y = kit.size.h / 2, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.redact needs a key');
  const w = o.w ?? kit.size.w * 0.2;
  const h = o.h ?? kit.size.h * 0.035;
  const at = turn(x, y, rad(o.rotate ?? 0));
  const k = p < 1 ? span(p, 0, 1) : 1;
  if (o.p !== undefined) kit.cue('brush', p, `${key}:bar`);
  if (k <= 0) return;
  kit.path([at(-w / 2, -h / 2), at(-w / 2 + w * k, -h / 2), at(-w / 2 + w * k, h / 2), at(-w / 2, h / 2)], { key: `${key}:bar`, fill: true, color: kit.tokens.redaction, z });
}

/** The red thread between two pinned things, sagging a little. */
export function thread(kit, o = {}) {
  const { key, from, to, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.thread needs a key');
  if (!from || !to) throw new Error('kit.thread needs from and to');
  const sag = o.sag ?? 0.08;
  const len = Math.hypot(to.x - from.x, to.y - from.y);
  const mid = [(from.x + to.x) / 2, (from.y + to.y) / 2 + len * sag];
  // a string, quiet like a tag's: the pins at its ends are what is heard
  kit.stroke(curve([from.x, from.y], mid, [to.x, to.y], 18), { key: `${key}:thread`, width: o.width ?? Math.max(2, kit.size.h * 0.0028), color: o.color ? kit.tokens[o.color] ?? o.color : kit.tokens.accent, z, progress: p < 1 ? p : undefined, wobble: 0, sound: QUIET });
}

/** A typed label: a strip of paper and the words, typed in as p goes. */
export function label(kit, o = {}) {
  const { key, x = kit.size.w / 2, y = kit.size.h / 2, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.label needs a key');
  const size = o.size ?? kit.size.h * 0.036;
  const text = String(o.text ?? '');
  const tw = kit.measure(text, { size, role: 'label' })?.w ?? text.length * size * 0.6;
  const w = tw + size * 1.4;
  const h = size * 1.7;
  const angle = rad(o.rotate ?? 0);
  const at = turn(x, y, angle);
  const show = p < 1 ? span(p, 0, 0.2) : 1;
  if (o.p !== undefined) kit.cue('paper', p, `${key}:lay`);
  if (show <= 0) return { x, y, w, h };
  const box = [at(-w / 2, -h / 2), at(w / 2, -h / 2), at(w / 2, h / 2), at(-w / 2, h / 2)];
  kit.path(box.map(([px, py]) => [px + 2, py + 3]), { key: `${key}:shadow`, fill: true, color: kit.tokens.ink, alpha: 0.12 * show, z });
  kit.path(box, { key: `${key}:strip`, fill: true, color: kit.tokens.print, alpha: show, z });
  // the words are part of the strip, heard as it was laid
  kit.text(`${key}:words`, text, { x, y, size, role: 'label', align: 'center', rotate: angle, z, reveal: p < 1 ? 'write' : undefined, p: p < 1 ? span(p, 0.2, 1) : undefined, sound: null });
  return { x, y, w, h };
}
