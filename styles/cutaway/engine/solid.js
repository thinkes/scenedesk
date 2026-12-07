// The solids of the cutaway style: a small, pure 3D wireframe for technical line art. Parts are boxes, cylinders and
// cones (frustums), spheres and gears; a view turns them (yaw, pitch) and projects them orthographically. A part can
// come apart (explode), open up (a wedge cut away toward the viewer, its cut faces hatched) or be ghosted (seen
// through). Pure: runs in Node and in the page.
//
//   const view = makeView({ x, y, yaw, pitch, scale });
//   const parts = assemble(list, view, { explode, cut });   // parts in drawing order, each with its faces
//
// Object space: y up, units are scene units at scale 1. A part: { id, kind, size, at, rotate, explode, cut,
// cutAngle, cutAt, wall, ghost, tint, order, p }. size: box { w, h, d } | cylinder { r, h } | cone { r1, r2, h } |
// sphere { r } | gear { r, h, teeth }. Cylinders and cones stand on the y axis; `rotate` [x, y, z] degrees turns
// them (a shaft lying along x is rotate [0, 0, 90]).

const rad = (d) => (d * Math.PI) / 180;
const TAU = Math.PI * 2;
const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export const KINDS = ['box', 'cylinder', 'cone', 'sphere', 'gear'];

/** Turn a point about the x, then y, then z axes (degrees). */
export function rotate3([x, y, z], [rx = 0, ry = 0, rz = 0] = []) {
  let [a, b, c] = [x, y, z];
  if (rx) {
    const s = Math.sin(rad(rx));
    const k = Math.cos(rad(rx));
    [b, c] = [b * k - c * s, b * s + c * k];
  }
  if (ry) {
    const s = Math.sin(rad(ry));
    const k = Math.cos(rad(ry));
    [a, c] = [a * k + c * s, -a * s + c * k];
  }
  if (rz) {
    const s = Math.sin(rad(rz));
    const k = Math.cos(rad(rz));
    [a, b] = [a * k - b * s, a * s + b * k];
  }
  return [a, b, c];
}

/** Undo rotate3: the same turns, backwards. */
export function unrotate3(p, [rx = 0, ry = 0, rz = 0] = []) {
  return rotate3(rotate3(rotate3(p, [0, 0, -rz]), [0, -ry, 0]), [-rx, 0, 0]);
}

/**
 * A view: yaw turns the scene about the vertical, pitch tilts it toward the viewer (positive looks down on it),
 * scale sizes it, and (x, y) is where the origin lands in the frame.
 */
export function makeView({ x = 960, y = 540, yaw = -30, pitch = 22, scale = 1 } = {}) {
  const cy = Math.cos(rad(yaw));
  const sy = Math.sin(rad(yaw));
  const cp = Math.cos(rad(pitch));
  const sp = Math.sin(rad(pitch));
  const eye = ([px, py, pz]) => {
    const x1 = px * cy + pz * sy;
    const z1 = -px * sy + pz * cy;
    return [x1, py * cp - z1 * sp, py * sp + z1 * cp];
  };
  return {
    x, y, yaw, pitch, scale,
    eye,
    /** A point in the frame, and its nearness (larger is nearer the viewer). */
    project(p) {
      const [ex, ey, ez] = eye(p);
      return [x + ex * scale, y - ey * scale, ez];
    },
    /** How much a direction faces the viewer (positive: toward). */
    facing: (n) => eye(n)[2],
    /** The direction toward the viewer, in scene space. */
    toward: [-sy * cp, sp, cy * cp],
  };
}

// ----------------------------------------------------------------------------------------------- primitives
//
// A face: { pts: [[x, y, z]…], normal, kind: 'face' | 'section' | 'inside', edges: [[i, j, crease]] }. A crease is
// a sharp edge, drawn wherever it is seen; a smooth edge (between two facets of a curved surface) only where it is
// the part's outline.

const quad = (pts, normal, kind = 'face', creases = [true, true, true, true]) => ({ pts, normal, kind, edges: creases.map((c, i) => [i, (i + 1) % 4, c]) });

