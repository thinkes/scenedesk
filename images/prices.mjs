// Image prices: the defaults (images/prices.default.json), with the user's prices.json `images` section over
// them. Used to estimate a batch before any call, and to cost a picture from the usage a provider reports.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { home } from '../lib/home.mjs';

const DEFAULTS = JSON.parse(readFileSync(join(import.meta.dirname, 'prices.default.json'), 'utf8'));

export function imagePrices() {
  let user = {};
  try {
    user = JSON.parse(readFileSync(home().prices, 'utf8')).images ?? {};
  } catch {
    user = {};
  }
  const merged = structuredClone(DEFAULTS);
  for (const [provider, models] of Object.entries(user)) merged[provider] = { ...(merged[provider] ?? {}), ...models };
  return merged;
}

function entryFor(provider, model, prices) {
  const table = prices[provider] ?? {};
  return table[model] ?? table['*'] ?? null;
}

/**
 * What one picture is expected to cost before it is made.
 * @returns {number} in the table's currency
 */
export function estimateImage(provider, { model, size = '1024x1024', quality = 'medium', n = 1 } = {}, prices = imagePrices()) {
  const entry = entryFor(provider, model, prices);
  if (!entry) throw new Error(`no image price for ${provider} ${model ?? ''}; add it to <user data>/prices.json under "images"`);
  if (typeof entry.perImage === 'number') return entry.perImage * n;
  const [w, h] = size.split('x').map(Number);
  const base = entry.perImage1024?.[quality] ?? entry.perImage1024?.high ?? 0;
  return Math.round(base * ((w * h) / (1024 * 1024)) * n * 1e6) / 1e6;
}

/** What a picture cost, from the token usage a provider reported, or null when the table cannot say. */
export function costFromUsage(provider, model, usage, prices = imagePrices()) {
  const rates = entryFor(provider, model, prices)?.tokens;
  if (!rates || !usage) return null;
  const textIn = usage.input_tokens_details?.text_tokens ?? (usage.input_tokens_details ? 0 : usage.input_tokens ?? 0);
  const imageIn = usage.input_tokens_details?.image_tokens ?? 0;
  const out = usage.output_tokens ?? 0;
  return Math.round(((textIn * rates.textIn + imageIn * rates.imageIn + out * rates.imageOut) / 1e6) * 1e6) / 1e6;
}
