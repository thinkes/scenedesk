// `npm run dev-link`: point <user data>/lib (where the skill entries look for the library) at this working copy,
// so the skill runs the code being worked on. A link already there is replaced; a real folder (a clone) is left
// alone, with a message.
import { lstatSync, mkdirSync, readlinkSync, symlinkSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { home, libRoot } from '../lib/home.mjs';

const target = join(home().root, 'lib');
const repo = libRoot();
let previous = null;
try {
  const st = lstatSync(target);
  if (!st.isSymbolicLink()) {
    process.stderr.write(`dev-link: ${target} is a real folder (a clone of the library?); move it away first, then run this again\n`);
    process.exit(1);
  }
  previous = readlinkSync(target);
  unlinkSync(target);
} catch (err) {
  if (err.code !== 'ENOENT') throw err;
}
mkdirSync(home().root, { recursive: true });
symlinkSync(repo, target, process.platform === 'win32' ? 'junction' : 'dir');
process.stdout.write(`${previous && previous !== repo ? `was ${previous}; ` : ''}${target} → ${repo}\n`);
