// `scenedesk voice`: the narration.
//
//   scenedesk voice plan <film>                      the lines to synthesise, their cost, and the plan hash
//   scenedesk voice synth <film> --approve <hash>    synthesise exactly that plan (a person approved it)
//   scenedesk voice synth <film> --within-budget     one-sentence mode: go ahead if the plan fits the budget
//   scenedesk voice import <film> <folder>           your own recordings, named <line id>.wav (or flac, m4a…)
//   scenedesk voice voices [--lang zh]               voices that suit explainers
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { importRecordings, materialize, voicePlan, voiceSynth } from '../../audio/voice/index.mjs';
import { loadFilm } from '../../lib/film.mjs';
import { ensureExpressBudget } from '../../lib/express.mjs';
import { command, UsageError } from '../command.mjs';

const USAGE = 'usage: scenedesk voice plan <film> | synth <film> (--approve <hash> | --within-budget) [--only l01,l02] | import <film> <folder> | voices [--lang <code>]';
const money = (n) => `$${n.toFixed(n > 0 && n < 0.01 ? 4 : 2)}`;
const SAY_NOTICE = 'note: macOS system voices are for personal non-commercial local drafts only (Apple macOS SLA forbids public sharing or redistribution); replace with your own recordings or a licensed voice before publishing.\n';

export const summary = 'plan, synthesise and import the narration';

export const run = command('voice', USAGE, {
  positionals: [1, 3],
  options: { approve: { type: 'string' }, only: { type: 'string' }, lang: { type: 'string' }, 'within-budget': { type: 'boolean' }, json: { type: 'boolean' } },
}, async ({ values, positionals }, { stdout }) => {
  const [action, dir, folder] = positionals;
  if (action === 'voices') {
    const list = JSON.parse(readFileSync(join(import.meta.dirname, '../../audio/voice/voices.json'), 'utf8'));
    for (const [provider, langs] of Object.entries(list)) {
      if (provider === 'note') continue;
      for (const [lang, voices] of Object.entries(langs)) {
        if (values.lang && lang !== '*' && lang !== values.lang.split('-')[0]) continue;
        for (const v of voices) stdout.write(`${provider.padEnd(10)} ${lang.padEnd(3)} ${v.voice.padEnd(40)} ${v.name} — ${v.fits}\n`);
      }
    }
    return 0;
  }
  if (!dir) throw new UsageError('the film folder is missing');
  let film = loadFilm(dir);
  if (action === 'plan') {
    const plan = await voicePlan(film);
    if (values.json) {
      stdout.write(`${JSON.stringify(plan, null, 2)}\n`);
      return 0;
    }
    stdout.write(`voice: ${plan.voice.provider} ${plan.voice.voice ?? ''}${plan.voice.chosen ? ' (chosen for you; set film.json "voice" to change it)' : ''}\n`);
    if (plan.voice.provider === 'system' && process.platform === 'darwin') stdout.write(SAY_NOTICE);
    if (plan.ignoredDelivery?.length) stdout.write(`note: this voice ignores line delivery, so these lines are said as written: ${plan.ignoredDelivery.join(', ')}\n`);
    if (plan.missing?.length) stdout.write(`recordings missing for: ${plan.missing.join(', ')}\n`);
    for (const item of plan.items) stdout.write(`  ${item.line.padEnd(8)} ${String(item.chars).padStart(5)} chars  ${money(item.estimate)}\n`);
    stdout.write(`${plan.items.length} line(s) to synthesise, ${plan.cached} already cached. Estimate ${money(plan.total)}; the voice budget has ${money(plan.left)} left.\n`);
    stdout.write(`plan hash: ${plan.planHash}\n`);
    return 0;
  }
  if (action === 'synth') {
    let hash = values.approve;
    let approvedBy = 'user';
    if (values['within-budget']) {
      // a plan that costs nothing (the computer's own voice, or every line cached) needs no budget
      let plan = await voicePlan(film);
      if (plan.total > 0) {
        if (ensureExpressBudget(film)) film = loadFilm(film.dir);
        plan = await voicePlan(film);
      }
      hash = plan.planHash;
      approvedBy = 'budget';
      stdout.write(plan.total > 0
        ? `one-sentence mode: ${plan.items.length} line(s), estimate ${money(plan.total)}, within the budget of ${money(plan.left)} left\n`
        : `one-sentence mode: ${plan.items.length} line(s), at no cost\n`);
    }
    if (!hash) throw new UsageError('give --approve <plan hash> (from `scenedesk voice plan`), or --within-budget');
    const only = values.only?.split(',').map((s) => s.trim()).filter(Boolean);
    const result = await voiceSynth(film, hash, { only, approvedBy });
    stdout.write(`voice: ${result.made} made, ${result.cached} from the cache, ${money(result.spent)} spent\n`);
    if (process.platform === 'darwin' && (await voicePlan(film)).voice.provider === 'system') stdout.write(SAY_NOTICE);
    const missing = await materialize(film);
    if (missing.length) stdout.write(`still missing: ${missing.join(', ')}\n`);
    return 0;
  }
  if (action === 'import') {
    if (!folder) throw new UsageError('the folder of recordings is missing');
    const { imported, missing } = await importRecordings(film, folder);
    stdout.write(`imported ${imported.length} recording(s)${missing.length ? `; missing: ${missing.join(', ')}` : ''}\n`);
    return 0;
  }
  throw new UsageError(`unknown action '${action}'`);
});
