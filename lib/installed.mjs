// What `scenedesk setup` has installed and checked, kept in <library>/.setup.json as { installed: { id: version } }.
//
// Setup writes an id only after the item has been installed and verified, and takes it out again before it
// installs the item anew, so an interrupted or failed run leaves no record for what it did not finish.
// `doctor` counts an item as installed only when it is recorded here. The version says what was installed:
// the pinned SHA-256 of a file, the hash of a lock file, or a package version.
import { readdirSync, readFileSync } from 'node:fs';
import { rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const RECORD = '.setup.json';
const BROWSER_FOLDER = 'chromium_headless_shell-'; // followed by Playwright's revision number

/**
 * The ids that setup has recorded, each with its version. A missing or damaged file is an empty record.
 * @param {string} libDir the library whose record to read
 * @returns {Map<string, string>}
 */
export function readInstalled(libDir) {
  try {
    const { installed } = JSON.parse(readFileSync(join(libDir, RECORD), 'utf8'));
    if (installed === null || typeof installed !== 'object' || Array.isArray(installed)) return new Map();
    return new Map(Object.entries(installed).filter(([, version]) => typeof version === 'string'));
  } catch {
    return new Map();
  }
}

// The file is replaced in one step, so a reader never sees half of it.
async function writeRecord(libDir, installed) {
  const file = join(libDir, RECORD);
  const temp = `${file}.${process.pid}.tmp`;
  try {
    await writeFile(temp, `${JSON.stringify({ installed: Object.fromEntries(installed) }, null, 2)}\n`);
    await rename(temp, file);
  } catch (err) {
    await rm(temp, { force: true });
    throw err;
  }
}

/**
 * Record that `id` is installed at `version`, keeping every other id.
 * @param {string} libDir
 * @param {string} id
 * @param {string} version
 * @returns {Promise<void>}
 */
export async function recordInstalled(libDir, id, version) {
  await writeRecord(libDir, readInstalled(libDir).set(id, version));
}

/**
 * Take `id` out of the record, keeping every other id. Nothing says that it is installed again until
 * `recordInstalled` does. Setup calls this before it installs an item anew, because installing may empty or
 * replace what the old record described. Nothing is written when `id` is not recorded.
 * @param {string} libDir
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function forgetInstalled(libDir, id) {
  const installed = readInstalled(libDir);
  if (installed.delete(id)) await writeRecord(libDir, installed);
}

/**
 * The folder Playwright made for the headless browser in <library>/.browsers, if there is one. It can be
 * there while the download is unfinished, so it does not show that the browser is installed.
 * @param {string} libDir
 * @returns {string | undefined}
 */
export function browserFolder(libDir) {
  try {
    const name = readdirSync(join(libDir, '.browsers')).find((entry) => entry.startsWith(BROWSER_FOLDER));
    return name === undefined ? undefined : join(libDir, '.browsers', name);
  } catch {
    return undefined;
  }
}
