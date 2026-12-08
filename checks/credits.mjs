// Credits: no tool or vendor name is written on screen as if it were part of the film (checks/credits-denylist.json,
// case-insensitive; subtitles, which carry the narration, are left out; a film about a tool lists it in
// checks.credits.allow), and out/CREDITS.md names every font,
// music file, image provider and model, found or imported picture, voice provider and model, and every sound
// that is not CC0.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { requiredCredits } from '../lib/credits.mjs';
import { libRoot } from '../lib/home.mjs';
import { textSpans } from './facts.mjs';
import { pageFactsFor } from './page.mjs';

const DENY = JSON.parse(readFileSync(join(libRoot(), 'checks', 'credits-denylist.json'), 'utf8'));
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const matcher = (name) => (/^[\x20-\x7e]+$/.test(name) ? new RegExp(`(^|[^A-Za-z])${escape(name)}([^A-Za-z]|$)`, 'i') : new RegExp(escape(name)));

/**
 * On-screen texts that name a tool or vendor.
 * @param {object[]} spans
 * @param {{ allow?: string[] }} [o] names the film is about (a commercial for the tool), which it may show
 */
export function deniedOnScreen(spans, { allow = [] } = {}) {
  const allowed = new Set(allow.map((a) => String(a).toLowerCase()));
  const out = [];
  for (const s of spans) {
    if (s.role === 'subtitle') continue;
    for (const name of DENY) if (!allowed.has(name.toLowerCase()) && matcher(name).test(s.text)) out.push({ id: s.id, text: s.text, name, t: s.from });
  }
  return out;
}

export function creditsCheck(film, facts) {
  const allow = film?.settings?.checks?.credits?.allow ?? [];
  const items = deniedOnScreen(textSpans(facts), { allow }).map((d) => ({ ...d, message: `"${d.text}" (${d.id}, at ${d.t.toFixed(1)} s) names ${d.name} on screen` }));
  const file = join(film.dir, 'out', 'CREDITS.md');
  if (!existsSync(file)) items.push({ message: 'there is no out/CREDITS.md yet (`scenedesk deliver` writes it)' });
  else {
    const text = readFileSync(file, 'utf8');
    for (const name of requiredCredits(film)) if (!text.includes(name)) items.push({ name, message: `out/CREDITS.md does not name ${name}` });
  }
  return {
    name: 'credits',
    status: items.length ? 'fail' : 'pass',
    summary: items.length ? items.map((i) => i.message).join('; ') : 'nothing on screen names a tool, and the credits name everything used',
    items,
  };
}

export async function run(film, ctx = {}) {
  return creditsCheck(film, ctx.facts ?? (await pageFactsFor(film)));
}
