// Images: the stored checks of every picture in the art manifest (text found by OCR, a clean border on cut-outs,
// colours near the palette). Pictures made in code or found in a museum have nothing to check for text from a
// generator, and are listed as such.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export async function run(film) {
  const file = join(film.dir, 'art', 'manifest.json');
  if (!existsSync(file)) return { name: 'images', status: 'info', summary: 'no pictures in art/manifest.json', items: [] };
  const assets = Object.entries(JSON.parse(readFileSync(file, 'utf8')).assets ?? {});
  const items = assets.map(([name, a]) => {
    const c = a.checks;
    if (!Array.isArray(c) || c.length === 0) return { name, status: 'n/a', provider: a.provider ?? null, message: `${name}: no stored checks (${a.provider ?? 'imported'})` };
    const bad = c.filter((x) => x.ok === false);
    return { name, status: bad.length ? 'fail' : 'pass', provider: a.provider ?? null, message: bad.length ? `${name}: ${bad.map((x) => x.detail).join('; ')}` : `${name}: ${c.map((x) => x.check).join(', ')} pass` };
  });
  const fails = items.filter((i) => i.status === 'fail');
  return {
    name: 'images',
    status: fails.length ? 'fail' : 'pass',
    summary: fails.length ? fails.map((i) => i.message).join('; ') : `${items.length} picture(s); ${items.filter((i) => i.status === 'pass').length} checked and passing`,
    items,
  };
}