function box({ w = 100, h = 100, d = 100 }) {
  const X = w / 2;
  const Y = h / 2;
  const Z = d / 2;
  return [
    quad([[-X, -Y, Z], [X, -Y, Z], [X, Y, Z], [-X, Y, Z]], [0, 0, 1]),
    quad([[X, -Y, -Z], [-X, -Y, -Z], [-X, Y, -Z], [X, Y, -Z]], [0, 0, -1]),
    quad([[X, -Y, Z], [X, -Y, -Z], [X, Y, -Z], [X, Y, Z]], [1, 0, 0]),
    quad([[-X, -Y, -Z], [-X, -Y, Z], [-X, Y, Z], [-X, Y, -Z]], [-1, 0, 0]),
    quad([[-X, Y, Z], [X, Y, Z], [X, Y, -Z], [-X, Y, -Z]], [0, 1, 0]),
    quad([[-X, -Y, -Z], [X, -Y, -Z], [X, -Y, Z], [-X, -Y, Z]], [0, -1, 0]),
  ];
}

/**
 * A frustum on the y axis (a cylinder when r1 = r2, a cone when r2 = 0), hollow when `wall` > 0, with the wedge
 * from angle `from` to `to` (radians about y, from +x toward +z) cut away when given.
 */
function frustum({ r1 = 50, r2 = 50, h = 100, wall = 0, n = 32, from = 0, to = 0 }) {
  const Y = h / 2;
  const cut = to > from + 1e-6;
  const start = cut ? to : 0;
  const span = cut ? TAU - (to - from) : TAU;
  const k = cut ? Math.max(2, Math.round((n * span) / TAU)) : n;
  const angles = Array.from({ length: k + 1 }, (_, i) => start + (span * i) / k);
  const ring = (r, y, a) => [Math.cos(a) * r, y, Math.sin(a) * r];
  const slope = (r1 - r2) / h;
  const i1 = Math.max(0, r1 - wall);
  const i2 = Math.max(0, r2 - wall);
  const faces = [];
  for (let i = 0; i < k; i++) {
    const [a, b] = [angles[i], angles[i + 1]];
    const m = (a + b) / 2;
    // the outside: rims are sharp, the seams between facets smooth
    faces.push(quad([ring(r1, -Y, a), ring(r1, -Y, b), ring(r2, Y, b), ring(r2, Y, a)], norm([Math.cos(m), slope, Math.sin(m)]), 'face', [true, false, true, false]));
    if (wall > 0) faces.push(quad([ring(i1, -Y, b), ring(i1, -Y, a), ring(i2, Y, a), ring(i2, Y, b)], norm([-Math.cos(m), -slope, -Math.sin(m)]), 'inside', [true, false, true, false]));
  }
  // the caps: discs, or rings for a hollow part; the rims belong to the sides
  for (const [r, ri, y, ny] of [[r2, i2, Y, 1], [r1, i1, -Y, -1]]) {
    if (r <= 0) continue;
    if (wall > 0) {
      for (let i = 0; i < k; i++) faces.push(quad([ring(r, y, angles[i]), ring(r, y, angles[i + 1]), ring(ri, y, angles[i + 1]), ring(ri, y, angles[i])], [0, ny, 0], 'face', [false, false, false, false]));
      continue;
    }
    const rim = (cut ? angles : angles.slice(0, -1)).map((a) => ring(r, y, a));
    const pts = cut ? [[0, y, 0], ...rim] : rim;
    faces.push({ pts, normal: [0, ny, 0], kind: 'face', edges: pts.map((_, i) => [i, (i + 1) % pts.length, false]) });
  }
  // the cut faces, from the axis (or the inner wall) to the rim, each facing into the wedge
  if (cut) {
    for (const [a, sign] of [[from, 1], [to, -1]]) {
      const into = [-Math.sin(a) * sign, 0, Math.cos(a) * sign];
      faces.push(quad([ring(wall > 0 ? i1 : 0, -Y, a), ring(r1, -Y, a), ring(r2, Y, a), ring(wall > 0 ? i2 : 0, Y, a)], into, 'section'));
    }
  }
  return faces;
}

function sphere({ r = 50, n = 20 }) {
  const rows = Math.max(6, Math.round(n / 2));
  const at = (i, j) => {
    const th = (i / rows) * Math.PI - Math.PI / 2;
    const ph = (j / n) * TAU;
    return [Math.cos(th) * Math.cos(ph) * r, Math.sin(th) * r, Math.cos(th) * Math.sin(ph) * r];
  };
  const faces = [];
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < n; j++) {
      const pts = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)];
      faces.push(quad(pts, norm(pts.reduce((s, p) => add(s, p), [0, 0, 0])), 'face', [false, false, false, false]));
    }
  }
  return faces;
}

