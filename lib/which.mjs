// Finding a program the way a shell would, and starting it without one. PATH (and, on Windows, PATHEXT) are
// read from the environment the program will get, not from ours. An npm `.cmd` shim on Windows is run through
// the JavaScript file it names, so no argument (a prompt, say) ever passes through cmd.exe.
import { accessSync, constants, readFileSync, statSync } from 'node:fs';
import { delimiter, dirname, join, resolve } from 'node:path';

/**
 * Whether `file` is a file this system can run. On Windows any file counts: PATHEXT decides what runs.
 * @param {string} file
 * @param {NodeJS.Platform} [platform]
 */
export function isExecutableFile(file, platform = process.platform) {
  try {
    if (platform !== 'win32') accessSync(file, constants.X_OK);
    return statSync(file).isFile();
  } catch {
    return false;
  }
}

// A variable of `env` by name, ignoring case on Windows, where `Path` and `PATH` are the same variable.
function envValue(env, name, platform) {
  if (platform !== 'win32') return env[name];
  const key = Object.keys(env).find((k) => k.toUpperCase() === name);
  return key === undefined ? undefined : env[key];
}

/**
 * Resolve a command the way a shell would, with the PATH of `env`. A name with a slash (or, on Windows, a
 * backslash) is a path. On Windows a name is tried with each PATHEXT extension (.EXE, .CMD, …), and as it is only
 * when it already ends with one of them: npm puts an extensionless shell script beside every `.cmd` shim, and
 * Windows cannot start that.
 * @param {string} command
 * @param {NodeJS.ProcessEnv} [env]
 * @param {NodeJS.Platform} [platform]
 * @returns {string | undefined} the file, or undefined when there is none
 */
export function findExecutable(command, env = process.env, platform = process.platform) {
  const win = platform === 'win32';
  const pathext = win ? (envValue(env, 'PATHEXT', platform) ?? '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean) : [];
  const tryFile = (base) => {
    if (!win) return isExecutableFile(base, platform) ? base : undefined;
    const lower = base.toLowerCase();
    const candidates = pathext.some((ext) => lower.endsWith(ext.toLowerCase())) ? [base] : [];
    // both spellings of each extension, for file systems that tell them apart
    for (const ext of pathext) candidates.push(`${base}${ext.toLowerCase()}`, `${base}${ext.toUpperCase()}`);
    return [...new Set(candidates)].find((candidate) => isExecutableFile(candidate, platform));
  };
  if (command.includes('/') || (win && command.includes('\\'))) return tryFile(resolve(command));
  const dirs = (envValue(env, 'PATH', platform) ?? '').split(win ? ';' : delimiter);
  for (const dir of dirs) {
    if (dir === '') continue;
    const found = tryFile(join(dir, command));
    if (found) return found;
  }
  return undefined;
}

/**
 * The JavaScript file an npm `.cmd` shim runs, or undefined when `file` is not one.
 * @param {string} file the shim
 * @param {string} [text] its contents, when they are already read
 * @returns {string | undefined}
 */
export function npmShimEntry(file, text) {
  let source = text;
  if (source === undefined) {
    try {
      source = readFileSync(file, 'utf8');
    } catch {
      return undefined;
    }
  }
  // "%dp0%\node_modules\pkg\bin\cli.js" in today's shims, "%~dp0\node_modules\…" in older ones
  const match = /"%~?dp0%?\\([^"%]+?\.[cm]?js)"/i.exec(source);
  return match ? join(dirname(file), ...match[1].split('\\')) : undefined;
}

/**
 * How to start `file` with `args` without a shell. On Windows a `.cmd` or `.bat` file cannot be started directly,
 * and starting it through cmd.exe would let an argument be read as commands; an npm shim is therefore run as
 * `node <its entry> …args` with this Node, and any other batch file is refused.
 * @param {string} file
 * @param {string[]} [args]
 * @param {NodeJS.Platform} [platform]
 * @returns {{ command: string, args: string[] }}
 */
export function spawnable(file, args = [], platform = process.platform) {
  if (platform !== 'win32' || !/\.(?:cmd|bat)$/i.test(file)) return { command: file, args };
  const entry = npmShimEntry(file);
  if (!entry) {
    throw new Error(`${file} is a batch file, which cannot be started safely without cmd.exe; point scenedesk at the program itself (its .exe)`);
  }
  return { command: process.execPath, args: [entry, ...args] };
}
