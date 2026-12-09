// `scenedesk art`: the film's pictures.
//
//   scenedesk art providers [<film>]                          every image generation path and which ones are ready
//   scenedesk art plan <film> [--provider <name>]             the bible's pictures, their cost and the plan hash
//   scenedesk art generate <film> --approve <hash> [--only a,b]   make the plan via API, ComfyUI or a local CLI
//   scenedesk art generate <film> --within-budget             one-sentence mode: go ahead if it fits the budget
//   scenedesk art fulfill <film> <item> <picture> [--via antigravity|gpt-imagegen]
//                                                           register a bible picture made by your built-in tool
//   scenedesk art find <film> "<subject>" [--sources cma,aic,met] [--limit 8]
//                                                           public-domain pictures from museum collections
//   scenedesk art take <film> <search folder> <n> --name <name> [--key] [--fit WxH] [--role scene]
//                                                           import one found picture, with its provenance
//   scenedesk art import <film> <picture> --name <name> --source <where from> --licence <licence> [--key] [--fit WxH]
//   scenedesk art list <film>                                 what the film's manifest holds
import { join, resolve } from 'node:path';
import { artFulfill, artGenerate, artImport, artPlan, chooseImageProvider, imageProvidersStatus } from '../../images/bible.mjs';
import { fetchFound, findPictures } from '../../images/find.mjs';
import { readManifest } from '../../images/library.mjs';
import { loadFilm } from '../../lib/film.mjs';
import { ensureExpressBudget } from '../../lib/express.mjs';
import { command, UsageError } from '../command.mjs';

const USAGE = 'usage: scenedesk art providers|plan|generate|fulfill|find|take|import|list [<film>] …  (see `scenedesk art help`)';
const money = (n) => `$${n.toFixed(n > 0 && n < 0.01 ? 4 : 2)}`;

function parseFit(text) {
  if (!text) return undefined;
  const m = /^(\d+)x(\d+)$/.exec(text);
  if (!m) throw new UsageError('--fit must be WxH, like 1920x1080');
  return { w: Number(m[1]), h: Number(m[2]) };
}

export const summary = "the film's pictures: providers, plans and paid batches, found photos, imports";

