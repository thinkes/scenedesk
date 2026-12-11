// What a made file was made from: the contents of its sources at the moment it was made, kept in review/made.json.
// `scenedesk status` compares a made file's time with its sources' times, and a checkout, a copy or an unzip gives
// every file a new time; when the times say "out of date", the contents recorded here can still say "as made".
//
// The record keeps one digest per made file (no times, no paths of this machine), so it stays the same when nothing
// changed and travels with the film.
import { closeSync, existsSync, openSync, readdirSync, readFileSync, readSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { sha256 } from './hash.mjs';

const RECORD = ['review', 'made.json'];
const BIG = 4 * 1024 * 1024;

/** A file's fingerprint: its bytes' SHA-256; for a large file, its size and the hashes of its first and last 64 KB. */
function fingerprint(file) {
  let fd;
  try {
    const st = statSync(file);
    if (!st.isFile()) return 'not a file';
    if (st.size <= BIG) return sha256(readFileSync(file));
    fd = openSync(file, 'r');
    const head = Buffer.alloc(65536);
    const tail = Buffer.alloc(65536);
    readSync(fd, head, 0, head.length, 0);
    readSync(fd, tail, 0, tail.length, st.size - tail.length);
    return `${st.size}:${sha256(head)}:${sha256(tail)}`;
  } catch {
    return 'absent';
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

/** The digest of a set of source files, by their paths in the film and their contents. */
export function sourcesDigest(filmDir, sources) {
  const lines = [...new Set(sources)].map((file) => `${relative(filmDir, file).replace(/\\/g, '/')}\0${fingerprint(file)}`).sort();
  return sha256(lines.join('\n'));
}

function readRecord(filmDir) {
  try {
    return JSON.parse(readFileSync(join(filmDir, ...RECORD), 'utf8'));
  } catch {
    return {};
  }
}

/**
 * Record what `made` (a path in the film, such as 'out/film.mp4') was made from, right after making it.
 * @param {string} filmDir
 * @param {string} made
 * @param {string[]} sources absolute paths
 */
export function recordMade(filmDir, made, sources) {
  if (!existsSync(join(filmDir, 'review'))) return;
  const record = readRecord(filmDir);
  const digest = sourcesDigest(filmDir, sources);
  if (record[made] === digest) return;
  record[made] = digest;
  const sorted = Object.fromEntries(Object.keys(record).sort().map((k) => [k, record[k]]));
  const file = join(filmDir, ...RECORD);
  writeFileSync(`${file}.tmp`, `${JSON.stringify(sorted, null, 2)}\n`);
  renameSync(`${file}.tmp`, file);
}

/** Whether `made` was recorded as made from sources with exactly these contents. */
export function madeFrom(filmDir, made, sources) {
  const recorded = readRecord(filmDir)[made];
  return Boolean(recorded) && recorded === sourcesDigest(filmDir, sources);
}

/** The sources of each file `scenedesk status` looks at, the same lists for the makers and for status. */
export function madeSources(film) {
  const p = (...parts) => join(film.dir, ...parts);
  const files = (dir, ext) => {
    try {
      return readdirSync(p(dir)).filter((f) => f.endsWith(ext)).map((f) => p(dir, f));
    } catch {
      return [];
    }
  };
  const drawn = [p('film.js'), ...files('shots', '.js')];
  return {
    'review/script.md': [p('script.json')],
    'timeline.json': [p('script.json'), p('voice', 'voice.json')],
    'review/stills': drawn,
    'review/storyboard': drawn,
    'review/storyboard.md': drawn,
    'out/film.mp4': [...drawn, p('timeline.json'), p('music', 'cues.json'), p('voice', 'voice.json'), p('art', 'manifest.json'), p('media', 'manifest.json'), p('film.json'), p('cover.js')],
  };
}
