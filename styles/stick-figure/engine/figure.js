// The people of the stick-figure style, and the small things that sit beside them. Everything here draws through
// the kit, so the camera, depth, sound events and the checks see it like any other mark.
//
//   kit.figure({ key, x, y, h, pose, mood, facing, t, p, color, label, accessory, tone, z })
//       x, y     the feet (y is the ground); h the height. One drawn person in at most four pen strokes.
//       pose     stand | walk | run | wave | point | think | shrug | cheer | slump | sit   (t animates walk, run, wave)
//       mood     neutral | happy | sad | worried | angry | surprised | asleep
//       facing   1 right, -1 left        color  the accent for the one who matters
//       p        0 → 1 draws the person on, head first        accessory  hat | glasses | hair
//   kit.crowd({ key, n, cols, x, y, w, h, highlight, p, color })   small people in rows; the last `highlight` in the accent
//   kit.bubble({ key, x, y, w, text, tail: { x, y }, kind: 'speech' | 'thought', size, p, color })
//   kit.icon(name, { key, x, y, size, p, color })   heart bulb clock phone coin book flag house question check warning
//   kit.ground({ key, y, x, w, p, tone })           a line to stand on
import { ring } from './marker.js';

// A drawn thing sounds once, when it starts; its other strokes name a sound no cue plays (the style maps only `brush`).
const QUIET = 'pen';
const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const span = (p, a, b) => clamp01((p - a) / (b - a));
const rad = (deg) => (deg * Math.PI) / 180;

// Limb angles are degrees from straight down; positive swings toward the figure's right (screen right when it
// faces right). arm: [upper, lower]; the lower is measured from straight down too, not from the upper arm.
const POSES = {
  stand: () => ({ armL: [-16, -12], armR: [16, 12], legL: [-7, -7], legR: [7, 7] }),
  walk: (t) => {
    const s = Math.sin(t * 5.2);
    return { armL: [-22 * s, -22 * s - 8], armR: [22 * s, 22 * s + 8], legL: [-30 * s, -30 * s - 8 * Math.max(0, s)], legR: [30 * s, 30 * s - 8 * Math.max(0, -s)], bob: Math.abs(Math.cos(t * 5.2)) * 0.012 };
  },
  run: (t) => {
    const s = Math.sin(t * 9);
    return { armL: [-50 * s, -50 * s - 50], armR: [50 * s, 50 * s - 50], legL: [-48 * s, -48 * s - 30 * Math.max(0, s)], legR: [48 * s, 48 * s - 30 * Math.max(0, -s)], lean: 11, bob: Math.abs(Math.cos(t * 9)) * 0.03 };
  },
  wave: (t) => ({ armL: [-16, -12], armR: [140, 170 + 22 * Math.sin(t * 8)], legL: [-7, -7], legR: [7, 7] }),
  point: () => ({ armL: [-16, -12], armR: [82, 86], legL: [-7, -7], legR: [7, 7] }),
  think: () => ({ armL: [-14, -10], armR: [38, 168], legL: [-7, -7], legR: [7, 7], tilt: 6 }),
  shrug: () => ({ armL: [-30, -105], armR: [30, 105], legL: [-7, -7], legR: [7, 7], tilt: -5 }),
  cheer: (t) => ({ armL: [-152, -162 - 6 * Math.sin(t * 6)], armR: [152, 162 + 6 * Math.sin(t * 6 + 1)], legL: [-9, -9], legR: [9, 9], bob: 0.01 * Math.abs(Math.sin(t * 6)) }),
  slump: () => ({ armL: [-6, -2], armR: [6, 2], legL: [-5, -5], legR: [5, 5], lean: 10, tilt: 16 }),
  sit: () => ({ armL: [-16, -8], armR: [16, 8], legL: [78, 8], legR: [84, 14], sit: true }),
};