function gear({ r = 60, h = 20, teeth = 12, depth = 0.18 }) {
  const Y = h / 2;
  const outline = [];
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU;
    const step = TAU / teeth;
    for (const [u, rr] of [[0, r * (1 - depth)], [0.18, r], [0.5, r], [0.68, r * (1 - depth)]]) outline.push([Math.cos(a + step * u) * rr, Math.sin(a + step * u) * rr]);
  }
  const m = outline.length;
  const faces = outline.map(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % m];
    return quad([[ax, -Y, az], [bx, -Y, bz], [bx, Y, bz], [ax, Y, az]], norm([bz - az, 0, -(bx - ax)]));
  });
  const top = outline.map(([x, z]) => [x, Y, z]);
  const bottom = [...outline].reverse().map(([x, z]) => [x, -Y, z]);
  faces.push({ pts: top, normal: [0, 1, 0], kind: 'face', edges: top.map((_, i) => [i, (i + 1) % m, true]) });
  faces.push({ pts: bottom, normal: [0, -1, 0], kind: 'face', edges: bottom.map((_, i) => [i, (i + 1) % m, true]) });
  return faces;
}

/** A part's faces in its own space. `cutAngles` { from, to } opens a cylinder's or a cone's wedge. */
export function partFaces(part, cutAngles = {}) {
  const s = part.size ?? {};
  switch (part.kind) {
    case 'box':
      return box(s);
    case 'cylinder':
      return frustum({ r1: s.r, r2: s.r, h: s.h, wall: part.wall, n: s.n, ...cutAngles });
    case 'cone':
      return frustum({ r1: s.r1 ?? s.r, r2: s.r2 ?? 0, h: s.h, wall: part.wall, n: s.n, ...cutAngles });
    case 'sphere':
      return sphere(s);
    case 'gear':
      return gear(s);
    default:
      throw new Error(`a cutaway part's kind is ${KINDS.join(', ')}, not '${part.kind}'`);
  }
}

// ----------------------------------------------------------------------------------------------- the assembly

/** Where a part's own point is in the scene: turned, placed, and pushed out as far as the explosion has gone. */
export function placePoint(part, p, explode = 0) {
  const off = part.explode ? scale3(part.explode, clamp01(explode)) : [0, 0, 0];
  return add(add(rotate3(p, part.rotate), part.at ?? [0, 0, 0]), off);
}

const vkey = (p) => p.map((v) => v.toFixed(2)).join(',');
const ekey = (a, b) => {
  const [x, y] = [vkey(a), vkey(b)].sort();
  return `${x}|${y}`;
};

function boxOf(points) {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const p of points) for (let i = 0; i < 3; i++) {
    lo[i] = Math.min(lo[i], p[i]);
    hi[i] = Math.max(hi[i], p[i]);
  }
  return { lo, hi };
}
const inside = (p, b) => p.every((v, i) => v >= b.lo[i] - 1e-6 && v <= b.hi[i] + 1e-6);
const overlap2 = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
const container = (P) => Boolean(P.part.cut || P.part.wall > 0 || P.part.ghost);

/**
 * Should part A be drawn before part B, neither holding the other? Two parts whose boxes are apart along an axis
 * are ordered by which side of the gap the viewer is on; otherwise the farther centre first.
 */
function before(A, B, toward) {
  let axis = -1;
  for (let i = 0; i < 3; i++) {
    const apart = A.box.hi[i] <= B.box.lo[i] + 1e-6 || B.box.hi[i] <= A.box.lo[i] + 1e-6;
    if (apart && Math.abs(toward[i]) > 1e-3 && (axis < 0 || Math.abs(toward[i]) > Math.abs(toward[axis]))) axis = i;
  }
  if (axis >= 0) {
    const bBeyond = B.box.lo[axis] >= A.box.hi[axis] - 1e-6;
    return toward[axis] > 0 ? bBeyond : !bBeyond;
  }
  return A.depth < B.depth;
}

/**
 * Must node A be drawn before node B? A container (cut open, hollow or ghosted) that holds other parts is two
 * nodes: its faces behind what it holds (drawn first) and its faces in front of it (drawn after).
 */
function precedes(A, B, toward) {
  if (A.id === B.id) return A.half === 'back';
  if (A.held.includes(B.id)) return A.half === 'back';
  if (B.held.includes(A.id)) return B.half === 'front';
  return before(A, B, toward);
}

/**
 * The parts placed, projected and put in drawing order, far to near. explode (0 → 1) pushes each part along its
 * `explode` vector; cut (0 → 1) opens the wedge of every part with `cut: true`, up to `cutAngle` degrees (100 by
 * default), facing the viewer unless `cutAt` (degrees) says where. Each entry: { id, part, faces, centre, half },
 * its faces in drawing order, each { kind, screen, depth, front, eyeNormal, lines: [{ a, b, heavy }], hidden }:
 * lines are the edges seen (heavy on the outline), hidden the sharp edges of faces turned away. A container that
 * holds other parts comes twice (half 'back', then 'front'), its faces shared between the two.
 */
