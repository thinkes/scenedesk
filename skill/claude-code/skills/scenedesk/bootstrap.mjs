#!/usr/bin/env node
// Cross-platform Node bootstrap for scenedesk (macOS, Linux, and native Windows PowerShell/CMD).
// Mirrors skill/bootstrap.sh: finds or clones the scenedesk library into $SCENEDESK_HOME/lib,
// runs `scenedesk doctor`, and prints SCENEDESK=<path> on its last line. Never installs system software.
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

const homeDir = process.env.SCENEDESK_HOME || join(process.env.HOME || process.env.USERPROFILE || homedir(), '.scenedesk');
const lib = join(homeDir, 'lib');
const repo = process.env.SCENEDESK_REPO !== undefined ? process.env.SCENEDESK_REPO : 'https://github.com/thinkes/scenedesk.git';
const update = process.argv[2] === 'update';

const say = (msg) => process.stdout.write(`${msg}\n`);
const fail = (msg) => {
  process.stderr.write(`scenedesk bootstrap: ${msg}\n`);
  process.exit(1);
};

const major = Number(process.versions.node.split('.')[0]);
if (!(major >= 22)) fail(`Node 22 or later is needed; this is Node ${process.version}. Update it, then run this again.`);

const cliPath = join(lib, 'cli', 'scenedesk.mjs');
if (!existsSync(cliPath)) {
  if (existsSync(lib)) fail(`${lib} exists but holds no scenedesk library; move it away, then run this again.`);
  if (!repo) {
    fail(
      `the scenedesk library is not in ${lib} yet, and SCENEDESK_REPO is empty, so it is not fetched. ` +
        'Unset SCENEDESK_REPO to clone it from GitHub, set it to another address, or link a working copy there with `npm run dev-link`.',
    );
  }
  mkdirSync(homeDir, { recursive: true });
  // the latest commit only: the history is for working on scenedesk, not for using it (a folder on this machine
  // is cloned whole, as git does anyway)
  const depth = existsSync(repo) ? [] : ['--depth', '1'];
  const cloned = spawnSync('git', ['clone', '--quiet', ...depth, repo, lib], { stdio: 'inherit' });
  if (cloned.error?.code === 'ENOENT') fail('git is needed to fetch the library, and it is not on the PATH.');
  if (cloned.status !== 0) fail(`could not clone ${repo} into ${lib}`);
  say(`cloned the scenedesk library into ${lib}`);
} else if (update) {
  let isLink = false;
  try {
    isLink = lstatSync(lib).isSymbolicLink();
  } catch {
    // ignore
  }
  if (isLink) {
    say(`${lib} is a development link: not updated`);
  } else {
    const pulled = spawnSync('git', ['-C', lib, 'pull', '--ff-only', '--quiet'], { stdio: 'inherit' });
    if (pulled.status === 0) say('updated the scenedesk library');
    else say('could not update the library (local changes?); carrying on with it as it is');
  }
  const refreshed = spawnSync(process.execPath, [cliPath, 'skill', 'install', '--refresh'], { stdio: 'inherit' });
  if (refreshed.status !== 0) say('could not refresh the installed skill entries; carrying on');
}

const doc = spawnSync(process.execPath, [cliPath, 'doctor'], { stdio: 'inherit' });
if (doc.status !== 0) {
  say(
    `scenedesk doctor reported something missing (exit ${doc.status ?? 1}), above. ` +
      `\`node "${cliPath}" setup\` shows what it would download for scenedesk's own pieces, ` +
      'and `setup --yes` installs them; system software is the user\'s to install.',
  );
}
const realLib = existsSync(lib) ? realpathSync(lib) : resolve(lib);
say(`SCENEDESK=${realLib}`);
