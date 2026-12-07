// Scenery drawn by code, so a film can be made without a single generated picture. Every piece is keyed: the
// same key draws the same mountain on every frame, and a different key a different one. Still pieces (mountains,
// trees, buildings, rocks) are painted once into a cached picture and laid in like an asset, with the same
// reveals (`bleed`, `wipe`, `fade`); moving pieces (figures, the horse, birds, grass, water, willows) are painted
// fresh each frame from the shot's clock `t`.
//
// On the kit (kit.<name>(opts)); every one takes x, y (where it stands, in scene units), z (depth), key, and
// most take h (its height), tone (0–1, how dark its ink), p and reveal:
//   mountains  { w, h, peaks, cun, mist }            a range: dark ridges washing out into mist
//   tree       { kind: pine | bare | willow | bamboo | round, h, sway, t }
//   water      { w, h, lines, t, flow }               ripples on still water
//   moon       { r, halo }   sun { r }                the moon is the paper left white inside a pale wash
//   boat       { s, figure, t }   house { s, kind: hut | pavilion }   bridge { w, h }   wall { w, h, towers }
//   birds      { n, spread, t, s }   grass { w, h, n, t, sway }   rocks { w, h }   clouds { w, h, t, drift }
//   figure     { h, facing, pose: stand | walk | sit | bow | point, t, hat, staff, beard, robe }
//   horse      { h, facing, gait: stand | walk | gallop, t }
import { makeCanvas } from '../../../engine/runtime/canvas.js';
import { rng } from '../../../engine/runtime/random.js';
import { paintStroke } from './brush.js';

const RES = 1.25; // cached pieces are painted a little larger than drawn, so a push stays sharp

const stroke = (ctx, pts, o, ink) => paintStroke(ctx, pts, { haze: { alpha: 1 }, ...o }, ink);

function blob(ctx, cx, cy, rx, ry, r, color, alpha, rot = 0) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  const n = 26;
  const ph = [r.next() * 6.28, r.next() * 6.28];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + 0.12 * Math.sin(a * 3 + ph[0]) + 0.06 * Math.sin(a * 7 + ph[1]);
    const px = Math.cos(a) * rx * k;
    const py = Math.sin(a) * ry * k;
    const x = cx + px * Math.cos(rot) - py * Math.sin(rot);
    const y = cy + px * Math.sin(rot) + py * Math.cos(rot);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ------------------------------------------------------------------------------------------ still pieces