export function assemble(list, view, { explode = 0, cut = 0 } = {}) {
  const placed = list.map((part, index) => {
    if (!KINDS.includes(part.kind)) throw new Error(`a cutaway part's kind is ${KINDS.join(', ')}, not '${part.kind}'`);
    let cutAngles = {};
    const open = part.cut ? clamp01(part.cutP ?? cut) * rad(part.cutAngle ?? 100) : 0;
    if (open > 1e-3) {
      const back = unrotate3(view.toward, part.rotate);
      const mid = part.cutAt !== undefined ? rad(part.cutAt) : Math.atan2(back[2], back[0]);
      cutAngles = { from: mid - open / 2, to: mid + open / 2 };
    }
    const e = part.explodeP ?? explode;
    const faces = partFaces(part, cutAngles).map((f) => {
      const world = f.pts.map((q) => placePoint(part, q, e));
      const proj = world.map((q) => view.project(q));
      const normal = rotate3(f.normal, part.rotate);
      const depths = proj.map((q) => q[2]);
      return {
        kind: f.kind, world, edges: f.edges, normal,
        screen: proj.map((q) => [q[0], q[1]]),
        depth: depths.reduce((s, d) => s + d, 0) / depths.length,
        far: Math.min(...depths),
        front: view.facing(normal) > 1e-6,
        eyeNormal: view.eye(normal),
      };
    });
    // which faces see each edge: an edge between a face turned toward the viewer and one turned away is the outline
    const seen = new Map();
    for (const f of faces) for (const [i, j] of f.edges) {
      const k = ekey(f.world[i], f.world[j]);
      const s = seen.get(k) ?? { front: 0, back: 0 };
      s[f.front ? 'front' : 'back']++;
      seen.set(k, s);
    }
    for (const f of faces) {
      f.lines = [];
      f.hidden = [];
      for (const [i, j, crease] of f.edges) {
        if (vkey(f.world[i]) === vkey(f.world[j])) continue;
        const s = seen.get(ekey(f.world[i], f.world[j]));
        const outline = (s.front > 0 && s.back > 0) || s.front + s.back === 1;
        if (f.front && (crease || outline)) f.lines.push({ a: f.screen[i], b: f.screen[j], heavy: outline });
        else if (!f.front && crease) f.hidden.push({ a: f.screen[i], b: f.screen[j] });
      }
    }
    faces.sort((a, b) => a.far - b.far || a.depth - b.depth);
    const xs = faces.flatMap((f) => f.screen.map((q) => q[0]));
    const ys = faces.flatMap((f) => f.screen.map((q) => q[1]));
    const centre = placePoint(part, [0, 0, 0], e);
    return {
      id: part.id ?? `part${index}`, index, part, faces, centre,
      depth: view.project(centre)[2],
      box: boxOf(faces.flatMap((f) => f.world)),
      rect: { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) },
    };
  });
  // a container holding other parts splits at the nearest of them: its faces behind, then them, then its faces in front
  const nodes = placed.flatMap((P) => {
    const held = container(P) ? placed.filter((B) => B !== P && inside(B.centre, P.box)) : [];
    if (!held.length) return [{ ...P, half: null, held: [] }];
    const line = Math.min(...held.map((B) => B.depth));
    const ids = held.map((B) => B.id);
    return [
      { ...P, half: 'back', held: ids, faces: P.faces.filter((f) => f.depth <= line) },
      { ...P, half: 'front', held: ids, faces: P.faces.filter((f) => f.depth > line) },
    ];
  });
  // the drawing order: by `order` first, then far to near, corrected wherever two parts overlap on screen
  const out = [];
  const groups = [...new Set(nodes.map((p) => p.part.order ?? 0))].sort((a, b) => a - b);
  for (const g of groups) {
    const left = nodes.filter((p) => (p.part.order ?? 0) === g).sort((a, b) => a.depth - b.depth || a.index - b.index);
    while (left.length) {
      // the first node that no other node left must come before (in a cycle, the farthest)
      const i = left.findIndex((A) => !left.some((B) => B !== A && (A.id === B.id || overlap2(A.rect, B.rect)) && precedes(B, A, view.toward)));
      out.push(...left.splice(Math.max(0, i), 1));
    }
  }
  return out;
}
