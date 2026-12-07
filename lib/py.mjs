// Python helpers: small scripts that take JSON on stdin and give JSON on stdout, run with the library's own
// Python environment (<library>/.venv) in isolated mode (-I), so nothing from the user's Python leaks in.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { libRoot, redact } from './home.mjs';
import { spawnTracked } from './proc.mjs';

/** Expected path to the library's Python inside .venv (macOS/Linux: .venv/bin/python; Windows: .venv/Scripts/python.exe). */
export function venvPythonPath(libDir = libRoot(), platform = process.platform) {
  return join(libDir, '.venv', platform === 'win32' ? 'Scripts' : 'bin', platform === 'win32' ? 'python.exe' : 'python');
}

/** The library's Python. */
export function venvPython(libDir = libRoot()) {
  const python = venvPythonPath(libDir);
  if (!existsSync(python)) throw new Error('the Python environment is not installed; run `node cli/scenedesk.mjs setup --yes`');
  return python;
}

/**
 * Run a helper script with JSON in and JSON out.
 * @param {string} script an absolute path
 * @param {object} input
 * @param {{ env?: Record<string, string>, timeoutMs?: number, signal?: AbortSignal }} [options]
 * @returns {Promise<any>}
 */
export function runPython(script, input, { env = {}, timeoutMs = 0, signal } = {}) {
  return new Promise((resolveRun, reject) => {
    const child = spawnTracked(venvPython(), ['-I', script], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, PYTHONIOENCODING: 'utf-8', HF_HUB_OFFLINE: '1', TRANSFORMERS_OFFLINE: '1', ...env },
    });
    const out = [];
    let err = '';
    child.stdout.on('data', (c) => out.push(c));
    child.stderr.on('data', (c) => {
      err = (err + c).slice(-20000);
    });
    let timer;
    if (timeoutMs > 0) timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
    const onAbort = () => child.kill('SIGKILL');
    signal?.addEventListener('abort', onAbort, { once: true });
    child.on('error', (e) => reject(new Error(`python could not start (${e.code ?? e.message})`)));
    child.on('close', (code, sig) => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      const text = Buffer.concat(out).toString('utf8');
      if (code !== 0) {
        const name = script.split(/[\\/]/).pop();
        reject(new Error(`${name} failed (${sig ?? `exit ${code}`}): ${redact(err.trim().split('\n').slice(-12).join('\n'))}`));
        return;
      }
      try {
        resolveRun(JSON.parse(text));
      } catch {
        reject(new Error(`${script.split(/[\\/]/).pop()} did not answer with JSON: ${redact(text.slice(0, 300))}`));
      }
    });
    child.stdin.on('error', () => {});
    child.stdin.end(JSON.stringify(input));
  });
}