const FACES = {
  neutral: { mouth: [[-0.32, 0.38], [0.32, 0.38]], brows: 0 },
  happy: { mouth: [[-0.42, 0.3], [-0.2, 0.52], [0, 0.6], [0.2, 0.52], [0.42, 0.3]], brows: 0 },
  sad: { mouth: [[-0.36, 0.55], [-0.18, 0.4], [0, 0.36], [0.18, 0.4], [0.36, 0.55]], brows: -1 },
  worried: { mouth: [[-0.36, 0.5], [-0.18, 0.38], [0, 0.5], [0.18, 0.38], [0.36, 0.5]], brows: -1 },
  angry: { mouth: [[-0.34, 0.5], [0, 0.4], [0.34, 0.5]], brows: 1 },
  surprised: { mouth: ring(0, 0.45, 0.13, 0.17, { n: 14 }), brows: -1, closed: true },
  asleep: { mouth: [[-0.25, 0.42], [0.25, 0.42]], brows: 0, closedEyes: true },
};

/** The joints of a figure for a pose: hip, neck, shoulder, elbows, hands, knees, feet; the head's centre and radius. */
export function skeleton({ x, y, h, pose = 'stand', t = 0, facing = 1 }) {
  const spec = (POSES[pose] ?? POSES.stand)(t);
  const f = facing;
  const leg = 0.22 * h;
  const arm = 0.14 * h;
  const bob = (spec.bob ?? 0) * h;
  const hipY = (spec.sit ? y - leg : y - 2 * leg) - bob;
  const torso = 0.3 * h;
  const lean = rad(spec.lean ?? 0) * f;
  const neck = [x + Math.sin(lean) * torso, hipY - Math.cos(lean) * torso];
  const r = 0.1 * h;
  const tilt = rad(spec.tilt ?? 0) * f;
  const head = [neck[0] + Math.sin(tilt) * r * 1.1, neck[1] - Math.cos(tilt) * r * 1.1 - r * 0.05];
  const shoulder = [neck[0] + Math.sin(lean) * 0.02 * h, neck[1] + 0.045 * h];
  const hip = [x, hipY];
  const swing = (from, [a, b], len) => {
    const e = [from[0] + Math.sin(rad(a) * 1) * len * f, from[1] + Math.cos(rad(a)) * len];
    return [e, [e[0] + Math.sin(rad(b)) * len * f, e[1] + Math.cos(rad(b)) * len]];
  };
  const [elbowL, handL] = swing(shoulder, spec.armL, arm);
  const [elbowR, handR] = swing(shoulder, spec.armR, arm);
  const [kneeL, footL] = swing(hip, spec.legL, leg);
  const [kneeR, footR] = swing(hip, spec.legR, leg);
  return { hip, neck, shoulder, head, r, elbowL, handL, elbowR, handR, kneeL, footL, kneeR, footR, tilt };
}

const circle = (x, y, r, n = 30) => ring(x, y, r, r, { n });

function face(kit, base, { head, r, tilt }, mood, facing, p) {
  const spec = FACES[mood] ?? FACES.neutral;
  const key = `${base.key}:face`;
  const look = facing * r * 0.16;
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  // a point in the face's own frame (units of the head's radius, y down) on the screen
  const at = ([u, v]) => [head[0] + look + (u * cos - v * sin) * r, head[1] + (u * sin + v * cos) * r];
  const faceTone = clamp01((p - 0.2) * 5);
  if (faceTone <= 0) return;
  const w = Math.max(2.5, r * 0.16);
  const line = { ...base, width: w, progress: undefined, tone: faceTone, wobble: 0 };
  for (const side of [-1, 1]) {
    const [ex, ey] = at([side * 0.38, -0.12]);
    if (spec.closedEyes) kit.stroke([at([side * 0.38 - 0.16, -0.12]), at([side * 0.38 + 0.16, -0.08])], { ...line, key: `${key}:eye${side}` });
    else kit.path(circle(ex, ey, r * (mood === 'surprised' ? 0.12 : 0.085), 10), { key: `${key}:eye${side}`, fill: true, color: base.color, z: base.z, tone: faceTone });
    if (spec.brows) {
      // angry: the inner ends sit low; worried and sad: the inner ends sit high
      const inner = -0.5 + spec.brows * 0.2;
      kit.stroke([at([side * 0.62, -0.5]), at([side * 0.16, inner])], { ...line, key: `${key}:brow${side}` });
    }
  }
  const mouth = spec.mouth.map(at);
  if (spec.closed) kit.path(mouth, { key: `${key}:mouth`, closed: true, width: w, color: base.color, z: base.z, tone: faceTone });
  else kit.stroke(mouth, { ...line, key: `${key}:mouth` });
}

