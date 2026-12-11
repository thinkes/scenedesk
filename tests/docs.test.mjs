// Task 28: the rulebook stays within its size budgets, its links resolve, it is written in English, and the
// generated tables are stable.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { test } from 'node:test';
import { sizeCheck } from '../checks/size.mjs';
import { libRoot } from '../lib/home.mjs';

const ROOT = libRoot();

/** The files matching simple patterns: 'AGENTS.md', 'docs/*.md', 'styles/*\/STYLE.md'. */
function files(patterns) {
  const out = [];
  for (const pattern of patterns) {
    const parts = pattern.split('/');
    let dirs = [''];
    for (const [i, part] of parts.entries()) {
      const last = i === parts.length - 1;
      const next = [];
      for (const d of dirs) {
        const abs = join(ROOT, d);
        if (!existsSync(abs)) continue;
        if (!part.includes('*')) {
          if (existsSync(join(abs, part))) next.push(join(d, part));
          continue;
        }
        const re = new RegExp(`^${part.replace(/\./g, '\\.').replace(/\*/g, '[^/]*')}$`);
        for (const name of readdirSync(abs, { withFileTypes: true })) {
          if (re.test(name.name) && (last ? name.isFile() : name.isDirectory())) next.push(join(d, name.name));
        }
      }
      dirs = next;
    }
    out.push(...dirs);
  }
  return [...new Set(out)].sort();
}

/** The text of a Markdown file outside fenced blocks, with inline code blanked out, line by line. */
function prose(text) {
  let fenced = false;
  return text.split('\n').map((line) => {
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced;
      return '';
    }
    return fenced ? '' : line.replace(/`[^`]*`/g, '``');
  });
}

/** GitHub's anchor for a heading. */
const slug = (heading) => heading.trim().toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, '').replace(/\s/g, '-');

function anchors(file) {
  const text = readFileSync(join(ROOT, file), 'utf8');
  return new Set(prose(text).filter((l) => /^#{1,6}\s/.test(l)).map((l) => slug(l.replace(/^#+\s*/, '').replace(/`/g, ''))));
}

export function brokenLinks(patterns) {
  const broken = [];
  for (const file of files(patterns)) {
    const text = readFileSync(join(ROOT, file), 'utf8');
    for (const [n, line] of prose(text).entries()) {
      for (const m of line.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)) {
        const target = m[1];
        if (/^[a-z]+:/i.test(target)) continue; // https:, mailto:
        const [path, anchor] = target.split('#');
        const resolved = path ? relative(ROOT, join(ROOT, dirname(file), path)) : file;
        if (!existsSync(join(ROOT, resolved))) broken.push(`${file}:${n + 1}: ${target} (no such file)`);
        else if (anchor && resolved.endsWith('.md') && !anchors(resolved).has(anchor)) broken.push(`${file}:${n + 1}: ${target} (no such heading)`);
      }
    }
  }
  return broken;
}

export function cjkOutsideFences(patterns) {
  const found = [];
  const cjk = /[　-〿぀-ヿ㐀-䶿一-鿿가-힯＀-￯]/;
  for (const file of files(patterns)) {
    for (const [n, line] of prose(readFileSync(join(ROOT, file), 'utf8')).entries()) if (cjk.test(line)) found.push(`${file}:${n + 1}: ${line.trim()}`);
  }
  return found;
}

const RULEBOOK = ['AGENTS.md', 'README.md', 'README.zh-CN.md', 'docs/*.md', 'styles/*/STYLE.md', 'techniques/*/NOTE.md'];

test('the rulebook has every document the router names', () => {
  for (const f of ['AGENTS.md', 'docs/directing.md', 'docs/genres.md', 'docs/film-language.md', 'docs/library.md', 'docs/technique.md', 'docs/images.md', 'docs/checks.md', 'docs/profiles.md']) {
    assert.ok(existsSync(join(ROOT, f)), f);
  }
});

test('size budgets', () => {
  const r = sizeCheck(ROOT);
  assert.equal(r.status, 'pass', r.summary);
  assert.ok(r.items.some((i) => i.file === 'docs/library.md'));
});

test('every relative link resolves, headings included', () => {
  assert.deepEqual(brokenLinks(RULEBOOK), []);
});

test('docs are English: CJK only inside fenced examples', () => {
  assert.deepEqual(cjkOutsideFences(['AGENTS.md', 'docs/*.md']), []);
});

test('the router sends camera, transitions, light, weather and sound effects to film-language.md', () => {
  const agents = readFileSync(join(ROOT, 'AGENTS.md'), 'utf8');
  const row = agents.split('\n').find((l) => l.includes('docs/film-language.md') && l.startsWith('|'));
  for (const w of ['camera', 'cuts', 'transitions', 'slow motion', 'freezes', 'sound effects', 'light', 'weather']) assert.match(row, new RegExp(w), w);
  for (const rule of [/one-sentence mode/i, /gated mode/i, /library first/i, /never claim that a person reviewed/i, /two or three concrete options/i, /only after the treatment/i]) {
    assert.match(agents, rule);
  }
});

