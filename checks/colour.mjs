// Colour tags: the finished film says what it is, so players show it as rendered: BT.709 primaries, transfer and
// matrix, limited (tv) range, 4:2:0.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { probeVideo } from '../lib/ffmpeg.mjs';

const WANT = { color_primaries: 'bt709', color_transfer: 'bt709', color_space: 'bt709', color_range: 'tv', pix_fmt: 'yuv420p' };

export async function run(film) {
  const file = [join(film.dir, 'out', 'film.mp4'), join(film.dir, 'out', 'picture.mp4')].find(existsSync);
  if (!file) return { name: 'colour', status: 'info', summary: 'no rendered film yet', items: [] };
  const info = await probeVideo(file);
  const items = Object.entries(WANT).filter(([k, v]) => info[k] !== v).map(([k, v]) => ({ tag: k, want: v, got: info[k] ?? null }));
  return { name: 'colour', status: items.length ? 'fail' : 'pass', summary: items.length ? items.map((i) => `${i.tag} is ${i.got}, not ${i.want}`).join('; ') : 'BT.709, limited range, 4:2:0', items };
}
