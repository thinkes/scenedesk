// `npm run test:py`: the Python tests (tests/py), run with the library's own Python environment in isolated mode.
// The environment's Python is .venv/bin/python on macOS and Linux and .venv\Scripts\python.exe on Windows.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { libRoot } from '../lib/home.mjs';
import { venvPythonPath } from '../lib/py.mjs';

const root = libRoot();
const python = venvPythonPath(root);
if (!existsSync(python)) {
  process.stderr.write('test:py: the Python environment is not installed; run `node cli/scenedesk.mjs setup --yes --only venv`\n');
  process.exit(1);
}
const r = spawnSync(python, ['-I', '-m', 'unittest', 'discover', '-s', join(root, 'tests', 'py'), ...process.argv.slice(2)], {
  cwd: root,
  stdio: 'inherit',
});
if (r.error) {
  process.stderr.write(`test:py: cannot run ${python} (${r.error.code ?? r.error.message})\n`);
  process.exit(1);
}
process.exit(r.status ?? 1);
