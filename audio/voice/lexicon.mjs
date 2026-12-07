// The pronunciation lexicon: a profile's lexicon.json, { entries: [{ write, say }] }. What is written is what
// the subtitles and the script keep; what is said is what the voice is given. The longest match wins.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The film's lexicon entries (its profile's, then its own lexicon.json), longest first. */
export function loadLexicon(film) {
  const entries = [];
  for (const dir of [film.profile?.dir, film.dir].filter(Boolean)) {
    const file = join(dir, 'lexicon.json');
    if (!existsSync(file)) continue;
    const json = JSON.parse(readFileSync(file, 'utf8'));
    for (const e of json.entries ?? []) {
      if (typeof e.write === 'string' && e.write !== '' && typeof e.say === 'string') entries.push(e);
    }
  }
  return entries.sort((a, b) => b.write.length - a.write.length);
}

/** The text the voice is given. */
export function applyLexicon(text, entries) {
  let out = '';
  let i = 0;
  outer: while (i < text.length) {
    for (const e of entries) {
      if (text.startsWith(e.write, i)) {
        out += e.say;
        i += e.write.length;
        continue outer;
      }
    }
    out += text[i];
    i++;
  }
  return out;
}
