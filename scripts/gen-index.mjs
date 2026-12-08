// `npm run gen:index`: library/index.json from the repository's library, and the generated tables in README.md
// (styles between <!-- styles:start --> and <!-- styles:end -->, the library between <!-- library:start --> and
// <!-- library:end -->). Running it twice changes nothing.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildIndex } from '../lib/library.mjs';
import { libRoot } from '../lib/home.mjs';

const root = libRoot();
// only what ships with scenedesk: never the user's own items, sounds or packs
const index = buildIndex([{ name: 'repo', dir: join(root, 'library') }], { userPacks: false }).map(({ root: _r, ...row }) => row);
writeFileSync(join(root, 'library', 'index.json'), `${JSON.stringify(index, null, 1)}\n`);

const readme = join(root, 'README.md');
if (existsSync(readme)) {
  let text = readFileSync(readme, 'utf8');
  const styles = readdirSync(join(root, 'styles')).filter((s) => existsSync(join(root, 'styles', s, 'style.json'))).sort();
  const styleRows = styles.map((s) => {
    const j = JSON.parse(readFileSync(join(root, 'styles', s, 'style.json'), 'utf8'));
    return `| \`${s}\` | ${j.name ?? s} | ${(j.topics ?? []).join(', ')} | ${(j.techniques ?? []).join(', ')} |`;
  });
  const kinds = [...new Set(index.map((r) => r.kind))].sort();
  const libRows = kinds.map((k) => {
    const rows = index.filter((r) => r.kind === k);
    const byStyle = [...new Set(rows.flatMap((r) => r.styles))].sort().map((s) => `${s} ${rows.filter((r) => r.styles.includes(s)).length}`);
    const genres = ['any', 'explainer', 'commercial', 'cinema', 'documentary'];
    const byGenre = genres.map((g) => [g, rows.filter((r) => (r.genres ?? ['any']).includes(g)).length]).filter(([, n]) => n > 0).map(([g, n]) => `${g} ${n}`);
    return `| ${k} | ${rows.length} | ${byGenre.join(', ')} | ${byStyle.join(', ')} |`;
  });
  const put = (name, body) => {
    const re = new RegExp(`(<!-- ${name}:start -->)[\\s\\S]*?(<!-- ${name}:end -->)`);
    if (re.test(text)) text = text.replace(re, `$1\n${body}\n$2`);
  };
  put('styles', ['| style | name | topics | techniques |', '|---|---|---|---|', ...styleRows].join('\n'));
  put('library', ['| kind | items | by genre | by style |', '|---|---|---|---|', ...libRows].join('\n'));
  writeFileSync(readme, text);
}
process.stdout.write(`library/index.json: ${index.length} rows\n`);
