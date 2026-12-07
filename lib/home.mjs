// Where scenedesk keeps user data and where the running library lives, plus the one place secrets are read.
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

/** Environment variables that hold a secret. Everything redact() hides starts from this list. */
export const CREDENTIAL_NAMES = [
  'OPENAI_API_KEY',
  'VOLCENGINE_TTS_API_KEY',
  'VOLCENGINE_TTS_APP_ID',
  'VOLCENGINE_TTS_ACCESS_KEY',
];

/**
 * The user-data layout: absolute paths under SCENEDESK_HOME (default ~/.scenedesk). Read at call time, so a test
 * can point SCENEDESK_HOME somewhere else. Nothing is created here.
 */
export function home() {
  const root = resolve(process.env.SCENEDESK_HOME || join(homedir(), '.scenedesk'));
  return {
    root,
    lib: join(root, 'lib'),
    profiles: join(root, 'profiles'),
    styles: join(root, 'styles'),
    assets: join(root, 'assets'),
    cache: join(root, 'cache'),
    config: join(root, 'config.json'),
    credentials: join(root, 'credentials.json'),
    prices: join(root, 'prices.json'),
    privateTerms: join(root, 'private-terms.txt'),
  };
}

/**
 * The root of the library that is running: the checkout this file belongs to. It holds the venv, the browser
 * and the downloaded assets. It is not home().lib, which is only where the skill installs a copy.
 */
export function libRoot() {
  return resolve(import.meta.dirname, '..');
}

// ---------------------------------------------------------------- user settings & local audio

const settingsFile = () => join(home().root, 'settings.json');

/** Persistent user-wide settings (<user data>/settings.json): per-film budget, external audio folder, etc. */
export function userSettings() {
  try {
    const data = JSON.parse(readFileSync(settingsFile(), 'utf8'));
    return data !== null && typeof data === 'object' && !Array.isArray(data) ? data : {};
  } catch (err) {
    if (['ENOENT', 'ENOTDIR', 'EPERM', 'EACCES'].includes(err.code)) return {};
    throw err;
  }
}

/** Save updated user-wide settings to <user data>/settings.json. */
export function writeUserSettings(settings) {
  const file = settingsFile();
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(settings, null, 2)}\n`);
}

/**
 * An optional external local audio folder on the user's machine, kept outside both the repository and
 * <user data>: SCENEDESK_AUDIO_DIR wins over <user data>/settings.json (`audioDir`). Never written to a film or repo.
 * @returns {string | null}
 */
export function userAudioDir() {
  const fromEnv = process.env.SCENEDESK_AUDIO_DIR?.trim();
  if (fromEnv) return resolve(fromEnv);
  const fromSettings = userSettings().audioDir;
  return typeof fromSettings === 'string' && fromSettings.trim() !== '' ? resolve(fromSettings.trim()) : null;
}

/**
 * Set (or, with null, clear) the user's external local audio folder in <user data>/settings.json.
 * @param {string | null} dir
 * @returns {string | null}
 */
export function saveUserAudioDir(dir) {
  const s = userSettings();
  if (dir === null) {
    delete s.audioDir;
    writeUserSettings(s);
    return null;
  }
  const resolved = resolve(String(dir).trim());
  let isDir = false;
  try {
    isDir = statSync(resolved).isDirectory();
  } catch {
    // handled below
  }
  if (!isDir) throw new Error(`${resolved} is not an existing folder`);
  s.audioDir = resolved;
  writeUserSettings(s);
  return resolved;
}

/**
 * Resolve a relative sound or music path inside `audioDir`, refusing absolute paths or anything that leaves it.
 * @param {string} audioDir
 * @param {string} rel
 * @returns {string}
 */
export function resolveUserAudioPath(audioDir, rel) {
  const clean = String(rel ?? '').trim().replace(/\\/g, '/');
  if (clean === '' || clean.includes('\0') || isAbsolute(clean)) {
    throw new Error(`'${rel}' must be a relative path inside your local audio folder`);
  }
  const root = resolve(audioDir);
  const full = resolve(root, clean);
  const inside = relative(root, full);
  if (inside === '' || inside === '..' || inside.startsWith(`..${sep}`) || isAbsolute(inside)) {
    throw new Error(`'${rel}' must stay inside your local audio folder`);
  }
  return full;
}

// ---------------------------------------------------------------- credentials

const returned = new Set(); // every value readCredential() has handed out

const isSecret = (value) => typeof value === 'string' && value.trim() !== '';

// A missing file is an empty one. A damaged file is an error when `strict`; the message never quotes the file.
function loadCredentialsFile(strict) {
  const file = home().credentials;
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT' || !strict) return {};
    throw new Error(`cannot read ${file} (${err.code})`);
  }
  try {
    const data = JSON.parse(text);
    return data !== null && typeof data === 'object' ? data : {};
  } catch {
    if (strict) throw new Error(`${file} is not valid JSON`);
    return {};
  }
}

/**
 * A secret by name: the environment first, then credentials.json in the user-data folder. An empty value
 * counts as not set. The value is never logged; redact() will hide it from then on.
 * @param {string} name
 * @returns {string | undefined}
 */
export function readCredential(name) {
  let value = process.env[name];
  if (!isSecret(value)) {
    value = loadCredentialsFile(true)[name];
    if (typeof value === 'number') value = String(value);
  }
  if (!isSecret(value)) return undefined;
  // a value pasted with spaces or a newline around it is used, and hidden, without them
  value = value.trim();
  returned.add(value);
  return value;
}

// Every string or number anywhere inside a parsed credentials file.
function collectValues(node, into) {
  if (isSecret(node)) into.add(node);
  else if (typeof node === 'number') into.add(String(node));
  else if (node !== null && typeof node === 'object') for (const child of Object.values(node)) collectValues(child, into);
}

const EXTRA_SECRET_ENV = ['GEMINI_API_KEY', 'GOOGLE_API_KEY'];

// Everything redact() must hide, longest first so a value that contains another is hidden whole.
function secretValues() {
  const values = new Set(returned);
  for (const name of [...CREDENTIAL_NAMES, ...EXTRA_SECRET_ENV]) if (isSecret(process.env[name])) values.add(process.env[name]);
  collectValues(loadCredentialsFile(false), values);
  const spellings = new Set();
  for (const value of values) {
    for (const v of new Set([value, value.trim()])) {
      if (v === '') continue;
      spellings.add(v);
      spellings.add(JSON.stringify(v).slice(1, -1)); // as it reads inside JSON text
    }
  }
  return [...spellings].sort((a, b) => b.length - a.length);
}

/**
 * Replace every credential scenedesk knows with `[redacted]`: each value readCredential() has returned, every
 * value in credentials.json, and the environment value of each name in CREDENTIAL_NAMES. Never throws.
 * @param {string} text
 * @returns {string}
 */
export function redact(text) {
  let out = String(text);
  for (const value of secretValues()) out = out.split(value).join('[redacted]');
  return out;
}
