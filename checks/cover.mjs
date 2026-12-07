// The cover check (§6.13): in every format, each text on the cover lies inside the safe area, a centred text is
// centred within 1 % of the width, and no two texts overlap.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { renderStill } from '../engine/render/still.mjs';

const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** The problems with one format's cover: its texts, frame and safe area. */
export function coverProblems({ texts, size, safe, preset }) {
  const s = { x: size.w * safe.left, y: size.h * safe.top, x2: size.w * (1 - safe.right), y2: size.h * (1 - safe.bottom) };
  const out = [];
  for (const t of texts) {
    const b = t.box;
    if (b.x < s.x - 0.5 || b.y < s.y - 0.5 || b.x + b.w > s.x2 + 0.5 || b.y + b.h > s.y2 + 0.5) out.push(`${preset}: "${t.text}" (${t.id}) crosses the safe area`);
    if ((t.align ?? 'center') === 'center' && Math.abs(b.x + b.w / 2 - size.w / 2) > size.w * 0.01) out.push(`${preset}: "${t.text}" is ${Math.round(b.x + b.w / 2 - size.w / 2)} px off centre`);
  }
  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) if (overlap(texts[i].box, texts[j].box)) out.push(`${preset}: "${texts[i].text}" and "${texts[j].text}" overlap`);
  }
  return out;
}

export async function coverCheck(film, preset) {
  return coverProblems(await renderStill(film, { preset, out: join(film.dir, 'review', 'covers', `cover-${preset.replace(':', 'x')}.png`) }));
}

export async function run(film) {
  if (!existsSync(join(film.dir, 'cover.js'))) return { name: 'cover', status: 'info', summary: 'the film has no cover.js yet', items: [] };
  const formats = film.settings.presets?.length ? film.settings.presets : [film.json.preset];
  const items = [];
  for (const preset of formats) items.push(...(await coverCheck(film, preset)).map((message) => ({ preset, message })));
  return {
    name: 'cover',
    status: items.length ? 'fail' : 'pass',
    summary: items.length ? items.map((i) => i.message).join('; ') : `the cover is inside the safe area in ${formats.join(', ')}`,
    items,
  };
}
