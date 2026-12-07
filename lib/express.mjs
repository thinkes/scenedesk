// One-sentence (express) mode (§6.1): the film is made through to delivery without stopping at the gates. It
// spends only within a per-film budget the user has set; the built-in default does not count. Without one, the
// first spending step stops once and asks; `scenedesk budget` saves the answer to <user data>/settings.json, and
// every later film uses it.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { userSettings, writeUserSettings } from './home.mjs';

export { userSettings };

export class AskBudget extends Error {
  constructor() {
    super('one-sentence mode spends only within a budget you have set, and none is set yet. Ask the user for a per-film budget for voice and pictures (USD), then run `scenedesk budget --voice <n> --images <n>`; it is saved for every later film.');
    this.code = 'ask-budget';
    this.asked = 'budget';
  }
}

/** Save the user's per-film budget (and, for one film, confirm it in its film.json). */
export function saveUserBudget({ voice, images, currency = 'USD' }, { filmDir } = {}) {
  for (const [k, v] of Object.entries({ voice, images })) if (!(typeof v === 'number' && Number.isFinite(v) && v >= 0)) throw new Error(`the ${k} budget must be a number, 0 or more`);
  const s = userSettings();
  s.budget = { voice, images, currency };
  writeUserSettings(s);
  if (filmDir) confirmFilmBudget(filmDir, s.budget, 'user');
  return s.budget;
}

function confirmFilmBudget(filmDir, budget, by) {
  const file = join(filmDir, 'film.json');
  const json = JSON.parse(readFileSync(file, 'utf8'));
  json.budget = { ...budget };
  json.budgetConfirmed = by;
  writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`);
}

/**
 * In express mode, before spending: the film's budget must be one the user set (in film.json, confirmed; in the
 * profile; or in <user data>/settings.json, which is then written into film.json). Throws AskBudget otherwise.
 * @returns {boolean} true when film.json was updated (reload the film)
 */
export function ensureExpressBudget(film) {
  if (film.settings?.mode === 'gated') throw new Error('this film is in gated mode: a person approves each plan (`--approve <plan hash>`)');
  if (film.json.budgetConfirmed) return false;
  if (film.profile?.json?.budget) {
    confirmFilmBudget(film.dir, { ...film.json.budget, ...film.profile.json.budget }, 'profile');
    return true;
  }
  const user = userSettings().budget;
  if (user) {
    confirmFilmBudget(film.dir, user, 'user settings');
    return true;
  }
  throw new AskBudget();
}
