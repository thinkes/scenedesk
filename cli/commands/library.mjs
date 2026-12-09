// `scenedesk library`: the presets, recipes and sounds films reuse (§6.15).
//   search <words> [--kind k] [--style s] [--genre g] [--mood m] [--means m] [--film dir]   find items and sounds
//   show <id> [--film dir]                         an item, its parameters, what it shadows
//   validate [--film dir]                          check every item in reach
//   use <film> <id>                                copy an item into the film's own library/ (so it travels with it)
//   promote <film> <shot>:<camera|light|atmosphere|transition> --id --title --purpose --avoid
//   promote --sound <file> --id <id> --layer <layer> --licence own-cc0|cc0|cc-by [--attribution …]
//   pack <ids…> --out <file.scenedesk-pack>          share items and sounds
//   install <file.scenedesk-pack>                    add a pack to your library
//   build-sounds --synth                           build sound pack v1's sounds made in code
//   build-sounds <folder> --list <list.json> [--name pack]   build a pack from recordings (see docs/library.md)
//   audio-dir [<folder> | --clear]                 point user: sounds and music at your local audio folder
//   preview <id> [--kind k] [--film dir]           a short clip of the item at work (a sound: its audio)
//   gallery [--style s] [--kind k,…] [--film dir]  every item's preview, and the gallery page
import { existsSync, readFileSync } from 'node:fs';
import { cp } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { buildSoundPack } from '../../audio/pack.mjs';
import { SYNTH_PACK } from '../../audio/pack-v1.mjs';
import { withFilmPage } from '../../engine/render/open.mjs';
import { home, saveUserAudioDir, userAudioDir, userSettings } from '../../lib/home.mjs';
import { loadFilm } from '../../lib/film.mjs';
import { gallery, GALLERY_KINDS, previewItem } from '../../lib/gallery.mjs';
import { allEntries, buildIndex, externalAudioRows, genresOf, installPack, libraryRoots, packItems, promotePart, promoteSound, resolveItem, search, validateItem } from '../../lib/library.mjs';
import { GENRES } from '../../lib/settings.mjs';
import { command, UsageError } from '../command.mjs';

const USAGE = `usage: scenedesk library search <words> [--kind transition|camera|light|atmosphere|recipe|sound|music] [--style s] [--genre explainer|commercial|cinema|documentary] [--mood m] [--means m] [--film dir]
       scenedesk library show <id> [--film dir]
       scenedesk library validate [--film dir]
       scenedesk library use <film> <id>
       scenedesk library promote <film> <shot>:<camera|light|atmosphere|transition> --id ID --title T --purpose P --avoid A
       scenedesk library promote --sound <file> --id ID --layer L --licence own-cc0|cc0|cc-by [--attribution A]
       scenedesk library pack <ids…> --out <file.scenedesk-pack>
       scenedesk library install <file.scenedesk-pack>
       scenedesk library build-sounds --synth | <folder> --list <list.json> [--name pack]
       scenedesk library audio-dir [<folder> | --clear]
       scenedesk library preview <id> [--kind k] [--film dir]
       scenedesk library gallery [--style s] [--kind k[,k…]] [--film dir]`;

const options = {
  kind: { type: 'string' }, style: { type: 'string' }, genre: { type: 'string' }, mood: { type: 'string' }, means: { type: 'string' }, film: { type: 'string' },
  id: { type: 'string' }, title: { type: 'string' }, purpose: { type: 'string' }, avoid: { type: 'string' }, sound: { type: 'string' },
  layer: { type: 'string' }, licence: { type: 'string' }, attribution: { type: 'string' }, out: { type: 'string' }, limit: { type: 'string' },
  synth: { type: 'boolean' }, list: { type: 'string' }, name: { type: 'string' }, clear: { type: 'boolean' },
};

export const summary = 'search, show, use, promote and pack presets, recipes and sounds';

