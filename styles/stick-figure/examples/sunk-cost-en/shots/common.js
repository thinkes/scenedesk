// What the shots share: the person (Mia), her chair, a few small drawings, and the label style.
const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
export const span = (f, a, b) => f.between(a, b, 'out');

/** A chair for a person seated at (x, y) of height h, facing `facing`. */
export function chair(k, { x, y, h, facing = 1, key = 'chair', z = 1, p = 1 }) {
  const seat = y - 0.22 * h + 0.03 * h;
  const back = x - facing * 0.1 * h;
  const w = Math.max(4, h * 0.028);
  k.stroke([[back, seat - 0.34 * h], [back, seat], [x + facing * 0.13 * h, seat]], { key: `${key}:seat`, width: w, color: k.tokens.ink3, z, progress: p < 1 ? p : undefined });
  k.stroke([[back, seat], [back, y]], { key: `${key}:leg1`, width: w, color: k.tokens.ink3, z });
  k.stroke([[x + facing * 0.13 * h, seat], [x + facing * 0.13 * h, y]], { key: `${key}:leg2`, width: w, color: k.tokens.ink3, z });
}

/** A label: small words in the label hand, written in as they are said. */
export function label(f, id, text, { x, y, size = 54, from, to, role = 'label', color, align = 'center', weight, z = 1 }) {
  return f.kit.text(id, text, { x, y, size, role, align, color, weight, z, reveal: 'write', p: f.between(from, to, 'linear') });
}

/** A simple delta-wing airliner, nose to the right, drawn as an outline. */
export function plane(k, { x, y, s = 1, key = 'plane', color, z = 1, tone = 1 }) {
  const P = (px, py) => [x + px * s, y + py * s];
  const body = [P(110, 0), P(60, -14), P(-90, -12), P(-120, -4), P(-90, 8), P(60, 12), P(110, 0)];
  const wing = [P(20, 8), P(-60, 62), P(-90, 62), P(-52, 10)];
  const fin = [P(-90, -12), P(-120, -44), P(-100, -44), P(-62, -12)];
  const width = Math.max(4, 5 * s);
  k.path(body, { key: `${key}:body`, closed: true, width, color: color ?? k.tokens.ink, z, tone });
  k.path(wing, { key: `${key}:wing`, closed: true, width, color: color ?? k.tokens.ink, z, tone });
  k.path(fin, { key: `${key}:fin`, closed: true, width, color: color ?? k.tokens.ink, z, tone });
}
export { clamp01 };
