// `scenedesk style`: list, inspect, and fork styles into <user data>/styles/<new-slug>/.
import { existsSync } from 'node:fs';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { basename, join, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { listStyleInfos, loadStyle } from '../../lib/film.mjs';
import { home, libRoot, redact } from '../../lib/home.mjs';
import { GENRES } from '../../lib/settings.mjs';

const SLUG = /^[a-z][a-z0-9-]*$/;
const COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

const USAGE = [
  'usage: scenedesk style list',
  '       scenedesk style show <slug>',
  `       scenedesk style fork <base> <new-slug> [--name "..."] [--genre ${GENRES.join('|')}] [--accent #hex] [--paper #hex] [--ink #hex] [--force]`,
].join('\n');

/**
 * Fork a built-in or user style into `<user data>/styles/<newSlug>/` with optional brand overrides.
 */
export async function forkStyle(baseSlug, newSlug, opts = {}) {
  const libDir = opts.libDir ?? libRoot();
  if (!SLUG.test(String(newSlug ?? ''))) {
    throw new Error(`'${newSlug}' is not a valid style slug; use lower-case letters, digits and hyphens starting with a letter`);
  }
  if (opts.genre !== undefined && !GENRES.includes(opts.genre)) {
    throw new Error(`unknown genre '${opts.genre}'; use one of ${GENRES.join(', ')}`);
  }
  for (const key of ['accent', 'paper', 'ink']) {
    if (opts[key] !== undefined && !COLOR.test(opts[key])) {
      throw new Error(`--${key} must be a hex colour such as #d9462f`);
    }
  }

  const base = loadStyle(baseSlug, libDir);
  const targetDir = join(home().styles, newSlug);
  if (existsSync(targetDir)) {
    if (!opts.force) throw new Error(`user style '${newSlug}' already exists in ${targetDir}; pass --force to overwrite`);
    await rm(targetDir, { recursive: true, force: true });
  }

  await mkdir(home().styles, { recursive: true });
  // the style, not its example films: they were made in the base style (with their renders, gigabytes of them) and
  // stay with it; the fork's guide points at them
  const examples = join(base.dir, 'examples');
  await cp(base.dir, targetDir, { recursive: true, filter: (src) => src !== examples && !src.startsWith(`${examples}${sep}`) && basename(src) !== '.DS_Store' });
  const guide = join(targetDir, 'STYLE.md');
  if (existsSync(guide) && existsSync(examples)) {
    const text = await readFile(guide, 'utf8');
    const note = `This style is a fork of \`${base.slug}\`; its example films are the base style's, in \`${examples}\`.`;
    const updated = text.replace(/^(## (?:\d+\.\s*)?Example films\s*\n)/m, `$1\n${note}\n`);
    if (updated !== text) await writeFile(guide, updated);
  }

  const json = structuredClone(base.json);
  json.slug = newSlug;
  json.name = opts.name?.trim() || `${base.json.name} (${newSlug})`;
  json.forkedFrom = base.slug;
  if (opts.genre) json.genre = opts.genre;
  json.palette = { ...(json.palette ?? {}) };
  if (opts.accent) json.palette.accent = opts.accent;
  if (opts.paper) json.palette.paper = opts.paper;
  if (opts.ink) json.palette.ink = opts.ink;
  await writeFile(join(targetDir, 'style.json'), `${JSON.stringify(json, null, 2)}\n`);

  // Point template imports at the new style slug so `scenedesk new --style <new-slug>` uses the fork directly.
  for (const rel of ['template/film.js', 'template/cover.js']) {
    const f = join(targetDir, rel);
    if (!existsSync(f)) continue;
    const text = await readFile(f, 'utf8');
    const updated = text.replaceAll(`/@scenedesk/styles/${base.slug}/`, `/@scenedesk/styles/${newSlug}/`);
    if (updated !== text) await writeFile(f, updated);
  }

  // Update the runtime slug inside engine/index.js if declared verbatim.
  const engineIndex = join(targetDir, 'engine', 'index.js');
  if (existsSync(engineIndex)) {
    const text = await readFile(engineIndex, 'utf8');
    const updated = text
      .replace(`slug: '${base.slug}'`, `slug: '${newSlug}'`)
      .replace(`slug: "${base.slug}"`, `slug: "${newSlug}"`);
    if (updated !== text) await writeFile(engineIndex, updated);
  }

  return loadStyle(newSlug, libDir);
}

export const summary = 'list, show and fork styles';
export const usage = USAGE;

export async function run(args = [], { stdout = process.stdout, stderr = process.stderr } = {}) {
  const [sub, ...rest] = args;
  if (!sub || sub === '--help' || sub === '-h') {
    (sub ? stdout : stderr).write(`${USAGE}\n`);
    return sub ? 0 : 2;
  }
  try {
    if (sub === 'list') {
      const styles = listStyleInfos();
      for (const s of styles) {
        stdout.write(`${s.slug.padEnd(20)}  ${s.genre.padEnd(12)}  [${s.source}]  ${s.name}\n`);
        // what each style is for, so a style can be chosen from the list alone (AGENTS.md § Choosing the style)
        if (s.topics.length) stdout.write(`${' '.repeat(22)}for: ${s.topics.join('; ')}\n`);
      }
      return 0;
    }
    if (sub === 'show') {
      const slug = rest[0];
      if (!slug) {
        stderr.write(`scenedesk style show: slug is required\n${USAGE}\n`);
        return 2;
      }
      const s = loadStyle(slug);
      stdout.write(`${s.dir} [${s.source}]\n${JSON.stringify(s.json, null, 2)}\n`);
      return 0;
    }
    if (sub === 'fork') {
      let parsed;
      try {
        parsed = parseArgs({
          args: rest,
          allowPositionals: true,
          strict: true,
          options: {
            name: { type: 'string' },
            genre: { type: 'string' },
            accent: { type: 'string' },
            paper: { type: 'string' },
            ink: { type: 'string' },
            force: { type: 'boolean' },
          },
        });
      } catch (err) {
        stderr.write(`scenedesk style fork: ${err.message}\n${USAGE}\n`);
        return 2;
      }
      const [base, next] = parsed.positionals;
      if (!base || !next) {
        stderr.write(`scenedesk style fork: <base> and <new-slug> are required\n${USAGE}\n`);
        return 2;
      }
      const created = await forkStyle(base, next, parsed.values);
      stdout.write(`Forked style '${base}' -> '${created.slug}' in ${created.dir}\n`);
      return 0;
    }
    stderr.write(`scenedesk style: unknown subcommand '${redact(sub)}'\n${USAGE}\n`);
    return 2;
  } catch (err) {
    stderr.write(`scenedesk style: ${redact(err?.message ?? String(err))}\n`);
    return 1;
  }
}