function paintMountains(ctx, W, H, o, ink, r) {
  const peaks = o.peaks ?? 3;
  const list = [];
  for (let i = 0; i < peaks; i++) {
    list.push({ cx: W * (0.12 + (0.76 * (i + 0.2 + r.next() * 0.6)) / peaks), h: H * (0.45 + 0.55 * r.next()), w: (W / peaks) * (0.5 + 0.55 * r.next()) });
  }
  const tone = o.tone ?? 0.8;
  const n = Math.max(48, Math.round(W / 5));
  const ph = [r.next() * 9, r.next() * 9, r.next() * 9];
  const ridge = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = W * u;
    let y = 0;
    for (const p of list) {
      const d = (x - p.cx) / p.w;
      y = Math.max(y, p.h * Math.exp(-d * d * 2.2) * (1 + 0.07 * Math.sin(d * 7 + ph[0])));
    }
    y += H * (0.03 * Math.sin(x / 41 + ph[1]) + 0.014 * Math.sin(x / 13 + ph[2]) + 0.06);
    // the range rises out of the mist at both ends, never cut off
    const ends = Math.min(1, u / 0.14) ** 0.8 * Math.min(1, (1 - u) / 0.14) ** 0.8;
    ridge.push([x, H - Math.min(H * 0.98, y * ends)]);
  }
  const top = Math.min(...ridge.map((p) => p[1]));
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (const [x, y] of ridge) ctx.lineTo(x, y);
    ctx.lineTo(W, H);
    ctx.closePath();
  };
  const mist = o.mist ?? 0.85;
  ctx.save();
  // the body: a pale wash, fading into the mist toward the foot
  const g = ctx.createLinearGradient(0, top, 0, H);
  g.addColorStop(0, ink);
  g.addColorStop(Math.max(0.05, 0.6 - mist * 0.4), ink);
  g.addColorStop(1, `${ink}00`);
  ctx.filter = 'blur(2px)';
  shape();
  ctx.globalAlpha = tone * 0.3;
  ctx.fillStyle = g;
  ctx.fill();
  // darker washes gathered under each crest, the way a wet brush leaves them
  ctx.filter = 'blur(7px)';
  ctx.globalAlpha = tone * 0.28;
  ctx.fillStyle = ink;
  ctx.beginPath();
  ridge.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  for (let i = ridge.length - 1; i >= 0; i--) {
    const depth = H * (0.05 + 0.07 * (0.5 + 0.5 * Math.sin(i * 0.23 + ph[0]))) * Math.min(1, (H - ridge[i][1]) / (H * 0.3));
    ctx.lineTo(ridge[i][0], ridge[i][1] + depth);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // the ridge: a dry brush in pieces, pressed on the crests and lifted between them
  const pieces = 3 + Math.floor(r.next() * 3);
  let at = 0;
  for (let k = 0; k < pieces; k++) {
    const len = Math.floor((ridge.length / pieces) * (0.7 + 0.5 * r.next()));
    const from = Math.min(ridge.length - 2, at + Math.floor(r.next() * 4));
    const to = Math.min(ridge.length - 1, from + len);
    at = to;
    if (to - from < 4) continue;
    stroke(ctx, ridge.slice(from, to + 1).filter((_, i) => i % 2 === 0), { key: `${o.key}:ridge${k}`, width: 2.5 + H * 0.007, tone: tone * 0.7, dry: 0.6, taperIn: 0.15, taperOut: 0.25 }, ink);
  }
  // texture strokes down the slopes, and moss dots on the crests
  const cun = Math.round(((o.cun ?? 1) * W) / 22);
  for (let k = 0; k < cun; k++) {
    const i = 2 + Math.floor(r.next() * (ridge.length - 4));
    const [x, y] = ridge[i];
    if (H - y < H * 0.12) continue;
    const slope = (ridge[i + 1][1] - ridge[i - 1][1]) / ((W / n) * 2);
    const len = H * (0.05 + 0.14 * r.next());
    const dir = slope > 0 ? 1 : -1;
    const sx = x + (r.next() - 0.5) * 10;
    const sy = y + H * (0.015 + 0.1 * r.next());
    stroke(ctx, [[sx, sy], [sx + dir * len * 0.3, sy + len * 0.55], [sx + dir * len * 0.42, sy + len]], { key: `${o.key}:cun${k}`, width: 1.5 + r.next() * 2.5, tone: tone * (0.25 + 0.3 * r.next()), dry: 0.8 }, ink);
  }
  const dots = Math.round(W / 60);
  ctx.save();
  ctx.fillStyle = ink;
  for (let k = 0; k < dots; k++) {
    const i = Math.floor(r.next() * ridge.length);
    const [x, y] = ridge[i];
    if (H - y < H * 0.15) continue;
    ctx.globalAlpha = tone * (0.45 + 0.4 * r.next());
    ctx.beginPath();
    ctx.ellipse(x + (r.next() - 0.5) * 8, y + r.next() * 5, 1.6 + r.next() * 3, 1.2 + r.next() * 2, r.next(), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function paintPine(ctx, W, H, o, ink, r) {
  const tone = o.tone ?? 0.85;
  // a leaning, twisting trunk with bark marks
  const lean = (r.next() - 0.5) * W * 0.3;
  const trunk = [];
  for (let i = 0; i <= 8; i++) {
    const v = i / 8;
    trunk.push([W / 2 + lean * v * v + Math.sin(v * 5 + r.next()) * W * 0.03, H - (H * 0.86) * v]);
  }
  stroke(ctx, trunk, { key: `${o.key}:trunk`, width: H * 0.05, tone: tone * 0.9, dry: 0.55, taperIn: 0.02, taperOut: 0.6, pressure: [1, 0.95, 0.9, 0.85, 0.8, 0.7, 0.55, 0.4, 0.2] }, ink);
  for (let k = 0; k < 9; k++) {
    const i = 1 + Math.floor(r.next() * 6);
    const [bx, by] = trunk[i];
    stroke(ctx, [[bx - H * 0.012, by], [bx + H * 0.01, by + H * 0.02]], { key: `${o.key}:bark${k}`, width: 2, tone: tone * 0.7, dry: 0.5 }, ink);
  }
  // branches, and the dark clouds of needles at their ends
  const tiers = 5 + Math.floor(r.next() * 2);
  for (let i = 0; i < tiers; i++) {
    const v = 0.3 + 0.62 * (i / (tiers - 1));
    const [sx, sy] = trunk[Math.min(8, Math.round(v * 8))];
    const side = i % 2 === 0 ? 1 : -1;
    const len = W * (0.2 + 0.18 * r.next()) * (1.1 - v * 0.5);
    const end = [sx + side * len, sy - H * (0.02 + 0.04 * r.next())];
    stroke(ctx, [[sx, sy], [sx + side * len * 0.45, sy + H * 0.015], end], { key: `${o.key}:br${i}`, width: H * 0.016, tone, dry: 0.5, taperOut: 0.4 }, ink);
    // needle clusters: fans of short dark strokes, layered
    const clusters = 2 + Math.floor(r.next() * 2);
    for (let c = 0; c < clusters; c++) {
      const cx = end[0] - side * len * (0.12 + 0.35 * c / clusters) + (r.next() - 0.5) * 10;
      const cy = end[1] - H * 0.02 + (r.next() - 0.5) * 8;
      const span = len * (0.32 + 0.18 * r.next());
      blob(ctx, cx, cy - H * 0.012, span * 0.55, H * 0.028, r, ink, tone * 0.22);
      for (let k = 0; k < 13; k++) {
        const a = -Math.PI / 2 + (k / 12 - 0.5) * 2.6;
        const l = span * (0.32 + 0.22 * r.next());
        const ox = cx + (k / 12 - 0.5) * span * 0.6;
        stroke(ctx, [[ox, cy], [ox + Math.cos(a) * l * 0.5, cy + Math.sin(a) * l * 0.32]], { key: `${o.key}:n${i}:${c}:${k}`, width: 1.8, tone: tone * (0.65 + 0.3 * r.next()), taperIn: 0.05, taperOut: 0.7 }, ink);
      }
    }
  }
}

function paintBare(ctx, W, H, o, ink, r) {
  const tone = o.tone ?? 0.85;
  let count = 0;
  const branch = (x, y, ang, len, width, depth) => {
    const bend = (r.next() - 0.5) * 0.5;
    const mx = x + Math.cos(ang + bend) * len * 0.5;
    const my = y + Math.sin(ang + bend) * len * 0.5;
    const ex = x + Math.cos(ang) * len;
    const ey = y + Math.sin(ang) * len;
    stroke(ctx, [[x, y], [mx, my], [ex, ey]], { key: `${o.key}:b${count++}`, width, tone, dry: 0.5, taperIn: 0.02, taperOut: depth === 0 ? 0.9 : 0.3 }, ink);
    if (depth <= 0 || count > 140) return;
    const kids = 2 + (r.next() < 0.35 ? 1 : 0);
    for (let k = 0; k < kids; k++) branch(ex, ey, ang + (k - (kids - 1) / 2) * (0.45 + 0.35 * r.next()), len * (0.62 + 0.12 * r.next()), width * 0.62, depth - 1);
  };
  branch(W / 2, H, -Math.PI / 2 + (r.next() - 0.5) * 0.2, H * 0.36, H * 0.05, 5);
}

function paintRound(ctx, W, H, o, ink, r) {
  const tone = o.tone ?? 0.8;
  stroke(ctx, [[W / 2, H], [W / 2 + (r.next() - 0.5) * W * 0.1, H * 0.55]], { key: `${o.key}:trunk`, width: H * 0.05, tone, dry: 0.5, taperOut: 0.3 }, ink);
  for (let k = 0; k < 26; k++) {
    const a = r.next() * Math.PI * 2;
    const d = Math.sqrt(r.next());
    blob(ctx, W / 2 + Math.cos(a) * d * W * 0.36, H * 0.36 + Math.sin(a) * d * H * 0.24, W * (0.06 + 0.08 * r.next()), H * (0.04 + 0.05 * r.next()), r, ink, tone * (0.18 + 0.3 * r.next()));
  }
}

function paintBamboo(ctx, W, H, o, ink, r) {
  const tone = o.tone ?? 0.85;
  const stalks = 3 + Math.floor(r.next() * 3);
  for (let s = 0; s < stalks; s++) {
    const x = W * (0.25 + 0.5 * r.next());
    const lean = (r.next() - 0.5) * W * 0.18;
    const nodes = 6 + Math.floor(r.next() * 4);
    const top = H * (0.02 + 0.3 * r.next());
    for (let i = 0; i < nodes; i++) {
      const y0 = H - ((H - top) * i) / nodes;
      const y1 = H - ((H - top) * (i + 1)) / nodes + 4;
      const x0 = x + lean * (i / nodes);
      const x1 = x + lean * ((i + 1) / nodes);
      stroke(ctx, [[x0, y0 - 3], [x1, y1]], { key: `${o.key}:s${s}:${i}`, width: H * 0.022 * (1 - i / (nodes * 2)), tone: tone * (s === 0 ? 1 : 0.6), dry: 0.3, taperIn: 0.05, taperOut: 0.05 }, ink);
    }
    for (let l = 0; l < 7; l++) {
      const i = 2 + Math.floor(r.next() * (nodes - 2));
      const lx = x + lean * (i / nodes);
      const ly = H - ((H - top) * i) / nodes;
      const side = r.next() < 0.5 ? -1 : 1;
      const len = H * (0.08 + 0.06 * r.next());
      const ang = side * (0.4 + 0.7 * r.next()) + Math.PI / 2 * (side > 0 ? 0 : 0);
      const ex = lx + side * Math.cos(ang - 0.6 * side) * len;
      const ey = ly + Math.abs(Math.sin(ang)) * len * 0.35;
      stroke(ctx, [[lx, ly], [ex, ey]], { key: `${o.key}:l${s}:${l}`, width: H * 0.016, tone, taperIn: 0.15, taperOut: 0.75 }, ink);
    }
  }
}

function paintRocks(ctx, W, H, o, ink, r) {
  const tone = o.tone ?? 0.8;
  const n = 2 + Math.floor(r.next() * 3);
  for (let i = 0; i < n; i++) {
    const cx = W * (0.2 + 0.6 * r.next());
    const rw = W * (0.18 + 0.2 * r.next());
    const rh = H * (0.35 + 0.4 * r.next());
    const cy = H - rh * 0.5;
    blob(ctx, cx, cy, rw, rh * 0.5, r, ink, tone * 0.28);
    const pts = [];
    for (let k = 0; k <= 8; k++) {
      const a = Math.PI + (k / 8) * Math.PI;
      pts.push([cx + Math.cos(a) * rw * (0.95 + 0.1 * r.next()), cy + Math.sin(a) * rh * 0.5 * (0.9 + 0.2 * r.next())]);
    }
    stroke(ctx, pts, { key: `${o.key}:edge${i}`, width: 3 + rh * 0.03, tone, dry: 0.55 }, ink);
    for (let k = 0; k < 4; k++) {
      const sx = cx + (r.next() - 0.5) * rw;
      const sy = cy - rh * 0.2 + r.next() * rh * 0.3;
      stroke(ctx, [[sx, sy], [sx + rw * 0.12, sy + rh * 0.18]], { key: `${o.key}:t${i}:${k}`, width: 2.5, tone: tone * 0.6, dry: 0.7 }, ink);
    }
  }
}

function paintHouse(ctx, W, H, o, ink, r) {
  const tone = o.tone ?? 0.85;
  const pavilion = o.kind === 'pavilion';
  const roofY = H * (pavilion ? 0.18 : 0.35);
  const eave = H * (pavilion ? 0.42 : 0.55);
  // the roof, with turned-up eaves
  stroke(ctx, [[W * 0.02, eave - H * 0.08], [W * 0.18, eave], [W * 0.5, roofY + H * 0.12], [W * 0.82, eave], [W * 0.98, eave - H * 0.08]], { key: `${o.key}:eave`, width: H * 0.03, tone, dry: 0.3 }, ink);
  ctx.save();
  ctx.globalAlpha = tone * 0.35;
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(W * 0.18, eave);
  ctx.lineTo(W * 0.5, roofY);
  ctx.lineTo(W * 0.82, eave);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  stroke(ctx, [[W * 0.5, roofY - H * 0.04], [W * 0.5, roofY + H * 0.05]], { key: `${o.key}:top`, width: H * 0.025, tone }, ink);
  // pillars or walls
  const posts = pavilion ? [0.24, 0.42, 0.58, 0.76] : [0.22, 0.78];
  for (const [i, px] of posts.entries()) stroke(ctx, [[W * px, eave + 2], [W * px, H * 0.97]], { key: `${o.key}:post${i}`, width: H * 0.018, tone, dry: 0.3, taperIn: 0.02, taperOut: 0.05 }, ink);
  if (!pavilion) {
    ctx.save();
    ctx.globalAlpha = tone * 0.12;
    ctx.fillStyle = ink;
    ctx.fillRect(W * 0.22, eave, W * 0.56, H * 0.97 - eave);
    ctx.globalAlpha = tone * 0.5;
    ctx.fillRect(W * 0.44, H * 0.7, W * 0.12, H * 0.27);
    ctx.restore();
  } else {
    stroke(ctx, [[W * 0.2, H * 0.78], [W * 0.8, H * 0.78]], { key: `${o.key}:rail`, width: H * 0.012, tone: tone * 0.8 }, ink);
  }
  stroke(ctx, [[W * 0.05, H * 0.985], [W * 0.95, H * 0.985]], { key: `${o.key}:ground`, width: H * 0.014, tone: tone * 0.6, dry: 0.6 }, ink);
}

function paintBridge(ctx, W, H, o, ink, r) {
  const tone = o.tone ?? 0.85;
  const arch = [];
  for (let i = 0; i <= 20; i++) {
    const u = i / 20;
    arch.push([W * u, H * (0.95 - 0.75 * Math.sin(Math.PI * u))]);
  }
  stroke(ctx, arch, { key: `${o.key}:deck`, width: H * 0.05, tone, dry: 0.35 }, ink);
  const under = arch.map(([x, y]) => [x, y + H * 0.12]).slice(3, 18);
  stroke(ctx, under, { key: `${o.key}:under`, width: H * 0.025, tone: tone * 0.7 }, ink);
  for (let i = 2; i < 19; i += 2) stroke(ctx, [[arch[i][0], arch[i][1]], [arch[i][0], arch[i][1] - H * 0.12]], { key: `${o.key}:rail${i}`, width: 2, tone: tone * 0.8 }, ink);
  stroke(ctx, arch.slice(2, 19).map(([x, y]) => [x, y - H * 0.12]), { key: `${o.key}:handrail`, width: 2.5, tone: tone * 0.8 }, ink);
}

function paintWall(ctx, W, H, o, ink, r) {
  const tone = o.tone ?? 0.8;
  const towers = o.towers ?? 2;
  // a wall riding a ridge, with towers and battlements: the frontier
  const ridge = [];
  for (let i = 0; i <= 30; i++) {
    const u = i / 30;
    ridge.push([W * u, H * (0.55 + 0.25 * Math.sin(u * 3.1 + r.next() * 0.2) * (o.wave ?? 1))]);
  }
  ctx.save();
  ctx.globalAlpha = tone * 0.3;
  ctx.fillStyle = ink;
  ctx.beginPath();
  ridge.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  for (let i = ridge.length - 1; i >= 0; i--) ctx.lineTo(ridge[i][0], ridge[i][1] + H * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  stroke(ctx, ridge, { key: `${o.key}:top`, width: H * 0.022, tone, dry: 0.4 }, ink);
  stroke(ctx, ridge.map(([x, y]) => [x, y + H * 0.12]), { key: `${o.key}:foot`, width: H * 0.015, tone: tone * 0.7, dry: 0.6 }, ink);
  ctx.save();
  ctx.globalAlpha = tone * 0.75;
  ctx.fillStyle = ink;
  for (let i = 1; i < ridge.length - 1; i++) ctx.fillRect(ridge[i][0] - W * 0.006, ridge[i][1] - H * 0.04, W * 0.012, H * 0.04);
  ctx.restore();
  for (let k = 0; k < towers; k++) {
    const i = Math.round(((k + 0.5) / towers) * ridge.length);
    const [x, y] = ridge[Math.min(ridge.length - 1, i)];
    const tw = W * 0.06;
    const th = H * 0.22;
    ctx.save();
    ctx.globalAlpha = tone * 0.45;
    ctx.fillStyle = ink;
    ctx.fillRect(x - tw / 2, y - th, tw, th + H * 0.1);
    ctx.restore();
    stroke(ctx, [[x - tw * 0.8, y - th], [x, y - th - H * 0.08], [x + tw * 0.8, y - th]], { key: `${o.key}:roof${k}`, width: H * 0.02, tone }, ink);
  }
}

// ------------------------------------------------------------------------------------------- moving pieces

function figure(ctx, o, ink, r) {
  const { x = 0, y = 0, h = 220, facing = 1, pose = 'stand', t = 0, tone = 0.9 } = o;
  const f = facing < 0 ? -1 : 1;
  const u = h;
  const robe = (o.robe ?? 0.45) * tone;
  const walk = pose === 'walk' ? Math.sin(t * Math.PI * 2 * 0.85) : 0;
  const sit = pose === 'sit';
  const lean = pose === 'bow' ? 0.42 : pose === 'walk' ? 0.06 : 0.02;
  // proportions of a robed figure: small head, narrow shoulders, a robe that widens to the hem
  const hemY = y - u * 0.02;
  const waistY = y - u * (sit ? 0.2 : 0.5);
  const hemW = u * (sit ? 0.42 : 0.17) * (1 + 0.05 * walk);
  ctx.save();
  ctx.translate(x, 0);
  ctx.scale(f, 1);
  // the lower robe
  ctx.save();
  ctx.globalAlpha = robe;
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.085, waistY);
  ctx.bezierCurveTo(-u * 0.11, waistY + (hemY - waistY) * 0.45, -hemW * 1.02 + walk * u * 0.03, hemY - u * 0.06, -hemW + walk * u * 0.04, hemY);
  ctx.quadraticCurveTo(walk * u * 0.02, hemY + u * 0.012, hemW + walk * u * 0.04, hemY - u * 0.005);
  ctx.bezierCurveTo(hemW * 0.95, hemY - u * 0.08, u * 0.1, waistY + (hemY - waistY) * 0.4, u * 0.08, waistY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  stroke(ctx, [[-u * 0.085, waistY], [-u * 0.11, waistY + (hemY - waistY) * 0.5], [-hemW + walk * u * 0.04, hemY]], { key: `${o.key}:fold-back`, width: u * 0.016, tone, dry: 0.45, taperIn: 0.1, taperOut: 0.4 }, ink);
  stroke(ctx, [[u * 0.02, waistY + u * 0.04], [u * 0.04 + walk * u * 0.02, waistY + (hemY - waistY) * 0.6], [u * 0.06 + walk * u * 0.04, hemY - u * 0.02]], { key: `${o.key}:fold`, width: u * 0.009, tone: tone * 0.7, dry: 0.5, taperIn: 0.2, taperOut: 0.6 }, ink);
  // shoes peeping out under the hem when walking or standing
  if (!sit) {
    for (const [i, side] of [-1, 1].entries()) {
      const fx = side * u * 0.05 + side * walk * u * 0.06;
      ctx.save();
      ctx.globalAlpha = tone;
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.ellipse(fx + u * 0.03, hemY + u * 0.004, u * 0.035, u * 0.013, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      void i;
    }
  }
  // the upper body turns about the waist when bowing
  ctx.translate(0, waistY);
  ctx.rotate(lean);
  const torso = sit ? u * 0.3 : u * 0.32;
  ctx.save();
  ctx.globalAlpha = robe * 1.1;
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.085, 0);
  ctx.quadraticCurveTo(-u * 0.1, -torso * 0.6, -u * 0.06, -torso);
  ctx.lineTo(u * 0.065, -torso);
  ctx.quadraticCurveTo(u * 0.1, -torso * 0.55, u * 0.08, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // belt
  stroke(ctx, [[-u * 0.09, -u * 0.01], [u * 0.085, u * 0.005]], { key: `${o.key}:belt`, width: u * 0.018, tone }, ink);
  // the wide sleeve and the hand
  const point = pose === 'point';
  const sleeveEnd = point ? [u * 0.3, -torso * 0.95] : [u * 0.1 + walk * u * 0.02, -torso * 0.25];
  ctx.save();
  ctx.globalAlpha = robe * 1.25;
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(-u * 0.02, -torso * 0.95);
  ctx.quadraticCurveTo(u * 0.08, -torso * 0.9, sleeveEnd[0] + u * 0.02, sleeveEnd[1] - u * 0.03);
  ctx.lineTo(sleeveEnd[0] - u * 0.01, sleeveEnd[1] + u * 0.06);
  ctx.quadraticCurveTo(u * 0.0, -torso * 0.35, -u * 0.04, -torso * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  stroke(ctx, [[-u * 0.02, -torso * 0.95], [u * 0.06, -torso * 0.85], [sleeveEnd[0] + u * 0.02, sleeveEnd[1] - u * 0.03]], { key: `${o.key}:sleeve`, width: u * 0.014, tone, dry: 0.4, taperOut: 0.5 }, ink);
  // the head, a little forward of the shoulders, with a topknot or a hat
  const head = [u * 0.015, -torso - u * 0.065];
  ctx.save();
  ctx.globalAlpha = tone * 0.9;
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.ellipse(head[0], head[1], u * 0.043, u * 0.052, 0.15, 0, Math.PI * 2);
  ctx.fill();
  if (!o.hat) {
    ctx.beginPath();
    ctx.ellipse(head[0] - u * 0.01, head[1] - u * 0.055, u * 0.018, u * 0.016, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  if (o.hat) {
    ctx.save();
    ctx.globalAlpha = tone * 0.85;
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(head[0] - u * 0.12, head[1] - u * 0.015);
    ctx.lineTo(head[0], head[1] - u * 0.1);
    ctx.lineTo(head[0] + u * 0.12, head[1] - u * 0.015);
    ctx.quadraticCurveTo(head[0], head[1] + u * 0.005, head[0] - u * 0.12, head[1] - u * 0.015);
    ctx.fill();
    ctx.restore();
  }
  if (o.beard) stroke(ctx, [[head[0] + u * 0.025, head[1] + u * 0.035], [head[0] + u * 0.04, head[1] + u * 0.08], [head[0] + u * 0.035, head[1] + u * 0.13]], { key: `${o.key}:beard`, width: u * 0.024, tone: tone * 0.55, dry: 0.75, taperIn: 0.2, taperOut: 0.85 }, ink);
  if (o.staff) {
    ctx.restore();
    ctx.save();
    // the staff stands in the near hand and reaches the ground
    const hx = x + f * (Math.cos(lean) * sleeveEnd[0] - Math.sin(lean) * sleeveEnd[1]) + f * u * 0.01;
    const hy = waistY + Math.sin(lean) * sleeveEnd[0] + Math.cos(lean) * sleeveEnd[1];
    stroke(ctx, [[hx + f * u * 0.005, hy - u * 0.25], [hx + f * u * 0.02, (hy + y) / 2], [hx + f * u * 0.04 + walk * u * 0.02, y]], { key: `${o.key}:staff`, width: u * 0.013, tone, dry: 0.3, taperIn: 0.02, taperOut: 0.02 }, ink);
  }
  ctx.restore();
}

function horse(ctx, o, ink, r) {
  const { x = 0, y = 0, h = 200, facing = 1, gait = 'stand', t = 0, tone = 0.9 } = o;
  const f = facing < 0 ? -1 : 1;
  const u = h; // the height at the withers
  const gallop = gait === 'gallop';
  const moving = gait === 'walk' || gallop;
  const rate = gallop ? 2.1 : 1.0;
  const amp = gallop ? 0.62 : 0.3;
  const cycle = t * rate;
  const bob = gallop ? Math.sin(cycle * Math.PI * 4) * u * 0.035 : moving ? Math.sin(cycle * Math.PI * 4) * u * 0.01 : 0;
  const P = (px, py) => [x + f * px * u, y + py * u + (py < -0.2 ? bob : 0)];
  const fill = (pts, alpha, blur = 0) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = ink;
    if (blur) ctx.filter = `blur(${blur}px)`;
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  // one leg: the upper part thick, the cannon thin, the hoof a dark dot; it swings about its top and its
  // knee folds while it is carried forward
  const leg = (key, top, phase, far, front) => {
    const c = (cycle + phase) % 1;
    const swing = moving ? amp * Math.sin(c * Math.PI * 2) : 0;
    const lifting = moving ? Math.max(0, Math.sin(c * Math.PI * 2 + Math.PI / 2)) : 0;
    const fold = lifting * (gallop ? 1.1 : 0.7) * (front ? 1 : -0.8);
    const upper = 0.34;
    const lower = 0.36;
    const a1 = swing;
    const a2 = swing - fold;
    const knee = [top[0] + Math.sin(a1) * upper, top[1] + Math.cos(a1) * upper];
    const hoof = [knee[0] + Math.sin(a2) * lower, Math.min(-0.005, knee[1] + Math.cos(a2) * lower)];
    const k = far ? 0.55 : 1;
    stroke(ctx, [P(top[0], top[1]), P((top[0] + knee[0]) / 2, (top[1] + knee[1]) / 2), P(knee[0], knee[1])], { key: `${key}:u`, width: u * (front ? 0.1 : 0.12), tone: tone * k, taperIn: 0.02, taperOut: 0.5 }, ink);
    stroke(ctx, [P(knee[0], knee[1]), P(hoof[0], hoof[1])], { key: `${key}:l`, width: u * 0.05, tone: tone * k, taperIn: 0.1, taperOut: 0.3, dry: 0.2 }, ink);
    const [hx, hy] = P(hoof[0] + 0.02, hoof[1]);
    ctx.save();
    ctx.globalAlpha = tone * k;
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(hx, hy, u * 0.035, u * 0.02, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  // the far-side legs first, paler
  const gaitPhase = gallop ? { lh: 0, rh: 0.1, lf: 0.45, rf: 0.55 } : { lh: 0, lf: 0.25, rh: 0.5, rf: 0.75 };
  leg(`${o.key}:rf`, [0.36, -0.68], gaitPhase.rf, true, true);
  leg(`${o.key}:rh`, [-0.4, -0.7], gaitPhase.rh, true, false);
  // the tail, streaming back
  const sway = Math.sin(cycle * Math.PI * 2 + 1) * (gallop ? 0.08 : 0.03);
  stroke(ctx, [P(-0.58, -0.92), P(-0.78, -0.88 + sway), P(-0.92, -0.62 + sway), P(-0.95, -0.38 + sway * 0.5)], { key: `${o.key}:tail`, width: u * 0.11, tone: tone * 0.85, dry: 0.75, taperIn: 0.15, taperOut: 0.55 }, ink);
  // the barrel: a wash between the back line and the belly, darker at the chest and the haunch
  const back = [P(-0.6, -0.94), P(-0.35, -0.99), P(-0.05, -0.95), P(0.25, -0.98), P(0.42, -1.04)];
  const belly = [P(0.42, -0.66), P(0.15, -0.6), P(-0.2, -0.6), P(-0.5, -0.66), P(-0.64, -0.8)];
  fill([...back, ...belly], tone * 0.55, 1.5);
  const blot = (cx, cy, rx, ry, alpha, key) => blob(ctx, ...P(cx, cy), rx * u, ry * u, rng('horse', o.key, key), ink, alpha);
  blot(0.33, -0.82, 0.17, 0.19, tone * 0.5, 'chest');
  blot(-0.45, -0.84, 0.19, 0.17, tone * 0.5, 'haunch');
  stroke(ctx, back, { key: `${o.key}:back`, width: u * 0.04, tone, dry: 0.45, taperIn: 0.2, taperOut: 0.1 }, ink);
  stroke(ctx, belly.slice(0, 4), { key: `${o.key}:belly`, width: u * 0.028, tone: tone * 0.7, dry: 0.6 }, ink);
  // the neck and head, raised more at a gallop
  const lift = gallop ? -0.06 : 0;
  const neck = [P(0.3, -0.98), P(0.52, -1.25 + lift), P(0.66, -1.42 + lift), P(0.78, -1.36 + lift), P(0.62, -1.12 + lift), P(0.48, -0.78)];
  fill(neck, tone * 0.62, 1.2);
  const head = [P(0.62, -1.43 + lift), P(0.76, -1.45 + lift), P(0.98, -1.18 + lift), P(0.95, -1.12 + lift), P(0.86, -1.13 + lift), P(0.7, -1.3 + lift)];
  fill(head, tone * 0.75, 0.8);
  stroke(ctx, [P(0.7, -1.43 + lift), P(0.69, -1.52 + lift)], { key: `${o.key}:ear`, width: u * 0.035, tone, taperOut: 0.8 }, ink);
  const [ex, ey] = P(0.76, -1.36 + lift);
  ctx.save();
  ctx.globalAlpha = tone;
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(ex, ey, u * 0.014, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // the mane along the crest, blown back
  for (let k = 0; k < 7; k++) {
    const q = k / 6;
    const [cx, cy] = [0.62 - q * 0.3, -1.4 + lift + q * 0.36];
    const blow = 0.08 + 0.03 * Math.sin(cycle * 6 + k);
    stroke(ctx, [P(cx, cy), P(cx - blow, cy - 0.02 + 0.02 * q)], { key: `${o.key}:mane${k}`, width: u * 0.035, tone: tone * 0.9, dry: 0.6, taperIn: 0.05, taperOut: 0.85 }, ink);
  }
  // the near-side legs over the body
  leg(`${o.key}:lh`, [-0.45, -0.72], gaitPhase.lh, false, false);
  leg(`${o.key}:lf`, [0.32, -0.7], gaitPhase.lf, false, true);
}

function birds(ctx, o, ink, r) {
  const { x = 0, y = 0, n = 5, spread = 260, t = 0, s = 18, tone = 0.85 } = o;
  for (let i = 0; i < n; i++) {
    const bx = x + (r.next() - 0.5) * spread + t * (o.speed ?? 40);
    const by = y + (r.next() - 0.5) * spread * 0.4 + Math.sin(t * 1.3 + i) * 6;
    const flap = Math.sin(t * (6 + r.next() * 2) + i * 1.7);
    const size = s * (0.7 + 0.6 * r.next());
    stroke(ctx, [[bx - size, by - size * 0.35 * flap], [bx - size * 0.35, by - size * 0.1], [bx, by]], { key: `${o.key}:a${i}`, width: size * 0.18, tone, taperIn: 0.1, taperOut: 0.2 }, ink);
    stroke(ctx, [[bx, by], [bx + size * 0.35, by - size * 0.1], [bx + size, by - size * 0.35 * flap]], { key: `${o.key}:b${i}`, width: size * 0.18, tone, taperIn: 0.2, taperOut: 0.1 }, ink);
  }
}

function grass(ctx, o, ink, r) {
  const { x = 0, y = 0, w = 400, h = 40, n = 18, t = 0, sway = 0.4, tone = 0.75 } = o;
  for (let i = 0; i < n; i++) {
    const gx = x + r.next() * w;
    const gh = h * (0.5 + r.next());
    const bend = (r.next() - 0.5) * 0.6 + Math.sin(t * 1.6 + gx * 0.01) * sway * 0.4;
    stroke(ctx, [[gx, y], [gx + bend * gh * 0.4, y - gh * 0.55], [gx + bend * gh, y - gh]], { key: `${o.key}:g${i}`, width: 2.5 + r.next() * 2, tone: tone * (0.6 + 0.4 * r.next()), taperIn: 0.05, taperOut: 0.85 }, ink);
  }
}

function water(ctx, o, ink, r) {
  const { x = 0, y = 0, w = 1920, h = 200, lines = 14, t = 0, flow = 12, tone = 0.45 } = o;
  for (let i = 0; i < lines; i++) {
    const ly = y + h * ((i + r.next() * 0.6) / lines);
    const len = w * (0.06 + 0.16 * r.next()) * (0.6 + (i / lines) * 0.8);
    const lx = x + ((r.next() * w + t * flow * (1 + i / lines)) % (w + len)) - len * 0.5;
    const pts = [];
    for (let k = 0; k <= 6; k++) pts.push([lx + (len * k) / 6, ly + Math.sin(k * 1.2 + i + t * 0.8) * 2.2]);
    stroke(ctx, pts, { key: `${o.key}:w${i}`, width: 1.6 + (i / lines) * 2.5, tone: tone * (0.4 + 0.6 * r.next()), dry: 0.5, taperIn: 0.3, taperOut: 0.3 }, ink);
  }
}

function boat(ctx, o, ink, r) {
  const { x = 0, y = 0, s = 160, t = 0, tone = 0.88 } = o;
  const rock = Math.sin(t * 1.2) * 0.04;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rock);
  stroke(ctx, [[-s * 0.5, -s * 0.12], [-s * 0.25, s * 0.04], [s * 0.25, s * 0.04], [s * 0.52, -s * 0.14]], { key: `${o.key}:hull`, width: s * 0.07, tone, taperIn: 0.1, taperOut: 0.1 }, ink);
  ctx.globalAlpha = tone * 0.4;
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(-s * 0.45, -s * 0.08);
  ctx.quadraticCurveTo(0, s * 0.1, s * 0.47, -s * 0.1);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  if (o.cabin !== false) stroke(ctx, [[-s * 0.2, -s * 0.06], [-s * 0.08, -s * 0.2], [s * 0.12, -s * 0.2], [s * 0.2, -s * 0.06]], { key: `${o.key}:cabin`, width: s * 0.03, tone }, ink);
  if (o.figure !== false) {
    figure(ctx, { key: `${o.key}:man`, x: s * 0.32, y: -s * 0.05, h: s * 0.42, pose: 'sit', hat: true, tone }, ink, r);
    stroke(ctx, [[s * 0.38, -s * 0.18], [s * 0.62, s * 0.12]], { key: `${o.key}:oar`, width: s * 0.015, tone }, ink);
  }
  ctx.restore();
}

function clouds(ctx, o, ink, r) {
  const { x = 0, y = 0, w = 600, h = 120, t = 0, drift = 8, tone = 0.18 } = o;
  for (let i = 0; i < 6; i++) {
    const cx = x + r.next() * w + t * drift;
    const cy = y + r.next() * h;
    blob(ctx, cx, cy, w * (0.12 + 0.12 * r.next()), h * (0.18 + 0.2 * r.next()), r, ink, tone * (0.5 + 0.5 * r.next()));
  }
}

// ------------------------------------------------------------------------------------------- the kit

/**
 * @param {object} painter the style's painter (asset, image, haze)
 * @param {() => { tokens, env, hazeOf }} get
 */
export function sceneryHelpers(painter, get) {
  const cache = new Map();
  const STILL = {
    mountains: { paint: paintMountains, w: 1.6, h: 0.5, wh: [2600, 520] },
    'tree:pine': { paint: paintPine, wh: [300, 420] },
    'tree:bare': { paint: paintBare, wh: [360, 420] },
    'tree:round': { paint: paintRound, wh: [320, 400] },
    'tree:bamboo': { paint: paintBamboo, wh: [260, 460] },
    rocks: { paint: paintRocks, wh: [360, 180] },
    house: { paint: paintHouse, wh: [320, 240] },
    bridge: { paint: paintBridge, wh: [420, 140] },
    wall: { paint: paintWall, wh: [1200, 300] },
  };

  // a still piece, painted once at its size and kept
  function still(kind, o) {
    const def = STILL[kind];
    const w = Math.round(o.w ?? (o.h ? (o.h * def.wh[0]) / def.wh[1] : def.wh[0]));
    const h = Math.round(o.h ?? def.wh[1]);
    const { tokens } = get();
    const id = `${kind}|${o.key}|${w}x${h}|${o.tone ?? ''}|${o.peaks ?? ''}|${o.cun ?? ''}|${o.mist ?? ''}|${o.kind ?? ''}|${o.towers ?? ''}|${o.color ?? ''}`;
    if (!cache.has(id)) {
      const c = makeCanvas(Math.ceil(w * RES), Math.ceil(h * RES));
      c.ctx.scale(RES, RES);
      def.paint(c.ctx, w, h, o, o.color ?? tokens.ink, rng('scenery', kind, o.key));
      cache.set(id, c.canvas);
    }
    return { img: cache.get(id), w, h };
  }

  const anchorBottom = (o, w, h) => ({ x: (o.x ?? 0) - w / 2, y: (o.y ?? 0) - h });

  function placeStill(kind, kit, { at }, o) {
    if (!o.key) throw new Error(`${kind} needs a key, so it is the same picture on every frame`);
    const { img, w, h } = still(kind, o);
    const z = o.z ?? 1;
    const pos = o.anchor === 'top-left' ? { x: o.x ?? 0, y: o.y ?? 0 } : anchorBottom(o, w, h);
    painter.asset(at(z), img, { x: pos.x, y: pos.y, w, h, alpha: o.alpha ?? 1, haze: get().hazeOf(z), reveal: o.reveal ?? 'none', p: o.p ?? 1, key: `${kind}:${o.key}`, flip: o.flip });
    return { x: pos.x, y: pos.y, w, h };
  }

  function live(fn) {
    return (kit, { at }, o = {}) => {
      if (!o.key) throw new Error('a scenery piece needs a key');
      const z = o.z ?? 1;
      const ctx = at(z);
      const { tokens, hazeOf } = get();
      ctx.save();
      ctx.globalAlpha *= (o.alpha ?? 1) * hazeOf(z).alpha;
      fn(ctx, o, o.color ?? tokens.ink, rng('scenery-live', fn.name, o.key));
      ctx.restore();
    };
  }

  const helpers = {
    mountains: (kit, info, o = {}) => placeStill('mountains', kit, info, { w: kit.size.w * 1.6, h: kit.size.h * 0.5, x: kit.size.w / 2, y: kit.size.h * 0.8, ...o }),
    tree: (kit, info, o = {}) => {
      const kind = o.kind ?? 'pine';
      if (kind === 'willow') return live(willow)(kit, info, o);
      return placeStill(`tree:${kind}`, kit, info, o);
    },
    rocks: (kit, info, o = {}) => placeStill('rocks', kit, info, o),
    house: (kit, info, o = {}) => placeStill('house', kit, info, o),
    bridge: (kit, info, o = {}) => placeStill('bridge', kit, info, o),
    wall: (kit, info, o = {}) => placeStill('wall', kit, info, o),
    figure: live(figure),
    horse: live(horse),
    birds: live(birds),
    grass: live(grass),
    water: live(water),
    boat: live(boat),
    clouds: live(clouds),
    moon: (kit, { at }, o = {}) => {
      const z = o.z ?? 3;
      const ctx = at(z);
      const { tokens, hazeOf } = get();
      const r = o.r ?? 70;
      const halo = o.halo ?? 4.5;
      // the moon is the paper left white: a pale wash around it, none on it
      const g = ctx.createRadialGradient(o.x ?? 0, o.y ?? 0, r * 0.98, o.x ?? 0, o.y ?? 0, r * halo);
      g.addColorStop(0, `${tokens.ink}00`);
      g.addColorStop(0.02, tokens.ink);
      g.addColorStop(1, `${tokens.ink}00`);
      ctx.save();
      ctx.globalAlpha = (o.tone ?? 0.22) * hazeOf(z).alpha;
      ctx.fillStyle = g;
      ctx.fillRect((o.x ?? 0) - r * halo, (o.y ?? 0) - r * halo, r * halo * 2, r * halo * 2);
      ctx.restore();
    },
    sun: (kit, { at }, o = {}) => {
      const z = o.z ?? 3;
      const ctx = at(z);
      const { tokens, hazeOf } = get();
      const r = o.r ?? 60;
      ctx.save();
      ctx.globalAlpha = (o.tone ?? 0.75) * hazeOf(z).alpha;
      ctx.filter = 'blur(1.5px)';
      ctx.fillStyle = o.color ?? tokens.seal;
      ctx.beginPath();
      ctx.arc(o.x ?? 0, o.y ?? 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },
  };

  function willow(ctx, o, ink, r) {
    const { x = 0, y = 0, h = 380, t = 0, sway = 0.5, tone = 0.8 } = o;
    stroke(ctx, [[x, y], [x - h * 0.03, y - h * 0.4], [x + h * 0.02, y - h * 0.72]], { key: `${o.key}:trunk`, width: h * 0.05, tone, dry: 0.5, taperOut: 0.4 }, ink);
    for (let b = 0; b < 4; b++) {
      const ang = -Math.PI / 2 + (b - 1.5) * 0.5;
      const sx = x + h * 0.01;
      const sy = y - h * (0.55 + 0.08 * b);
      const ex = sx + Math.cos(ang) * h * 0.3;
      const ey = sy + Math.sin(ang) * h * 0.25;
      stroke(ctx, [[sx, sy], [(sx + ex) / 2, (sy + ey) / 2 - h * 0.05], [ex, ey]], { key: `${o.key}:br${b}`, width: h * 0.015, tone, dry: 0.4 }, ink);
      for (let k = 0; k < 9; k++) {
        const u = 0.3 + 0.7 * r.next();
        const px = sx + (ex - sx) * u;
        const py = sy + (ey - sy) * u - h * 0.04 * Math.sin(Math.PI * u);
        const len = h * (0.25 + 0.35 * r.next());
        const s = Math.sin(t * 1.3 + k * 0.7 + b) * sway * len * 0.18;
        stroke(ctx, [[px, py], [px + s * 0.4, py + len * 0.5], [px + s, py + len]], { key: `${o.key}:s${b}:${k}`, width: 1.6, tone: tone * 0.75, taperIn: 0.05, taperOut: 0.7 }, ink);
      }
    }
  }

  return {
    helpers,
    image: () => undefined,
  };
}
