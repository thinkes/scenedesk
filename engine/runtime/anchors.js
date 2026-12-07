// Anchors: times named by the narration, so that the picture follows the voice when the voice changes (§6.7).
// Pure; runs in Node and in the page.
//
// Grammar:
//
//   film.start | film.end
//   <line>[@<word>[#n]][.start|.end][(+|-)<seconds>]
//
//   l02              the start of line l02
//   l02.end          its end
//   l02@horse        the start of the first word "horse" in l02 (#2 for the second one)
//   l02@horse.end+0.2  0.2 s after that word ends
//   l03@失马          a run of characters, matched over the per-character tokens of a CJK line
//
// A number is taken as seconds from the start of the film. Words match after NFKC and case folding, with
// punctuation ignored.

const LINE_ID = /^[a-z0-9-]+$/;
const BEAT_REF = /^(beat|bar|drop)\.(\d+)$/;
const OFFSET = /([+-])(\d+(?:\.\d+)?|\.\d+)$/;
const EDGE = /\.(start|end)$/;
const PUNCT = /[\p{P}\p{S}\s]/gu;

const fold = (text) => String(text).normalize('NFKC').toLowerCase().replace(PUNCT, '');

/**
 * Split an anchor into its parts, without looking anything up. A hyphenated line id that ends in digits
 * ("intro-2") reads as a line with an offset, so resolveAnchor() also tries the whole name as a line.
 * @param {string} spec
 */
export function parseAnchor(spec) {
  const text = String(spec).trim();
  if (text === '') throw new Error('an anchor must not be empty');
  const parts = { text, line: null, word: null, n: 1, edge: null, offset: 0, film: false, beat: null };
  let rest = text;
  const offset = OFFSET.exec(rest);
  if (offset && offset.index > 0) {
    parts.offset = (offset[1] === '-' ? -1 : 1) * Number(offset[2]);
    rest = rest.slice(0, offset.index);
  }
  const edge = EDGE.exec(rest);
  if (edge) {
    parts.edge = edge[1];
    rest = rest.slice(0, edge.index);
  }
  if (rest === 'film') {
    parts.film = true;
    return parts;
  }
  const beatMatch = BEAT_REF.exec(rest);
  if (beatMatch) {
    const index = Number(beatMatch[2]);
    if (index < 1) throw new Error(`anchor '${text}': ${beatMatch[1]} index starts at 1`);
    parts.beat = { kind: beatMatch[1], index };
    return parts;
  }
  const at = rest.indexOf('@');
  parts.line = at < 0 ? rest : rest.slice(0, at);
  if (at >= 0) {
    let word = rest.slice(at + 1);
    const nth = /#(\d+)$/.exec(word);
    if (nth) {
      parts.n = Number(nth[1]);
      word = word.slice(0, nth.index);
    }
    if (word.trim() === '' || parts.n < 1) throw new Error(`anchor '${text}': the word after @ is missing`);
    parts.word = word;
  }
  if (!LINE_ID.test(parts.line)) throw new Error(`anchor '${text}': '${parts.line}' is not a line id`);
  return parts;
}

// The tokens of a line whose folded texts, joined, spell the folded word: start and end of the nth such run.
function findWord(line, word, n, spec) {
  const target = fold(word);
  if (target === '') throw new Error(`anchor '${spec}': the word '${word}' has no letters or digits`);
  const tokens = (line.words ?? []).map((w) => ({ ...w, key: fold(w.text) })).filter((w) => w.key !== '');
  let found = 0;
  for (let i = 0; i < tokens.length; i++) {
    let joined = '';
    for (let j = i; j < tokens.length && joined.length < target.length; j++) {
      joined += tokens[j].key;
      if (joined === target) {
        found++;
        if (found === n) return { start: tokens[i].start, end: tokens[j].end };
        break;
      }
      if (!target.startsWith(joined)) break;
    }
  }
  const which = n > 1 ? ` #${n}` : '';
  throw new Error(`anchor '${spec}': line ${line.id} has no word '${word}'${which}`);
}

/**
 * The time in seconds, from the start of the film, that an anchor names.
 * @param {string | number} spec
 * @param {{ duration: number, lines: { id: string, start: number, end: number, words?: { text: string, start: number, end: number }[] }[] }} timeline
 * @returns {number}
 */
export function resolveAnchor(spec, timeline) {
  if (typeof spec === 'number') {
    if (!Number.isFinite(spec)) throw new Error(`anchor ${spec} is not a number of seconds`);
    return spec;
  }
  if (!timeline || !Array.isArray(timeline.lines)) throw new Error('resolveAnchor needs a timeline');
  const byId = (id) => timeline.lines.find((line) => line.id === id);

  let parts = parseAnchor(spec);
  // "intro-2" is the line intro-2, not the line intro two seconds early, when there is such a line
  if (!parts.film && parts.offset !== 0 && parts.word === null && parts.edge === null && byId(String(spec).trim())) {
    parts = { ...parts, line: String(spec).trim(), offset: 0 };
  }

  let time;
  if (parts.film) {
    time = parts.edge === 'end' ? timeline.duration : 0;
  } else if (parts.beat) {
    const { kind, index } = parts.beat;
    if (kind === 'drop') {
      const drops = timeline.drops ?? [];
      if (index > drops.length) throw new Error(`anchor '${parts.text}': timeline has only ${drops.length} drop(s)`);
      time = drops[index - 1];
    } else {
      const beats = timeline.beats ?? [];
      const bpb = timeline.beatsPerBar ?? 4;
      const idx = kind === 'bar' ? (index - 1) * bpb : index - 1;
      if (idx < 0 || idx >= beats.length) throw new Error(`anchor '${parts.text}': ${kind}.${index} is outside the timeline's ${beats.length} beat(s)`);
      time = beats[idx];
    }
  } else {
    const line = byId(parts.line);
    if (!line) throw new Error(`anchor '${parts.text}': there is no line '${parts.line}' in the timeline`);
    if (parts.word === null) {
      time = parts.edge === 'end' ? line.end : line.start;
    } else {
      const word = findWord(line, parts.word, parts.n, parts.text);
      time = parts.edge === 'end' ? word.end : word.start;
    }
  }
  return Math.round((time + parts.offset) * 1e6) / 1e6;
}