function accessory(kit, base, name, { head, r }, w) {
  if (name === 'hat') {
    kit.path([[head[0] - r * 1.25, head[1] - r * 0.78], [head[0] + r * 1.25, head[1] - r * 0.78]], { key: `${base.key}:brim`, width: w * 1.2, color: base.color, z: base.z });
    kit.path([[head[0] - r * 0.7, head[1] - r * 0.8], [head[0] - r * 0.6, head[1] - r * 1.7], [head[0] + r * 0.6, head[1] - r * 1.7], [head[0] + r * 0.7, head[1] - r * 0.8]], { key: `${base.key}:crown`, fill: true, color: base.color, z: base.z });
  } else if (name === 'glasses') {
    for (const s of [-1, 1]) kit.stroke(circle(head[0] + s * r * 0.42, head[1] - r * 0.1, r * 0.3, 16), { ...base, key: `${base.key}:lens${s}`, width: w * 0.8, progress: undefined, wobble: 0 });
    kit.stroke([[head[0] - r * 0.12, head[1] - r * 0.1], [head[0] + r * 0.12, head[1] - r * 0.1]], { ...base, key: `${base.key}:bridge`, width: w * 0.8, progress: undefined, wobble: 0 });
  } else if (name === 'hair') {
    for (let i = -2; i <= 2; i++) {
      const a = -Math.PI / 2 + i * 0.38;
      kit.stroke([[head[0] + Math.cos(a) * r, head[1] + Math.sin(a) * r], [head[0] + Math.cos(a) * r * 1.5, head[1] + Math.sin(a) * r * 1.5]], { ...base, key: `${base.key}:hair${i}`, width: w * 0.9, progress: undefined, wobble: 0 });
    }
  }
}

/** One person. Returns { x, y, w, h, head } (the head's centre) for placing a bubble or a label. */
export function figure(kit, o = {}) {
  const { key, x = kit.size.w / 2, y = kit.size.h * 0.85, h = kit.size.h * 0.4, pose = 'stand', mood = 'neutral', facing = 1, t = 0, p = 1, label, z = 1 } = o;
  if (!key) throw new Error('kit.figure needs a key');
  const color = o.color ?? kit.tokens.ink;
  const base = { key, color, z, tone: o.tone };
  const j = skeleton({ x, y, h, pose, t, facing });
  const w = o.width ?? Math.max(4, h * 0.03);
  const drawing = p < 1;
  // head, then the body, the arms, the legs
  const phases = [[0, 0.25], [0.25, 0.45], [0.45, 0.75], [0.75, 1]];
  const prog = (i) => (drawing ? span(p, phases[i][0], phases[i][1]) : undefined);
  kit.stroke(circle(j.head[0], j.head[1], j.r, 30), { ...base, key: `${key}:head`, width: w, progress: prog(0), wobble: 0 });
  kit.stroke([j.neck, j.hip], { ...base, key: `${key}:body`, width: w, progress: prog(1), sound: QUIET });
  kit.stroke([j.handL, j.elbowL, j.shoulder, j.elbowR, j.handR], { ...base, key: `${key}:arms`, width: w, progress: prog(2), sound: QUIET });
  kit.stroke([j.footL, j.kneeL, j.hip, j.kneeR, j.footR], { ...base, key: `${key}:legs`, width: w, progress: prog(3), sound: QUIET });
  face(kit, base, j, mood, facing, drawing ? p : 1);
  if (o.accessory && (!drawing || p > 0.3)) accessory(kit, base, o.accessory, j, w);
  if (label) {
    kit.text(`${key}:label`, label, { x, y: y + h * 0.1, size: o.labelSize ?? h * 0.1, role: 'label', align: 'center', z, color: o.labelColor, reveal: drawing ? 'write' : undefined, p: drawing ? span(p, 0.8, 1) : undefined });
  }
  return { x, y, w: h * 0.5, h, head: j.head, hand: j.handR, r: j.r };
}

