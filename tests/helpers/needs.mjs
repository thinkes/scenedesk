// What a test needs from the machine beyond Node: ffmpeg, the headless browser, the Python environment, the
// small speech model. A test that needs a piece the machine lacks is skipped, naming the piece, so the portable
// tests run anywhere (the cross-platform CI job installs none of them).
//
// With SCENEDESK_REQUIRE_TOOLS=1 (the full-pipeline CI job, or any machine set up with `scenedesk setup`) a missing
// piece fails the test file instead, so nothing is skipped without anyone noticing.
//
//   test('mastering reaches −14 LUFS', { skip: needs('ffmpeg') }, async () => { … });
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { libRoot } from '../../lib/home.mjs';
import { browserFolder } from '../../lib/installed.mjs';
import { venvPythonPath } from '../../lib/py.mjs';
import { findExecutable } from '../../lib/which.mjs';

const ROOT = libRoot();

const PIECES = {
  ffmpeg: () => Boolean(findExecutable('ffmpeg') && findExecutable('ffprobe')),
  browser: () => existsSync(join(ROOT, 'node_modules', 'playwright-core', 'package.json')) && Boolean(browserFolder(ROOT)),
  python: () => existsSync(venvPythonPath(ROOT)),
  whisper: () => existsSync(join(ROOT, 'models', 'whisper', 'small', 'model.bin')),
};

const known = new Map();
const has = (piece) => {
  if (!Object.hasOwn(PIECES, piece)) throw new Error(`needs(): there is no piece called '${piece}'; there are ${Object.keys(PIECES).join(', ')}`);
  if (!known.has(piece)) known.set(piece, PIECES[piece]());
  return known.get(piece);
};

/**
 * `false` when the machine has every piece named; otherwise why the test is skipped. Throws instead when
 * SCENEDESK_REQUIRE_TOOLS=1.
 * @param {...('ffmpeg' | 'browser' | 'python' | 'whisper')} pieces
 * @returns {false | string}
 */
export function needs(...pieces) {
  const missing = pieces.filter((piece) => !has(piece));
  if (missing.length === 0) return false;
  if (process.env.SCENEDESK_REQUIRE_TOOLS === '1') {
    throw new Error(`SCENEDESK_REQUIRE_TOOLS=1, and this machine has no ${missing.join(', ')}: run \`node cli/scenedesk.mjs doctor\``);
  }
  return `needs ${missing.join(' and ')} (see \`scenedesk doctor\`)`;
}