test('every check named in checks/index.mjs is described in docs/checks.md', async () => {
  const { FILM_CHECKS, REPO_CHECKS } = await import('../checks/index.mjs');
  const doc = readFileSync(join(ROOT, 'docs', 'checks.md'), 'utf8');
  for (const name of [...FILM_CHECKS, ...REPO_CHECKS]) assert.match(doc, new RegExp(`\\*\\*${name}\\.\\*\\*`), name);
});

const GENERATED = ['README.md', 'README.zh-CN.md', 'library/index.json', 'skill/claude-code/.claude-plugin/plugin.json', '.claude-plugin/marketplace.json'];

test('gen:index is idempotent', () => {
  const run = () => execFileSync(process.execPath, [join(ROOT, 'scripts', 'gen-index.mjs')], { cwd: ROOT, encoding: 'utf8' });
  run();
  const first = GENERATED.map((file) => readFileSync(join(ROOT, file), 'utf8'));
  run();
  assert.deepEqual(GENERATED.map((file) => readFileSync(join(ROOT, file), 'utf8')), first);
  const readme = first[0];
  assert.match(readme, /<!-- styles:start -->\n\| style \|[\s\S]*`ink-wash`[\s\S]*<!-- styles:end -->/);
  assert.match(readme, /<!-- library:start -->\n\| kind \|[\s\S]*\| transition \|[\s\S]*<!-- library:end -->/);
});

test('every built-in style is named, and counted right, wherever styles are listed by hand', () => {
  const styles = readdirSync(join(ROOT, 'styles')).filter((s) => existsSync(join(ROOT, 'styles', s, 'style.json')));
  const lists = ['AGENTS.md', 'README.md', 'README.zh-CN.md', 'skill/agents/scenedesk/SKILL.md', 'skill/claude-code/skills/scenedesk/SKILL.md'];
  for (const file of lists) {
    const text = readFileSync(join(ROOT, file), 'utf8');
    for (const slug of styles) assert.match(text, new RegExp(`\\b${slug}\\b`), `${file} names ${slug}`);
    for (const m of text.matchAll(/\b(\d+) built-in styles\b/g)) assert.equal(Number(m[1]), styles.length, `${file}: "${m[0]}"`);
  }
  assert.match(readFileSync(join(ROOT, 'README.zh-CN.md'), 'utf8'), new RegExp(`内置 \\*\\*${styles.length} 种`), 'README.zh-CN.md counts them');
  // the keywords and badges are generated: gen:index keeps them, and CI fails when they are not up to date
  const plugin = JSON.parse(readFileSync(join(ROOT, 'skill', 'claude-code', '.claude-plugin', 'plugin.json'), 'utf8'));
  const market = JSON.parse(readFileSync(join(ROOT, '.claude-plugin', 'marketplace.json'), 'utf8'));
  for (const slug of styles) assert.ok(plugin.keywords.includes(slug), `plugin.json lists ${slug}`);
  assert.deepEqual(market.plugins[0].keywords, plugin.keywords, 'the marketplace lists the plugin as it is');
  for (const file of ['README.md', 'README.zh-CN.md']) assert.match(readFileSync(join(ROOT, file), 'utf8'), new RegExp(`badge/styles-${styles.length}-`), file);
});

test("every example film's treatment has the template's headings, in order", () => {
  // the examples are what an agent compares its own treatment with: they follow the template a new film starts from
  const template = readFileSync(join(ROOT, 'cli', 'templates', 'film', 'TREATMENT.md'), 'utf8').match(/^## .+$/gm);
  for (const file of files(['styles/*/examples/*/TREATMENT.md'])) {
    const headings = readFileSync(join(ROOT, file), 'utf8').match(/^## .+$/gm) ?? [];
    assert.deepEqual(headings, template, `${file} uses the template's headings, in order`);
  }
});

test('every style guide has the house sections, numbered, and describes each of its example films', () => {
  const required = ['Look', 'Motion grammar', 'Typography', 'Colour', 'Image recipe', 'Sound', 'What to avoid', 'Checks', 'Example films'];
  for (const file of files(['styles/*/STYLE.md'])) {
    const text = readFileSync(join(ROOT, file), 'utf8');
    const lines = prose(text).filter((l) => /^## /.test(l));
    const titles = lines.map((l) => l.replace(/^##\s+(\d+\.\s+)?/, '').trim());
    for (const title of required) assert.ok(titles.includes(title), `${file} has a "${title}" section`);
    assert.ok(titles.some((t) => /\bkit\b|techniques/i.test(t)), `${file} says what its kit and techniques add`);
    const numbers = lines.map((l) => Number(l.match(/^## (\d+)\./)?.[1]));
    assert.deepEqual(numbers, numbers.map((_, i) => i + 1), `${file} numbers its sections 1, 2, 3…`);
    const examples = join(ROOT, dirname(file), 'examples');
    const section = text.slice(text.search(/^## (\d+\.\s+)?Example films/m));
    const films = existsSync(examples) ? readdirSync(examples, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) : [];
    for (const name of films) assert.ok(section.includes(`examples/${name}/`), `${file} describes examples/${name}/`);
  }
});
