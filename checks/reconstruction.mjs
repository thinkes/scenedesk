// Reconstruction check (Phase 4C): in a documentary or factual film (`genre: 'documentary'` or `factual: true`),
// every generated or staged picture or clip on screen must carry a visible reconstruction label for as long as it
// is shown, so a viewer never mistakes it for archival evidence.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pageFactsFor } from './page.mjs';

// Words that label a picture as made, not recorded (docs/genres.md: Reconstruction, Illustration; 情景再现, 示意).
const LABEL_PATTERN = /\b(reconstruct(?:ion|ed)?|illustrat(?:ion|ed|ive)|dramati[sz](?:ation|ed)|staged|re-?enactment|ai[\s-]generated|simulated)\b|重建|重现|复原|还原|情景再现|示意|模拟/i;
const GRACE_SECONDS = 0.25;

function readJson(file) {
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * True when a manifest entry is generated or staged material rather than a record: marked so (`generated`,
 * `staged`, `reconstruction`, or the role `staged`/`reconstruction`, as `art import --role staged` writes), a clip
 * made with `media fulfill --via`, or a picture whose provider is not `import` (every picture generator and the
 * agent's own image tool; found and imported pictures are recorded as `import`).
 */
export function isReconstructionEntry(entry) {
  if (!entry || typeof entry !== 'object') return false;
  if (entry.reconstruction === true || entry.staged === true || entry.generated === true) return true;
  if (entry.role === 'staged' || entry.role === 'reconstruction') return true;
  if (entry.licence === 'generated' || (typeof entry.via === 'string' && entry.via !== '')) return true;
  return typeof entry.provider === 'string' && entry.provider !== '' && entry.provider.toLowerCase() !== 'import';
}

/** Collect the names of generated/staged assets (`<name>`) and clips (`clip:<name>`) from a film's manifests. */
export function reconstructionTargets(film) {
  const names = new Set();
  if (!film?.dir) return names;
  const art = readJson(join(film.dir, 'art', 'manifest.json'));
  for (const [name, entry] of Object.entries(art?.assets ?? {})) {
    if (isReconstructionEntry(entry)) names.add(name);
  }
  const media = readJson(join(film.dir, 'media', 'manifest.json'));
  for (const [name, entry] of Object.entries(media?.clips ?? {})) {
    if (isReconstructionEntry(entry)) names.add(`clip:${name}`);
  }
  return names;
}

function hasLabelAt(texts, t, tolerance) {
  let best = null;
  let bestDiff = Infinity;
  for (const sample of texts ?? []) {
    const diff = Math.abs(sample.t - t);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = sample;
    }
  }
  if (!best || bestDiff > tolerance) return false;
  return (best.items ?? []).some((it) => it.role !== 'subtitle' && LABEL_PATTERN.test(String(it.text ?? '')));
}

export function reconstructionCheck(film, facts, { targets } = {}) {
  const factual = film?.settings?.genre === 'documentary' || film?.json?.genre === 'documentary' || film?.json?.factual === true;
  if (!factual) return { name: 'reconstruction', status: 'pass', summary: 'not a factual film', items: [] };
  const flagged = targets ?? reconstructionTargets(film);
  if (flagged.size === 0) {
    return { name: 'reconstruction', status: 'pass', summary: 'no generated or staged pictures in this factual film', items: [] };
  }
  const dt = 1 / Math.max(1, facts?.fps ?? 24);
  const textTolerance = Math.max(0.15, 1.5 / Math.max(1, facts?.textHz ?? 10));
  const open = new Map();
  const gaps = [];

  const flush = (name) => {
    const span = open.get(name);
    if (!span) return;
    open.delete(name);
    const dur = span.to - span.from + dt;
    if (dur > GRACE_SECONDS) {
      gaps.push({
        asset: name,
        from: Math.round(span.from * 100) / 100,
        to: Math.round(span.to * 100) / 100,
        duration: Math.round(dur * 100) / 100,
        message: `${name} is shown from ${span.from.toFixed(1)} s to ${span.to.toFixed(1)} s without a visible reconstruction label`,
      });
    }
  };

  for (const frame of facts?.frames ?? []) {
    const shown = new Set((frame.assets ?? []).map((a) => a.name).filter((n) => flagged.has(n)));
    const labelled = shown.size > 0 && hasLabelAt(facts.texts, frame.t, textTolerance);
    for (const name of [...open.keys()]) {
      if (!shown.has(name) || labelled) flush(name);
    }
    if (!labelled) {
      for (const name of shown) {
        const cur = open.get(name);
        if (cur) cur.to = frame.t;
        else open.set(name, { from: frame.t, to: frame.t });
      }
    }
  }
  for (const name of [...open.keys()]) flush(name);

  if (gaps.length === 0) {
    return {
      name: 'reconstruction',
      status: 'pass',
      summary: `${flagged.size} generated or staged picture(s) labelled on screen throughout`,
      items: [],
    };
  }
  return {
    name: 'reconstruction',
    status: 'fail',
    summary: gaps.map((g) => g.message).join('; '),
    items: gaps,
  };
}

export async function run(film, ctx = {}) {
  return reconstructionCheck(film, ctx.facts ?? (await pageFactsFor(film)));
}
