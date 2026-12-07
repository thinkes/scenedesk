// Repository check: every library item in reach validates, and every sound in a pack is CC0 or public domain, or
// CC BY with its attribution.
import { allEntries, libraryRoots, soundPacks, validateItem } from '../lib/library.mjs';

export function libraryCheck(roots = libraryRoots()) {
  const entries = allEntries(roots);
  const ids = new Set(entries.map((e) => e.item.id));
  const items = entries.flatMap((e) => validateItem(e, { ids }).map((message) => ({ id: e.item.id, message })));
  for (const { pack, manifest } of soundPacks()) {
    for (const s of manifest.sounds ?? []) {
      const ok = ['CC0-1.0', 'public-domain'].includes(s.licence) || (s.licence === 'CC-BY-4.0' && s.attribution);
      if (!ok) items.push({ id: s.id, message: `${pack}/${s.id}: its licence (${s.licence}) is not CC0, public domain, or credited CC BY` });
    }
  }
  return {
    name: 'library',
    status: items.length ? 'fail' : 'pass',
    summary: items.length ? items.map((i) => i.message).join('; ') : `${entries.length} item(s) valid; every pack sound licensed`,
    items,
  };
}

export const run = () => libraryCheck();
