// `npm run gen:index`: everything that is counted or listed from the library and the styles, so no list of them is
// kept by hand:
//   library/index.json      from the repository's library
//   README.md               the tables between <!-- styles:start --> and <!-- styles:end -->, and between
//                           <!-- library:start --> and <!-- library:end -->
//   README.md, README.zh-CN.md   the numbers in the "Styles" and "Library" badges
//   skill/claude-code/.claude-plugin/plugin.json   the style slugs among its keywords
//   .claude-plugin/marketplace.json                the plugin's keywords and description, copied from plugin.json
// Running it twice changes nothing; CI runs it and fails on any difference.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildIndex } from '../lib/library.mjs';
import { libRoot } from '../lib/home.mjs';

const root = libRoot();
// only what ships with scenedesk: never the user's own items, sounds or packs
const index = buildIndex([{ name: 'repo', dir: join(root, 'library') }], { userPacks: false }).map(({ root: _r, ...row }) => row);
writeFileSync(join(root, 'library', 'index.json'), `${JSON.stringify(index, null, 1)}\n`);

const styles = readdirSync(join(root, 'styles')).filter((s) => existsSync(join(root, 'styles', s, 'style.json'))).sort();
const styleJson = (s) => JSON.parse(readFileSync(join(root, 'styles', s, 'style.json'), 'utf8'));
// explainers first (a style without a genre makes explainers), then the others, each group in name order
const grouped = [...styles.filter((s) => (styleJson(s).genre ?? 'explainer') === 'explainer'), ...styles.filter((s) => (styleJson(s).genre ?? 'explainer') !== 'explainer')];

// The two badges, in every README that has them.
for (const name of ['README.md', 'README.zh-CN.md']) {
  const file = join(root, name);
  if (!existsSync(file)) continue;
  const text = readFileSync(file, 'utf8')
    .replace(/\[!\[Styles: \d+\]\(https:\/\/img\.shields\.io\/badge\/styles-\d+-/, `[![Styles: ${styles.length}](https://img.shields.io/badge/styles-${styles.length}-`)
    .replace(/\[!\[Library: \d+ items\]\(https:\/\/img\.shields\.io\/badge\/library-\d+%20items-/, `[![Library: ${index.length} items](https://img.shields.io/badge/library-${index.length}%20items-`);
  writeFileSync(file, text);
}

// JSON with two-space indents, and a list of strings kept on one line, as these files are written by hand.
const pretty = (value) =>
  `${JSON.stringify(value, null, 2).replace(/\[\n\s+((?:"[^"\n]*",\n\s+)*"[^"\n]*")\n\s+\]/g, (_, items) => `[${items.split(/,\n\s+/).join(', ')}]`)}\n`;

// The plugin's keywords: its own words, then every style; the marketplace lists the plugin with the same ones.
const pluginFile = join(root, 'skill', 'claude-code', '.claude-plugin', 'plugin.json');
const marketFile = join(root, '.claude-plugin', 'marketplace.json');
if (existsSync(pluginFile)) {
  const plugin = JSON.parse(readFileSync(pluginFile, 'utf8'));
  plugin.keywords = [...(plugin.keywords ?? []).filter((k) => !styles.includes(k)), ...grouped];
  writeFileSync(pluginFile, pretty(plugin));
  if (existsSync(marketFile)) {
    const market = JSON.parse(readFileSync(marketFile, 'utf8'));
    for (const listed of market.plugins ?? []) {
      if (listed.name !== plugin.name) continue;
      Object.assign(listed, { description: plugin.description, version: plugin.version, keywords: plugin.keywords });
    }
    writeFileSync(marketFile, pretty(market));
  }
}

const readme = join(root, 'README.md');
if (existsSync(readme)) {
  let text = readFileSync(readme, 'utf8');
  const styleRows = styles.map((s) => {
    const j = styleJson(s);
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
