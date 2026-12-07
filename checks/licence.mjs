// Repository check: MIT licensing hygiene — root MIT LICENSE matches package.json, no third-party font binaries
// are tracked in git, no Apple macOS `say:` System Voice audio files are committed, and no user films under
// films/ are tracked.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { libRoot } from '../lib/home.mjs';

const FONT_EXTS = new Set(['.ttf', '.otf', '.woff', '.woff2']);
const AUDIO_EXTS = new Set(['.flac', '.wav', '.mp3', '.m4a', '.aif', '.aiff', '.ogg', '.opus']);

/**
 * @param {{ root?: string, files?: string[] }} [options]
 * @returns {import('../lib/checks.mjs').CheckResult}
 */
export function licenceCheck({ root = libRoot(), files } = {}) {
  const items = [];
  const licensePath = join(root, 'LICENSE');
  const pkgPath = join(root, 'package.json');
  if (!existsSync(licensePath) || !/MIT License/i.test(readFileSync(licensePath, 'utf8'))) {
    items.push({ file: 'LICENSE', message: 'LICENSE is missing or is not MIT' });
  }
  if (existsSync(pkgPath)) {
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
    if (pkg.license !== 'MIT') items.push({ file: 'package.json', message: `package.json license is ${pkg.license ?? 'missing'}, expected MIT` });
  }
  const tracked = files ?? execFileSync('git', ['ls-files', '-z'], { cwd: root }).toString('utf8').split('\0').filter(Boolean);
  const voiceCache = new Map();
  const voiceIndex = (voiceDir) => {
    if (!voiceCache.has(voiceDir)) {
      const f = join(root, voiceDir, 'voice.json');
      try {
        voiceCache.set(voiceDir, existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null);
      } catch {
        voiceCache.set(voiceDir, null);
      }
    }
    return voiceCache.get(voiceDir);
  };
  for (const rel of tracked) {
    if (rel.startsWith('films/')) {
      items.push({ file: rel, message: `${rel}: user films belong outside the repository` });
      continue;
    }
    const ext = extname(rel).toLowerCase();
    if (FONT_EXTS.has(ext)) {
      items.push({ file: rel, message: `${rel}: third-party font binary should not be committed (downloaded at setup under its own licence)` });
      continue;
    }
    if (AUDIO_EXTS.has(ext)) {
      const dir = dirname(rel);
      const idx = voiceIndex(dir);
      const id = basename(rel, ext);
      const entry = idx?.[id];
      if (entry?.provider === 'system' && String(entry?.model ?? '').startsWith('say:')) {
        items.push({ file: rel, message: `${rel}: Apple macOS system voice (${entry.model}) cannot be redistributed under MIT / CC BY 4.0` });
      }
    }
  }
  return {
    name: 'licence',
    status: items.length ? 'fail' : 'pass',
    summary: items.length ? items.map((i) => i.message).join('; ') : `MIT licence intact; ${tracked.length} tracked file(s) clear of font binaries and non-redistributable macOS say audio`,
    items,
  };
}

export const run = () => licenceCheck();
