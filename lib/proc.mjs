// The process registry. Every process started through spawnTracked() is killed, together with everything it
// started, on SIGINT, SIGTERM and exit. An interrupted run leaves no ffmpeg or worker behind.
//
// On macOS and Linux each child leads its own process group, and a signal to the group reaches the whole tree.
// Windows has no process groups: there `taskkill /T` ends the child and every process it started.
import { spawn, spawnSync } from 'node:child_process';

const WINDOWS = process.platform === 'win32';

const SIGNALS = ['SIGINT', 'SIGTERM'];
const GRACE_MS = 2000;

const tracked = new Set(); // children whose process has not ended yet
let exitHandlerInstalled = false;
let signalHandlersInstalled = false;
let stopping = false;

/**
 * Like child_process.spawn, with two differences: the child leads its own process group (on Windows: it opens no
 * console window), and it is registered. killAllTracked() and the signal and exit handlers can therefore kill it
 * with everything it started. On macOS and Linux the child no longer shares the terminal's Ctrl-C; our own SIGINT
 * handler does that job.
 * @param {string} cmd
 * @param {string[]} [args]
 * @param {import('node:child_process').SpawnOptions} [opts]
 * @returns {import('node:child_process').ChildProcess}
 */
export function spawnTracked(cmd, args = [], opts = {}) {
  installHandlers();
  // `detached` on Windows would not make a group but a process with a console of its own
  const child = spawn(cmd, args, { ...opts, detached: !WINDOWS, windowsHide: true });
  if (child.pid !== undefined) {
    tracked.add(child);
    child.once('exit', () => tracked.delete(child));
  }
  return child;
}

/**
 * Stop every tracked tree: SIGTERM to each group, then SIGKILL to any whose process is still running after
 * `graceMs`. Resolves once they have ended and been reaped.
 * @param {{ graceMs?: number }} [options]
 * @returns {Promise<void>}
 */
export async function killAllTracked({ graceMs = GRACE_MS } = {}) {
  const children = [...tracked];
  for (const child of children) signalTree(child, 'SIGTERM');
  const ended = await Promise.all(children.map((child) => waitForExit(child, graceMs)));
  const stubborn = children.filter((_, i) => !ended[i]);
  for (const child of stubborn) signalTree(child, 'SIGKILL');
  await Promise.all(stubborn.map((child) => waitForExit(child, graceMs)));
}

// The child leads its group (see spawnTracked), so a negative pid reaches the whole tree. Windows has neither
// groups nor signals: a negative pid there fails as if nothing were running, so the tree is ended by taskkill,
// and by TerminateProcess (child.kill) if taskkill could not do it.
function signalTree(child, signal) {
  if (WINDOWS) {
    if (child.exitCode !== null || child.signalCode !== null) return;
    const ended = spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
    if (ended.status !== 0) {
      try {
        child.kill(signal);
      } catch {
        // already gone
      }
    }
    return;
  }
  try {
    process.kill(-child.pid, signal);
  } catch (err) {
    if (err.code === 'ESRCH') return;
    try {
      child.kill(signal); // the group refused (EPERM): at least stop the child itself
    } catch {
      // already gone
    }
  }
}

function waitForExit(child, ms) {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve(true);
  return new Promise((resolveWait) => {
    const onExit = () => {
      clearTimeout(timer);
      resolveWait(true);
    };
    const timer = setTimeout(() => {
      child.off('exit', onExit);
      resolveWait(false);
    }, ms);
    child.once('exit', onExit);
  });
}

// ---------------------------------------------------------------- handlers

// 'exit' handlers must be synchronous, so there is no waiting here: whatever is left is killed outright.
function killTreesNow() {
  for (const child of tracked) signalTree(child, 'SIGKILL');
}

const onSignal = Object.fromEntries(SIGNALS.map((signal) => [signal, () => stopAfter(signal)]));

async function stopAfter(signal) {
  if (stopping) return; // a second Ctrl-C while we clean up changes nothing
  stopping = true;
  try {
    await killAllTracked();
  } finally {
    for (const name of SIGNALS) process.off(name, onSignal[name]);
    signalHandlersInstalled = false;
    stopping = false;
    // Having a listener took away the signal's default effect. If nobody else listens, restore it by
    // raising the signal again, so the process ends the way it would have and the shell sees why.
    if (process.listenerCount(signal) === 0) process.kill(process.pid, signal);
  }
}

function installHandlers() {
  if (!exitHandlerInstalled) {
    process.on('exit', killTreesNow);
    exitHandlerInstalled = true;
  }
  if (!signalHandlersInstalled) {
    for (const name of SIGNALS) process.on(name, onSignal[name]);
    signalHandlersInstalled = true;
  }
}
