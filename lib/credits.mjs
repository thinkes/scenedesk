// The film's credits (out/CREDITS.md): who and what made it, with licences. creditFacts() is what the credits
// check requires the file to name; writeCredits() writes it.
//   Narration     provider and model, or "recorded by the author"
//   AI-generated  image provider and model, with counts
//   Music         title, author, licence, URL and attribution
//   Sounds        the scenedesk sound pack (CC0), sounds made in code, every CC BY sound with its attribution
//   Fonts         name and licence
//   Real material source and licence of found and imported pictures
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fontMap, filmFonts } from '../engine/render/page-settings.mjs';
import { home, libRoot } from './home.mjs';

const readJson = (file, fallback) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : fallback);
const FOUND = new Set(['museum', 'cma', 'aic', 'met', 'import', 'own', 'found']);
const CODE = new Set(['code', 'scenery']);

/** @returns {{ narration: object[], ai: object[], music: object[], sounds: object[], fonts: object[], material: object[] }} */
export function creditFacts(film) {
  const voices = Object.values(readJson(join(film.dir, 'voice', 'voice.json'), {}));
  const narration = [];
  for (const v of voices) {
    const name = v.provider === 'recording' ? 'recorded by the author' : v.provider === 'system' ? `a synthetic voice made on the computer (${v.model})` : `${v.provider} ${v.model}`;
    if (!narration.some((n) => n.name === name)) narration.push({ name, provider: v.provider, model: v.model, voice: v.voice });
  }
  const assets = Object.entries(readJson(join(film.dir, 'art', 'manifest.json'), { assets: {} }).assets ?? {});
  const ai = [];
  const material = [];
  for (const [name, a] of assets) {
    const provider = a.provider ?? 'unknown';
    if (FOUND.has(provider) || a.source) material.push({ name, title: a.title ?? name, source: a.source ?? provider, licence: a.licence ?? 'unknown', credit: a.credit ?? '' });
    else if (!CODE.has(provider)) {
      const key = `${provider} ${a.model ?? ''}`.trim();
      const row = ai.find((r) => r.name === key);
      if (row) row.count++;
      else ai.push({ name: key, provider, model: a.model ?? null, count: 1 });
    }
  }
  const licences = readJson(join(film.dir, 'music', 'licenses.json'), {});
  const music = readJson(join(film.dir, 'music', 'cues.json'), []).map((c) => ({ name: licences[c.file]?.title ?? c.file, file: c.file, ...(licences[c.file] ?? {}) }));
  const used = new Set([...readJson(join(film.dir, 'sound', 'foley.json'), []).map((p) => p.sound), ...readJson(join(film.dir, 'sound', 'beds.plan.json'), []).map((b) => b.sound)]);
  const sounds = [];
  for (const s of used) {
    if (s.startsWith('synth:')) {
      if (!sounds.some((x) => x.name === 'sounds made in code by scenedesk')) sounds.push({ name: 'sounds made in code by scenedesk', licence: 'CC0-1.0' });
    } else if (s.startsWith('pack:')) {
      if (!sounds.some((x) => x.name === 'the scenedesk sound pack')) sounds.push({ name: 'the scenedesk sound pack', licence: 'CC0-1.0' });
    } else if (s.startsWith('user:')) {
      const rel = s.slice(5);
      const item = !rel.includes('/') && !rel.includes('\\')
        ? readJson(join(film.dir, 'library', 'sound', rel, 'item.json'), null) ?? readJson(join(home().root, 'library', 'sound', rel, 'item.json'), null)
        : null;
      sounds.push({ name: rel, licence: item?.licence ?? 'your own', attribution: item?.attribution ?? '' });
    }
  }
  const map = fontMap(libRoot());
  const fonts = [...new Set(Object.values(filmFonts(film)))].map((family) => ({ name: family, licence: map[family]?.licence ?? 'unknown', author: map[family]?.author ?? '' }));
  return { narration, ai, music, sounds, fonts, material };
}

/** The names CREDITS.md must contain. */
export function requiredCredits(film) {
  const f = creditFacts(film);
  return [...f.narration, ...f.ai, ...f.music, ...f.sounds.filter((s) => s.licence !== 'CC0-1.0'), ...f.fonts, ...f.material].map((x) => x.name);
}

export async function writeCredits(film) {
  const f = creditFacts(film);
  const sayNotice = (n) => (n.provider === 'system' && String(n.model ?? '').startsWith('say:')
    ? ' — personal non-commercial local drafts only (Apple macOS SLA forbids public sharing or redistribution)'
    : '');
  const lines = [`# ${film.json.title}`, '', '## Narration', ''];
  lines.push(...(f.narration.length ? f.narration.map((n) => `- ${n.name}${n.voice && n.provider !== 'recording' ? ` (voice: ${n.voice})` : ''}${sayNotice(n)}`) : ['- none']));
  lines.push('', '## AI-generated material', '');
  lines.push(...(f.ai.length ? f.ai.map((a) => `- ${a.name}: ${a.count} picture(s)`) : ['- none']));
  lines.push('', '## Music', '');
  lines.push(...(f.music.length ? f.music.map((m) => `- ${m.name}, by ${m.author ?? 'unknown'}, ${m.licence ?? 'licence unknown'}${m.url ? `, ${m.url}` : ''}${m.attribution ? `. ${m.attribution}` : ''}`) : ['- none']));
  lines.push('', '## Sounds', '');
  lines.push(...(f.sounds.length ? f.sounds.map((s) => `- ${s.name} (${s.licence})${s.attribution ? `: ${s.attribution}` : ''}`) : ['- none']));
  lines.push('', '## Fonts', '');
  lines.push(...f.fonts.map((x) => `- ${x.name}${x.author ? `, by ${x.author}` : ''} (${x.licence})`));
  lines.push('', '## Real material', '');
  lines.push(...(f.material.length ? f.material.map((m) => `- ${m.title}${m.title !== m.name ? ` (${m.name})` : ''}: ${m.source}, ${m.licence}${m.credit ? `. ${m.credit}` : ''}`) : ['- none']));
  await mkdir(join(film.dir, 'out'), { recursive: true });
  const file = join(film.dir, 'out', 'CREDITS.md');
  await writeFile(file, `${lines.join('\n')}\n`);
  return file;
}