/** Small people in rows; `highlight` of them (the last in reading order) in the accent colour. */
export function crowd(kit, o = {}) {
  const { key, n = 12, x = kit.size.w / 2, y = kit.size.h * 0.8, w = kit.size.w * 0.7, h = kit.size.h * 0.5, highlight = 0, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.crowd needs a key');
  if (!(Number.isInteger(n) && n > 0)) throw new Error('kit.crowd needs n, a whole number above 0');
  const cols = o.cols ?? Math.ceil(Math.sqrt((n * w) / h));
  const rows = Math.ceil(n / cols);
  const cellW = w / cols;
  const cellH = h / rows;
  const fh = Math.min(cellH * 0.82, cellW * 1.9);
  const accent = o.color ?? kit.tokens.accent;
  for (let i = 0; i < n; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const tone = clamp01(p * n - i);
    // the cue is the person appearing: the counting sound
    kit.cue('tap', p * n - i, `${key}:${i}`);
    if (tone <= 0) continue;
    const px = x - w / 2 + cellW * (col + 0.5);
    const py = y - h + cellH * (row + 1);
    const color = i >= n - highlight ? accent : kit.tokens.ink;
    const j = skeleton({ x: px, y: py, h: fh, pose: 'stand' });
    const width = Math.max(2.5, fh * 0.045);
    const base = { color, z, tone, width, wobble: 0 };
    kit.stroke(circle(j.head[0], j.head[1], j.r, 18), { ...base, key: `${key}:${i}:h` });
    kit.stroke([j.neck, j.hip], { ...base, key: `${key}:${i}:b` });
    kit.stroke([j.handL, j.shoulder, j.handR], { ...base, key: `${key}:${i}:a` });
    kit.stroke([j.footL, j.hip, j.footR], { ...base, key: `${key}:${i}:l` });
  }
  return { cols, rows, figureHeight: fh };
}

function wrap(kit, text, size, maxWidth, role) {
  const words = String(text).split(/(\s+)/).filter((s) => s !== '');
  const cjk = /[\u3000-\u9fff]/u.test(text);
  const tokens = cjk ? [...String(text)] : words;
  const lines = [];
  let line = '';
  const width = (s) => kit.measure(s, { size, role })?.w ?? s.length * size * 0.5;
  for (const tk of tokens) {
    const next = line + tk;
    if (line && width(next.trim()) > maxWidth) {
      lines.push(line.trim());
      line = tk.trimStart();
    } else line = next;
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

/** A speech or thought bubble with its words. Returns its box. */
export function bubble(kit, o = {}) {
  const { key, x = kit.size.w / 2, y = kit.size.h * 0.3, w = kit.size.w * 0.3, text = '', tail, kind = 'speech', p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.bubble needs a key');
  const size = o.size ?? kit.size.h * 0.05;
  const pad = size * 0.7;
  const lines = wrap(kit, text, size, w - 2 * pad, 'label');
  const lineH = size * 1.25;
  const bw = w;
  const bh = lines.length * lineH + 2 * pad;
  const x0 = x - bw / 2;
  const y0 = y - bh / 2;
  const color = o.color ?? kit.tokens.ink;
  const r = Math.min(bh / 2, size * 1.1);
  const corner = (cx, cy, from) => ring(cx, cy, r, r, { start: from, turns: 0.25, n: 6 });
  const outline = [
    ...corner(x0 + r, y0 + r, Math.PI),
    ...corner(x0 + bw - r, y0 + r, -Math.PI / 2),
    ...corner(x0 + bw - r, y0 + bh - r, 0),
    ...corner(x0 + r, y0 + bh - r, Math.PI / 2),
    [x0, y0 + r],
  ];
  kit.path(outline, { key: `${key}:fill`, fill: true, color: kit.tokens.paper, z, alpha: clamp01(p * 3) });
  kit.stroke(outline, { key: `${key}:line`, width: Math.max(4, size * 0.09), color, z, progress: p < 1 ? span(p, 0, 0.5) : undefined });
  if (tail) {
    if (kind === 'thought') {
      for (let i = 0; i < 3; i++) {
        const u = (i + 1) / 4;
        const cx = x + (tail.x - x) * u;
        const cy = y0 + bh + (tail.y - y0 - bh) * u;
        kit.stroke(circle(cx, cy, size * (0.2 - i * 0.04), 12), { key: `${key}:thought${i}`, width: Math.max(3, size * 0.07), color, z, wobble: 0, sound: QUIET, progress: p < 1 ? span(p, 0.4 + i * 0.1, 0.6 + i * 0.1) : undefined });
      }
    } else {
      const ax = Math.min(Math.max(tail.x, x0 + r), x0 + bw - r);
      const side = tail.y > y ? 1 : -1;
      const edge = side > 0 ? y0 + bh : y0;
      const pts = [[ax - size * 0.35, edge], [tail.x, tail.y], [ax + size * 0.35, edge]];
      kit.path([[ax - size * 0.35, edge - side * 3], pts[1], [ax + size * 0.35, edge - side * 3]], { key: `${key}:tailfill`, fill: true, color: kit.tokens.paper, z, alpha: clamp01(p * 3) });
      kit.stroke(pts, { key: `${key}:tail`, width: Math.max(4, size * 0.09), color, z, progress: p < 1 ? span(p, 0.3, 0.55) : undefined, sound: QUIET });
    }
  }
  lines.forEach((ln, i) => {
    kit.text(`${key}:t${i}`, ln, { x, y: y0 + pad + lineH * (i + 0.5), size, role: 'label', align: 'center', z, color: o.textColor, reveal: p < 1 ? 'write' : undefined, p: p < 1 ? span(p, 0.5 + (0.5 * i) / lines.length, 0.5 + (0.5 * (i + 1)) / lines.length) : undefined });
  });
  return { x: x0, y: y0, w: bw, h: bh };
}

const ICONS = {
  heart: (s) => ({ strokes: [[[0, 0.9], [-0.95, 0.05], [-0.95, -0.45], [-0.55, -0.85], [0, -0.45], [0.55, -0.85], [0.95, -0.45], [0.95, 0.05], [0, 0.9]]] }),
  bulb: (s) => ({ strokes: [ring(0, -0.25, 0.62, 0.62, { start: 2.4, turns: 0.8, n: 22 }), [[-0.25, 0.55], [-0.25, 0.85], [0.25, 0.85], [0.25, 0.55]], [[-0.18, 1.05], [0.18, 1.05]]], rays: true }),
  clock: (s) => ({ strokes: [ring(0, 0, 0.95, 0.95, { n: 32 }), [[0, 0], [0, -0.6]], [[0, 0], [0.42, 0.18]]] }),
  phone: (s) => ({ strokes: [[[-0.5, -0.95], [0.5, -0.95], [0.5, 0.95], [-0.5, 0.95], [-0.5, -0.95]], [[-0.15, 0.78], [0.15, 0.78]]] }),
  coin: (s) => ({ strokes: [ring(0, 0, 0.95, 0.95, { n: 32 }), ring(0, 0, 0.66, 0.66, { n: 24 })], mark: '$' }),
  book: (s) => ({ strokes: [[[0, -0.7], [-0.95, -0.55], [-0.95, 0.75], [0, 0.9], [0, -0.7]], [[0, -0.7], [0.95, -0.55], [0.95, 0.75], [0, 0.9]]] }),
  flag: (s) => ({ strokes: [[[-0.7, 1], [-0.7, -0.95]], [[-0.7, -0.95], [0.85, -0.55], [-0.7, -0.1]]] }),
  house: (s) => ({ strokes: [[[-0.9, 0.9], [-0.9, -0.05], [0, -0.9], [0.9, -0.05], [0.9, 0.9], [-0.9, 0.9]], [[-0.22, 0.9], [-0.22, 0.25], [0.22, 0.25], [0.22, 0.9]]] }),
  question: (s) => ({ strokes: [[...ring(0, -0.45, 0.5, 0.5, { start: Math.PI, turns: 0.78, n: 14 }), [0.05, 0.3], [0, 0.55]]], dot: [0, 0.92] }),
  check: (s) => ({ strokes: [[[-0.85, 0.05], [-0.3, 0.65], [0.9, -0.7]]] }),
  warning: (s) => ({ strokes: [[[0, -0.95], [0.95, 0.8], [-0.95, 0.8], [0, -0.95]], [[0, -0.3], [0, 0.35]]], dot: [0, 0.6] }),
};

/** A small drawing of a thing, in a few pen strokes. */
export function icon(kit, name, o = {}) {
  const make = ICONS[name];
  if (!make) throw new Error(`kit.icon: there is no icon '${name}' (${Object.keys(ICONS).join(', ')})`);
  const { key, x = kit.size.w / 2, y = kit.size.h / 2, size = kit.size.h * 0.14, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.icon needs a key');
  const color = o.color ?? kit.tokens.ink;
  const spec = make(size);
  const s = size / 2;
  const at = ([u, v]) => [x + u * s, y + v * s];
  const width = o.width ?? Math.max(4, size * 0.06);
  const n = spec.strokes.length;
  spec.strokes.forEach((pts, i) => {
    kit.stroke(pts.map(at), { key: `${key}:${i}`, width, color, z, tone: o.tone, progress: p < 1 ? span(p, i / n, (i + 1) / n) : undefined, sound: i === 0 ? undefined : QUIET });
  });
  if (spec.rays && p >= 1) {
    for (const a of [-2.5, -Math.PI / 2, -0.64]) kit.stroke([at([Math.cos(a) * 0.9, -0.25 + Math.sin(a) * 0.9]), at([Math.cos(a) * 1.2, -0.25 + Math.sin(a) * 1.2])], { key: `${key}:ray${a}`, width, color: kit.tokens.accent, z, wobble: 0 });
  }
  if (spec.dot) kit.mark('dot', { key: `${key}:dot`, x: at(spec.dot)[0], y: at(spec.dot)[1], r: width * 0.9, color, z, sound: QUIET, p: p < 1 ? span(p, 0.8, 1) : undefined });
  if (spec.mark) kit.text(`${key}:mark`, spec.mark, { x, y, size: size * 0.8, role: 'label', color, z, weight: 700 });
  return { x, y, size };
}

/** A line to stand on. */
export function ground(kit, o = {}) {
  const { key = 'ground', y = kit.size.h * 0.86, x = kit.size.w / 2, w = kit.size.w * 1.4, p = 1, z = 1 } = o;
  kit.stroke([[x - w / 2, y], [x + w / 2, y]], { key, width: o.width ?? 5, color: o.color ?? kit.tokens.ink3, z, tone: o.tone ?? 0.9, progress: p < 1 ? p : undefined });
}