export const run = command('art', USAGE, {
  positionals: [1, 4],
  options: {
    provider: { type: 'string' }, via: { type: 'string' }, force: { type: 'boolean' },
    approve: { type: 'string' }, only: { type: 'string' }, 'within-budget': { type: 'boolean' },
    name: { type: 'string' }, source: { type: 'string' }, licence: { type: 'string' }, license: { type: 'string' },
    key: { type: 'boolean' }, fit: { type: 'string' }, role: { type: 'string' }, purpose: { type: 'string' },
    sources: { type: 'string' }, limit: { type: 'string' }, json: { type: 'boolean' },
  },
}, async ({ values, positionals }, { stdout }) => {
  const [action, dir, a, b] = positionals;
  if (action === 'help') {
    stdout.write(`${USAGE}\n`);
    return 0;
  }
  if (action === 'providers') {
    const statuses = await imageProvidersStatus();
    const active = await chooseImageProvider(dir ? loadFilm(dir) : { json: {}, settings: {} });
    if (values.json) {
      stdout.write(`${JSON.stringify({ active, providers: statuses }, null, 2)}\n`);
      return 0;
    }
    for (const p of statuses) {
      const mark = p.ready ? 'ok  ' : '·   ';
      const star = active === p.name ? ' [default]' : '';
      stdout.write(`${mark} ${p.name.padEnd(12)} ${p.kind.padEnd(13)} ${p.detail}${star}\n`);
    }
    return 0;
  }
  if (!dir) throw new UsageError('the film folder is missing');
  let film = loadFilm(dir);

  if (action === 'plan') {
    const plan = await artPlan(film, { provider: values.provider });
    if (values.json) {
      stdout.write(`${JSON.stringify(plan, null, 2)}\n`);
      return 0;
    }
    stdout.write(`provider: ${plan.provider}${plan.model ? ` (${plan.model}, ${plan.quality})` : ''}\n`);
    for (const i of plan.items) {
      stdout.write(`  ${i.name.padEnd(22)} ${i.kind.padEnd(9)} ${(i.cached ? 'made' : money(i.estimate)).padStart(7)}  ${i.purpose}${i.references.length ? `  ← ${i.references.join(', ')}` : ''}\n`);
    }
    const todo = plan.items.filter((i) => !i.cached).length;
    stdout.write(`${todo} picture(s) to make, ${plan.items.length - todo} already made. Estimate ${money(plan.total)} (each failed check costs one more try); the images budget has ${money(plan.left)} left.\n`);
    if (plan.provider === 'agent') {
      stdout.write('agent mode: generate each pending item in art/plan.json with your built-in image tool, then run `scenedesk art fulfill <film> <item> <file>`\n');
    }
    stdout.write(`plan hash: ${plan.planHash}\n`);
    return 0;
  }

  if (action === 'fulfill') {
    if (!a || !b) throw new UsageError('usage: scenedesk art fulfill <film> <item> <picture> [--via antigravity|gpt-imagegen]');
    const r = await artFulfill(film, a, resolve(b), { via: values.via, force: values.force });
    stdout.write(`fulfilled ${r.name}${r.keyed ? ' (keyed to transparent PNG)' : ''} (${r.id.slice(0, 12)})\n`);
    return 0;
  }

  if (action === 'generate') {
    let hash = values.approve;
    let approvedBy = 'user';
    if (values['within-budget']) {
      // a plan that costs nothing (a local provider, or every picture made before) needs no budget
      let plan = await artPlan(film);
      if (plan.total > 0) {
        if (ensureExpressBudget(film)) film = loadFilm(film.dir);
        plan = await artPlan(film);
      }
      hash = plan.planHash;
      approvedBy = 'budget';
    }
    if (!hash) throw new UsageError('give --approve <plan hash> (from `scenedesk art plan`), or --within-budget');
    const only = values.only?.split(',').map((s) => s.trim()).filter(Boolean);
    const r = await artGenerate(film, hash, { only, approvedBy, onProgress: (line) => stdout.write(`  ${line}\n`) });
    stdout.write(`art: ${r.made} made, ${r.cached} already made, ${r.failed.length} failed${r.failed.length ? ` (${r.failed.join(', ')})` : ''}, ${money(r.spent)} spent\n`);
    return r.failed.length ? 1 : 0;
  }

  if (action === 'find') {
    if (!a) throw new UsageError('say what to look for, in English: scenedesk art find <film> "old man with a horse"');
    const sources = values.sources?.split(',').map((s) => s.trim()).filter(Boolean);
    const r = await findPictures(a, { dir: join(film.dir, 'art', 'found'), sources, limit: values.limit ? Number(values.limit) : 8, onProgress: (line) => stdout.write(`  ${line}\n`) });
    for (const e of r.errors) stdout.write(`  (${e})\n`);
    stdout.write(`${r.found.length} picture(s), previews in ${r.folder}\n`);
    stdout.write(`take one with: scenedesk art take ${dir} "${r.folder}" <n> --name <name>\n`);
    return 0;
  }

  if (action === 'take') {
    if (!a || !b) throw new UsageError('usage: scenedesk art take <film> <search folder> <n> --name <name>');
    if (!values.name) throw new UsageError('give the picture a --name');
    const found = await fetchFound(a, b);
    const r = await artImport(film, found.file, { name: values.name, source: found.source, licence: found.licence, credit: found.credit, role: values.role ?? 'found', purpose: values.purpose, key: values.key, fit: parseFit(values.fit) });
    stdout.write(`${r.name}: ${found.credit} (${found.licence})\n`);
    return 0;
  }

  if (action === 'import') {
    if (!a) throw new UsageError('the picture to import is missing');
    const r = await artImport(film, a, { name: values.name, source: values.source, licence: values.licence ?? values.license, role: values.role, purpose: values.purpose, key: values.key, fit: parseFit(values.fit) });
    stdout.write(`imported ${r.name} (${r.id.slice(0, 12)})\n`);
    return 0;
  }

  if (action === 'list') {
    const m = readManifest(film);
    for (const [name, e] of Object.entries(m.assets ?? {})) stdout.write(`${name.padEnd(22)} ${String(e.role ?? '').padEnd(10)} ${e.provider ?? ''}${e.licence ? ` ${e.licence}` : ''}${e.credit ? ` — ${e.credit}` : ''}\n`);
    return 0;
  }
  throw new UsageError(`unknown action '${action}'`);
});
