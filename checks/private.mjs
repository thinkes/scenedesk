// Repository check: no private term (one per line in <user data>/private-terms.txt, never committed) appears in
// any tracked file: channel names, voices, local paths, links, email addresses.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { home, libRoot, userAudioDir } from '../lib/home.mjs';

export function privateCheck({ root = libRoot(), termsFile, files } = {}) {
  const file = termsFile ?? home().privateTerms;
  const fromFile = existsSync(file)
    ? readFileSync(file, 'utf8').split(/\r?\n/).map((t) => t.trim()).filter((t) => t && !t.startsWith('#'))
    : [];
  const audioDir = termsFile === undefined ? userAudioDir() : null;
  const terms = [...new Set([...fromFile, ...(audioDir ? [audioDir] : [])])];
  if (terms.length === 0) return { name: 'private', status: 'info', summary: `no private terms to look for (${file} does not exist)`, items: [] };
  const tracked = files ?? execFileSync('git', ['ls-files', '-z'], { cwd: root }).toString('utf8').split('\0').filter(Boolean);
  const items = [];
  for (const rel of tracked) {
    const path = join(root, rel);
    if (!existsSync(path)) continue;
    const buf = readFileSync(path);
    if (buf.includes(0)) continue; // binary
    const text = buf.toString('utf8').toLowerCase();
    for (const term of terms) if (text.includes(term.toLowerCase())) items.push({ file: rel, term: `${term.slice(0, 2)}…` });
  }
  return {
    name: 'private',
    status: items.length ? 'fail' : 'pass',
    summary: items.length ? `${items.length} private term(s) found in: ${[...new Set(items.map((i) => i.file))].join(', ')}` : `${terms.length} private term(s), none in the ${tracked.length} tracked files`,
    items,
  };
}

export const run = () => privateCheck();