export const run = command('library', USAGE, { positionals: [1, Infinity], options }, async ({ values, positionals }, { stdout }) => {
  const [sub, ...rest] = positionals;
  const roots = libraryRoots(values.film ? resolve(values.film) : undefined);
  if (sub === 'search') {
    const includeAudio = !values.kind || values.kind === 'sound' || values.kind === 'music';
    if (values.genre && !GENRES.includes(values.genre)) throw new UsageError(`there is no genre called '${values.genre}'; use ${GENRES.join(', ')}`);
    const rows = search(buildIndex(roots, { externalAudio: includeAudio }), rest.join(' '), { kind: values.kind, style: values.style, genre: values.genre, mood: values.mood, means: values.means });
    const limit = Number(values.limit ?? 20);
    // a sound or local music track is shown by the name a cue or `music add` uses: pack:<id> or user:<id>
    const label = (r) => (r.kind === 'sound' || r.kind === 'music' ? `${r.root === 'user' || r.root === 'audio-dir' ? 'user' : 'pack'}:${r.id}` : r.id);
    const where = (r) => (r.root === 'audio-dir' ? ' [local]' : r.root === 'repo' || r.kind === 'sound' ? '' : ` [${r.root}]`);
    for (const r of rows.slice(0, limit)) stdout.write(`${r.kind.padEnd(10)} ${label(r).padEnd(24)} ${r.title} — ${r.purpose}${where(r)}\n`);
    if (rows.length === 0) stdout.write('nothing found\n');
    else if (rows.length > limit) stdout.write(`… ${rows.length - limit} more (--limit)\n`);
    return 0;
  }
  if (sub === 'show') {
    if (!rest[0]) throw new UsageError('say which item');
    const e = resolveItem(rest[0], roots, values.kind);
    const i = e.item;
    stdout.write(`${i.kind} ${i.id}: ${i.title}\n  for: ${i.purpose}\n  not for: ${i.avoid}\n  styles: ${i.styles.join(', ')}\n  genres: ${genresOf(i).join(', ')}${i.moods?.length ? `\n  moods: ${i.moods.join(', ')}` : ''}${i.means ? `\n  means: ${i.means.join(', ')}` : ''}${i.bed ? `\n  bed: ${i.bed}` : ''}${i.uses ? `\n  uses: ${i.uses.join(', ')}` : ''}\n`);
    for (const [name, p] of Object.entries(i.params ?? {})) stdout.write(`  --${name} ${p.type} = ${JSON.stringify(p.default)}${p.min !== undefined ? ` (${p.min}…${p.max})` : ''}${p.options ? ` (${p.options.join('|')})` : ''}${p.help ? `  ${p.help}` : ''}\n`);
    stdout.write(`  ${e.root}: ${e.dir}\n  in film.js: await usePreset('${i.kind}', '${i.id}', { … }, presetContext({ from, to, size }))\n`);
    for (const s of e.shadows) stdout.write(`  shadows ${s}\n`);
    return 0;
  }
  if (sub === 'validate') {
    const entries = allEntries(roots);
    const ids = new Set(entries.map((e) => e.item.id));
    const problems = entries.flatMap((e) => validateItem(e, { ids }));
    for (const p of problems) stdout.write(`${p}\n`);
    stdout.write(`${entries.length} items, ${problems.length} problem(s)\n`);
    return problems.length ? 1 : 0;
  }
  if (sub === 'use') {
    const [filmDir, id] = rest;
    if (!filmDir || !id) throw new UsageError('say which film and which item');
    const film = loadFilm(filmDir);
    const e = resolveItem(id, libraryRoots(film.dir), values.kind);
    const dest = join(film.dir, 'library', e.item.kind, e.item.id);
    if (e.root === 'film') stdout.write(`${id} is already in the film\n`);
    else {
      await cp(e.dir, dest, { recursive: true }); // not cpSync: see lib/deliver.mjs
      stdout.write(`copied ${e.item.kind} ${id} into ${dest}\n`);
    }
    return 0;
  }
  if (sub === 'promote') {
    if (values.sound) {
      const { dir } = promoteSound(resolve(values.sound), { id: values.id, layer: values.layer, licence: values.licence, attribution: values.attribution });
      stdout.write(`added the sound ${values.id}: ${dir}\n`);
      return 0;
    }
    const [filmDir, spec] = rest;
    const m = /^([^:]+):(camera|light|atmosphere|transition)$/.exec(spec ?? '');
    if (!filmDir || !m) throw new UsageError('promote <film> <shot>:<camera|light|atmosphere|transition>');
    const film = loadFilm(filmDir);
    const keys = await withFilmPage(film.dir, (page) => page.evaluate((id) => window.film.keys(id), m[1]));
    const { dir } = promotePart({ keys, style: film.json.style }, m[2], { id: values.id, title: values.title, purpose: values.purpose, avoid: values.avoid });
    stdout.write(`promoted ${m[1]}'s ${m[2]} to ${dir}\n`);
    return 0;
  }
  if (sub === 'pack') {
    if (!rest.length || !values.out) throw new UsageError('pack <ids…> --out <file.scenedesk-pack>');
    const { out, manifest } = packItems(rest, resolve(values.out), { roots });
    stdout.write(`${manifest.items.length} item(s) and ${manifest.sounds.length} sound(s): ${out}\n`);
    return 0;
  }
  if (sub === 'install') {
    if (!rest[0] || !existsSync(rest[0])) throw new UsageError('install <file.scenedesk-pack>');
    for (const id of installPack(resolve(rest[0]))) stdout.write(`installed ${id}\n`);
    return 0;
  }
  if (sub === 'build-sounds') {
    let list;
    let src;
    let name;
    if (values.synth) {
      list = SYNTH_PACK;
      src = '.';
      name = 'scenedesk-v1';
    } else {
      if (!rest[0] || !values.list) throw new UsageError('build-sounds <folder> --list <list.json> [--name pack], or --synth');
      src = resolve(rest[0]);
      list = JSON.parse(readFileSync(resolve(values.list), 'utf8'));
      name = values.name ?? 'scenedesk-recordings';
    }
    const out = resolve(values.out ?? join(home().root, 'sounds-packs', name));
    stdout.write(`building ${list.length} sound(s) into ${out}\n`);
    const { manifest, files } = await buildSoundPack(src, list, { out, name });
    stdout.write(`${manifest.sounds.length} sounds, ${files.length} takes\n`);
    return 0;
  }
  if (sub === 'audio-dir') {
    if (values.clear) {
      saveUserAudioDir(null);
      stdout.write('cleared the local audio folder in settings.json\n');
      return 0;
    }
    if (rest[0]) {
      const saved = saveUserAudioDir(rest[0]);
      const rows = externalAudioRows(saved);
      const sounds = rows.filter((r) => r.kind === 'sound').length;
      const music = rows.filter((r) => r.kind === 'music').length;
      stdout.write(`local audio folder saved: ${saved}\n  ${sounds} sound(s), ${music} music track(s) indexed${existsSync(join(saved, 'INDEX.json')) ? ' (from INDEX.json)' : ''}\n`);
      return 0;
    }
    const dir = userAudioDir();
    if (!dir) {
      stdout.write('no local audio folder set; pass `scenedesk library audio-dir <folder>` or set SCENEDESK_AUDIO_DIR\n');
      return 0;
    }
    const fromEnv = Boolean(process.env.SCENEDESK_AUDIO_DIR?.trim());
    const rows = externalAudioRows(dir);
    const sounds = rows.filter((r) => r.kind === 'sound').length;
    const music = rows.filter((r) => r.kind === 'music').length;
    stdout.write(`local audio folder (${fromEnv ? 'SCENEDESK_AUDIO_DIR' : userSettings().audioDir ? 'settings.json' : 'configured'}): ${dir}\n  ${sounds} sound(s), ${music} music track(s) indexed${existsSync(join(dir, 'INDEX.json')) ? ' (from INDEX.json)' : ''}\n`);
    return 0;
  }
  if (sub === 'preview') {
    if (!rest[0]) throw new UsageError('say which item');
    const p = await previewItem(rest[0], { kind: values.kind, style: values.style, roots });
    const files = p.kind === 'sound' ? [join(p.dir, p.audio)] : [join(p.dir, p.clip), join(p.dir, p.poster)];
    stdout.write(`${p.kind} ${p.id}: ${p.built ? 'made' : 'already made'}\n${files.map((f) => `  ${f}\n`).join('')}`);
    for (const c of (p.checks ?? []).filter((x) => x.status === 'fail')) stdout.write(`  check ${c.name}: ${c.summary}\n`);
    return 0;
  }
  if (sub === 'gallery') {
    const kinds = values.kind ? values.kind.split(',').map((k) => k.trim()).filter(Boolean) : GALLERY_KINDS;
    const r = await gallery({
      style: values.style ?? 'ink-wash', kinds, roots,
      onProgress: ({ done, total, row, preview, error }) => stdout.write(`${String(done).padStart(String(total).length)}/${total} ${row.kind} ${row.id}: ${error ? `failed: ${error.message ?? error}` : preview.built ? 'made' : 'already made'}\n`),
    });
    stdout.write(`${r.tiles.length} item(s), ${r.made} preview(s) made${r.failed ? `, ${r.failed} failed` : ''}: ${r.file}\n`);
    return r.failed ? 1 : 0;
  }
  throw new UsageError(`unknown subcommand '${sub}'`);
});
