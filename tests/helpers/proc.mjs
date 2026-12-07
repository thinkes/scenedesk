// Helpers for tests about processes: the CLI as a child process, and the processes it leaves behind.
import { execFileSync, spawn } from 'node:child_process';
import { join } from 'node:path';
import { REPO } from './page.mjs';

/** Every process below pid, found from `ps` (leaving out the `ps` that is looking). */
export function descendants(pid) {
  const rows = execFileSync('ps', ['-A', '-o', 'pid=,ppid=,comm='], { encoding: 'utf8' })
    .trim()
    .split('\n')
    .map((line) => line.trim().split(/\s+/))
    .filter(([, parent, comm]) => !(Number(parent) === process.pid && /(^|\/)ps$/.test(comm ?? '')))
    .map(([child, parent]) => [Number(child), Number(parent)]);
  const children = new Map();
  for (const [child, parent] of rows) {
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(child);
  }
  const out = [];
  const walk = (p) => {
    for (const c of children.get(p) ?? []) {
      out.push(c);
      walk(c);
    }
  };
  walk(pid);
  return out;
}

/** Whether a process is still running (a zombie counts as gone). */
export function alive(pid) {
  try {
    const state = execFileSync('ps', ['-o', 'stat=', '-p', String(pid)], { encoding: 'utf8' }).trim();
    return state !== '' && !state.startsWith('Z');
  } catch {
    return false;
  }
}

/**
 * Run the CLI. Resolves `ready` when a stdout line matches waitFor, and `exit` with { code, signal, stdout, stderr }.
 */
export function spawnCli(args, { waitFor, env = {} } = {}) {
  const child = spawn(process.execPath, [join(REPO, 'cli', 'scenedesk.mjs'), ...args], { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = '';
  let stderr = '';
  let readyResolve;
  const ready = new Promise((r) => {
    readyResolve = r;
  });
  child.stdout.on('data', (c) => {
    stdout += c;
    if (waitFor && waitFor.test(stdout)) readyResolve();
  });
  child.stderr.on('data', (c) => {
    stderr += c;
  });
  const exit = new Promise((r) => child.on('close', (code, signal) => r({ code, signal, stdout, stderr })));
  exit.then(() => readyResolve());
  return { child, ready, exit };
}
