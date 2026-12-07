// Repository check: the rulebook stays short enough to be read in full. AGENTS.md ≤ 12 KB, docs/*.md ≤ 15 KB,
// a style's STYLE.md ≤ 10 KB, a technique's NOTE.md ≤ 3 KB.
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { libRoot } from '../lib/home.mjs';

export function sizeCheck(root = libRoot()) {
  const files = [];
  const add = (rel, limit) => {
    if (existsSync(join(root, rel))) files.push({ file: rel, bytes: statSync(join(root, rel)).size, limit });
  };
  add('AGENTS.md', 12 * 1024);
  for (const dir of [['docs', 15 * 1024, /\.md$/], ['styles', 10 * 1024, null], ['techniques', 3 * 1024, null]]) {
    const [name, limit] = dir;
    if (!existsSync(join(root, name))) continue;
    for (const entry of readdirSync(join(root, name))) {
      if (name === 'docs' && /\.md$/.test(entry) && statSync(join(root, name, entry)).isFile()) add(`docs/${entry}`, limit);
      if (name === 'styles') add(`styles/${entry}/STYLE.md`, limit);
      if (name === 'techniques') add(`techniques/${entry}/NOTE.md`, limit);
    }
  }
  const over = files.filter((f) => f.bytes > f.limit);
  return {
    name: 'size',
    status: over.length ? 'fail' : 'pass',
    summary: over.length ? over.map((f) => `${f.file} is ${f.bytes} bytes (at most ${f.limit})`).join('; ') : `${files.length} file(s) within their budgets`,
    items: files,
  };
}

export const run = () => sizeCheck();
