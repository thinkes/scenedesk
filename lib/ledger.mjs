// The costs ledger: every paid call a film makes, in costs.json, and the per-film budget it must stay inside
// (§6.6, §6.10). A batch shows its count and estimate first; a batch that would go over the budget stops
// before it calls anything. An entry is written as soon as its call succeeds, so a batch that fails half way
// is never counted twice, and a rerun pays only for what is left.
import { existsSync, readFileSync } from 'node:fs';
import { rename, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

export class BudgetError extends Error {
  constructor(message, { kind, left, estimate }) {
    super(message);
    this.name = 'BudgetError';
    Object.assign(this, { kind, left, estimate });
  }
}

const fileOf = (film) => join(resolve(typeof film === 'string' ? film : film.dir), 'costs.json');

/** Every entry of a film's ledger. */
export function ledger(film) {
  const file = fileOf(film);
  if (!existsSync(file)) return [];
  const list = JSON.parse(readFileSync(file, 'utf8'));
  return Array.isArray(list) ? list : [];
}

const queues = new Map();

/**
 * Add one entry: { kind: 'voice' | 'image', provider, model, units, estimate, actual, key, approvedBy? }.
 * Writes are atomic and take turns, so parallel calls never lose an entry.
 */
export function addCost(film, entry) {
  const file = fileOf(film);
  const run = (queues.get(file) ?? Promise.resolve()).then(async () => {
    const list = ledger(film);
    const saved = { ...entry, at: new Date().toISOString() };
    const temp = `${file}.${process.pid}.tmp`;
    try {
      await writeFile(temp, `${JSON.stringify([...list, saved], null, 2)}\n`);
      await rename(temp, file);
    } catch (err) {
      await rm(temp, { force: true });
      throw err;
    }
    return saved;
  });
  queues.set(file, run.catch(() => {}));
  return run;
}

const cost = (e) => (typeof e.actual === 'number' ? e.actual : typeof e.estimate === 'number' ? e.estimate : 0);

/** What a film has spent on a kind (actual cost where the provider reported it, else the estimate). */
export function spent(film, kind) {
  return ledger(film).filter((e) => e.kind === kind).reduce((n, e) => n + cost(e), 0);
}

/** The film's budget for a kind, from its settings. */
export function budgetOf(film, kind) {
  const amount = film.settings?.budget?.[kind] ?? film.json?.budget?.[kind];
  return typeof amount === 'number' ? amount : 0;
}

/** What is left of the budget. */
export function budgetLeft(film, kind) {
  return budgetOf(film, kind) - spent(film, kind);
}

const money = (n, currency = 'USD') => `${n.toFixed(n < 1 ? 4 : 2)} ${currency}`;

/** Throw a BudgetError when an estimate does not fit in what is left. */
export function assertBudget(film, kind, estimate) {
  const left = budgetLeft(film, kind);
  const currency = film.settings?.budget?.currency ?? 'USD';
  if (estimate > left + 1e-9) {
    throw new BudgetError(`the ${kind} budget has ${money(Math.max(0, left), currency)} left; this batch is estimated at ${money(estimate, currency)}. Raise budget.${kind} in film.json to go ahead.`, { kind, left, estimate });
  }
}
