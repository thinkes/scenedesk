import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { main } from '../cli/scenedesk.mjs';
import { doctor } from '../cli/commands/doctor.mjs';
import { canonicalJson, sha256 } from '../lib/hash.mjs';
import { CREDENTIAL_NAMES, home, readCredential, redact } from '../lib/home.mjs';
import { killAllTracked, spawnTracked } from '../lib/proc.mjs';
import { writeCheck } from '../lib/checks.mjs';
import { fakeServer, read, setEnv, tmpDir, tmpHome, write, writeJson } from './helpers/index.mjs';

const CLI = fileURLToPath(new URL('../cli/scenedesk.mjs', import.meta.url));
const PROC_URL = new URL('../lib/proc.mjs', import.meta.url).href;
const isWindows = process.platform === 'win32';
// Portable stand-ins for `sleep` and `sh -c 'sleep & echo $!; wait'`: a Node process that waits, and one that
// starts a waiting child of its own (in its group), prints that child's pid, and waits.
const WAIT = ['-e', 'setTimeout(() => {}, 60000)'];
const WITH_CHILD = [
  '-e',
  "const c = require('node:child_process').spawn(process.execPath, ['-e', 'setTimeout(() => {}, 60000)'], { stdio: 'ignore' }); console.log(c.pid); setTimeout(() => {}, 60000);",
];

// ---------------------------------------------------------------- hashing

test('canonicalJson sorts keys and normalises to NFC', () =>
  assert.equal(canonicalJson({ b: 1, a: 'é' }), '{"a":"é","b":1}'));

test('canonicalJson sorts nested keys, keeps array order and applies NFC to keys and values', () => {
  const decomposed = 'café';
  const composed = 'café';
  assert.equal(
    canonicalJson({ z: [3, { y: 1, x: decomposed }], [decomposed]: null }),
    `{"${composed}":null,"z":[3,{"x":"${composed}","y":1}]}`,
  );
});

test('canonicalJson orders integer-like keys as strings, not as numbers', () =>
  assert.equal(canonicalJson({ b: 0, 10: 1, 2: 2 }), '{"10":1,"2":2,"b":0}'));

test('canonicalJson follows JSON for undefined, NaN and toJSON', () =>
  assert.equal(
    canonicalJson({ a: undefined, b: null, c: NaN, d: new Date(0), e: [undefined] }),
    '{"b":null,"c":null,"d":"1970-01-01T00:00:00.000Z","e":[null]}',
  ));

test('canonicalJson gives one hash to equal data, whatever the key order or Unicode form', () => {
  const a = { name: 'café', list: [1, { q: 1, p: 2 }], n: 1 };
  const b = { n: 1, list: [1, { p: 2, q: 1 }], name: 'café' };
  assert.equal(sha256(canonicalJson(a)), sha256(canonicalJson(b)));
  assert.notEqual(sha256(canonicalJson(a)), sha256(canonicalJson({ ...a, list: [{ q: 1, p: 2 }, 1] })));
});

test('canonicalJson refuses what JSON cannot hold, and keys that collide after normalising', () => {
  assert.throws(() => canonicalJson(undefined), TypeError);
  assert.throws(() => canonicalJson(10n), TypeError);
  assert.throws(() => canonicalJson({ 'café': 1, 'café': 2 }), /collide/);
});

test('sha256 known vector', () =>
  assert.equal(sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'));

test('sha256 of nothing, and strings hash as UTF-8 bytes', () => {
  assert.equal(sha256(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(sha256('片 é'), sha256(Buffer.from('片 é', 'utf8')));
});

// ---------------------------------------------------------------- user-data layout

test('home() lays user data out under SCENEDESK_HOME, even with CJK characters and spaces in the path', (t) => {
  const root = tmpDir('用户 data');
  setEnv(t, { SCENEDESK_HOME: root });
  assert.deepEqual(home(), {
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
  });
});

test('home() defaults to ~/.scenedesk, always gives absolute paths, and is read at call time', (t) => {
  setEnv(t, { SCENEDESK_HOME: undefined });
  assert.equal(home().root, join(homedir(), '.scenedesk'));
  setEnv(t, { SCENEDESK_HOME: '' });
  assert.equal(home().root, join(homedir(), '.scenedesk'));
  setEnv(t, { SCENEDESK_HOME: 'somewhere/else' });
  assert.equal(home().root, resolve('somewhere/else'));
  assert.equal(home().credentials, resolve('somewhere/else', 'credentials.json'));
});

// ---------------------------------------------------------------- credentials

test('readCredential prefers env and redact hides it', (t) => {
  const h = tmpHome();
  writeJson(h.credentials, { OPENAI_API_KEY: 'file-value' });
  setEnv(t, { OPENAI_API_KEY: 'sk-test-SECRET' });
  assert.equal(readCredential('OPENAI_API_KEY'), 'sk-test-SECRET');
  assert.equal(redact('auth sk-test-SECRET x'), 'auth [redacted] x');
});

test('readCredential falls back to credentials.json, and gives undefined when nothing is set', (t) => {
  const h = tmpHome();
  setEnv(t, { OPENAI_API_KEY: undefined, VOLCENGINE_TTS_APP_ID: '' });
  assert.equal(readCredential('OPENAI_API_KEY'), undefined);
  writeJson(h.credentials, { OPENAI_API_KEY: 'file-value', VOLCENGINE_TTS_APP_ID: 9047321550 });
  assert.equal(readCredential('OPENAI_API_KEY'), 'file-value');
  assert.equal(readCredential('VOLCENGINE_TTS_APP_ID'), '9047321550');
  assert.equal(readCredential('NOT_IN_THE_FILE'), undefined);
  assert.equal(readCredential('__proto__'), undefined);
});

test('a credentials.json that is not valid JSON is an error that does not echo its content', (t) => {
  const h = tmpHome();
  setEnv(t, { OPENAI_API_KEY: undefined });
  writeFileSync(h.credentials, '{ "OPENAI_API_KEY": "sk-never-echo-me" ');
  assert.throws(
    () => readCredential('OPENAI_API_KEY'),
    (err) => /credentials\.json/.test(err.message) && !err.message.includes('sk-never-echo-me'),
  );
  setEnv(t, { OPENAI_API_KEY: 'sk-from-env-ok' });
  assert.equal(readCredential('OPENAI_API_KEY'), 'sk-from-env-ok', 'env wins, so the file is never read');
});

test('redact knows exactly the credential environment variables the plan names', () =>
  assert.deepEqual(CREDENTIAL_NAMES, [
    'OPENAI_API_KEY',
    'VOLCENGINE_TTS_API_KEY',
    'VOLCENGINE_TTS_APP_ID',
    'VOLCENGINE_TTS_ACCESS_KEY',
  ]));

test('redact hides values it was never asked about: every credential variable and every value in credentials.json', (t) => {
  const h = tmpHome();
  for (const name of CREDENTIAL_NAMES) {
    setEnv(t, { [name]: `value-of-${name}` });
    assert.equal(redact(`<${`value-of-${name}`}>`), '<[redacted]>', name);
  }
  writeJson(h.credentials, { SOMETHING_ELSE: 'file-secret-1', nested: { token: 'file-secret-2', ids: [4471902836] } });
  assert.equal(
    redact('a file-secret-1 b file-secret-2 c 4471902836 d'),
    'a [redacted] b [redacted] c [redacted] d',
  );
});

test('redact replaces every occurrence, longest value first, and ignores empty values', (t) => {
  tmpHome();
  setEnv(t, {
    OPENAI_API_KEY: 'abc',
    VOLCENGINE_TTS_API_KEY: 'abcdef',
    VOLCENGINE_TTS_APP_ID: '',
    VOLCENGINE_TTS_ACCESS_KEY: '   ',
  });
  assert.equal(redact('abcdef abc abcdef'), '[redacted] [redacted] [redacted]');
  assert.equal(redact('plain text'), 'plain text');
});

test('redact also hides the JSON-escaped form of a value, and survives a corrupt credentials.json', (t) => {
  const h = tmpHome();
  setEnv(t, { OPENAI_API_KEY: 'a"b\\c' });
  assert.equal(redact(JSON.stringify({ key: 'a"b\\c' })), '{"key":"[redacted]"}');
  writeFileSync(h.credentials, '{ not json');
  assert.equal(redact('still hides a"b\\c'), 'still hides [redacted]');
});

// ---------------------------------------------------------------- process registry

function firstLine(stream) {
  return new Promise((resolve, reject) => {
    let text = '';
    stream.setEncoding('utf8');
    stream.on('data', function onData(chunk) {
      text += chunk;
      const end = text.indexOf('\n');
      if (end >= 0) {
        stream.off('data', onData);
        resolve(text.slice(0, end));
      }
    });
    stream.once('error', reject);
    stream.once('end', () => reject(new Error('the stream ended before a whole line arrived')));
  });
}

/** Wait until nothing is left of `pid` (a zombie still waiting to be reaped counts as left). */
async function gone(pid, ms = 5000) {
  const deadline = Date.now() + ms;
  for (;;) {
    try {
      process.kill(pid, 0);
    } catch (err) {
      if (err.code === 'ESRCH') return;
      throw err;
    }
    if (Date.now() > deadline) assert.fail(`process ${pid} is still alive`);
    await new Promise((resolveWait) => setTimeout(resolveWait, 25));
  }
}

function within(promise, ms, what) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out waiting for ${what}`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

test('killAllTracked leaves no child alive', async () => {
  const c = spawnTracked(process.execPath, WAIT);
  await killAllTracked();
  assert.throws(() => process.kill(c.pid, 0));
});

test('killAllTracked kills the whole tree, on every system', async () => {
  const c = spawnTracked(process.execPath, WITH_CHILD, { stdio: ['ignore', 'pipe', 'inherit'] });
  const grandchild = Number(await firstLine(c.stdout));
  assert.doesNotThrow(() => process.kill(grandchild, 0));
  await killAllTracked({ graceMs: 1000 });
  await gone(c.pid);
  await gone(grandchild);
});

test('killAllTracked escalates to SIGKILL when SIGTERM is ignored', { skip: isWindows && 'Windows has no signals to ignore' }, async () => {
  // The shell and its sleeping child both ignore SIGTERM; only SIGKILL can stop them.
  const c = spawnTracked('sh', ['-c', 'trap "" TERM; sleep 30 & echo $!; wait'], { stdio: ['ignore', 'pipe', 'inherit'] });
  const grandchild = Number(await firstLine(c.stdout));
  assert.doesNotThrow(() => process.kill(grandchild, 0));
  await killAllTracked({ graceMs: 300 });
  assert.throws(() => process.kill(c.pid, 0));
  await gone(grandchild);
});

test('killAllTracked has nothing to do when nothing is tracked, and a child that ended is forgotten', async () => {
  await killAllTracked();
  const c = spawnTracked(process.execPath, ['-e', '']);
  await new Promise((resolveExit) => c.once('exit', resolveExit));
  await killAllTracked();
});

test('spawnTracked reports a command that does not exist through the child error event', async () => {
  const c = spawnTracked('scenedesk-no-such-command', []);
  const err = await new Promise((resolveError) => c.once('error', resolveError));
  assert.equal(err.code, 'ENOENT');
  await killAllTracked();
});

/**
 * Starts a node process that tracks another one and its waiting child, prints both pids, and then runs `ending`
 * (source code for that process). Resolves once the pids are known.
 */
async function trackedTree(ending) {
  const script = `
    import { spawnTracked } from ${JSON.stringify(PROC_URL)};
    const c = spawnTracked(process.execPath, ${JSON.stringify(WITH_CHILD)}, { stdio: ['ignore', 'pipe', 'inherit'] });
    c.stdout.once('data', (data) => {
      const pids = { leader: c.pid, grandchild: Number(String(data).trim()) };
      process.stdout.write(JSON.stringify(pids) + '\\n', () => { ${ending} });
    });
  `;
  const child = spawn(process.execPath, ['--input-type=module', '-e', script], { stdio: ['ignore', 'pipe', 'inherit'] });
  const done = new Promise((resolveEnd) => child.once('exit', (code, signal) => resolveEnd({ code, signal })));
  const pids = JSON.parse(await within(firstLine(child.stdout), 10000, 'the process tree to start'));
  const cleanUp = () => {
    for (const pid of [child.pid, pids.leader, pids.grandchild]) {
      try {
        process.kill(pid, 'SIGKILL');
      } catch {
        // already gone
      }
    }
  };
  return { child, done, cleanUp, ...pids };
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  test(`${signal} kills every tracked tree, and the process then ends by that signal`, { skip: isWindows && 'Windows ends a process without a signal handler' }, async () => {
    const tree = await trackedTree('');
    try {
      tree.child.kill(signal);
      assert.deepEqual(await within(tree.done, 10000, 'the process to end'), { code: null, signal });
      await gone(tree.leader);
      await gone(tree.grandchild);
    } catch (err) {
      tree.cleanUp();
      throw err;
    }
  });
}

test('exit kills every tracked tree', async () => {
  const tree = await trackedTree('process.exit(0)');
  try {
    assert.deepEqual(await within(tree.done, 10000, 'the process to end'), { code: 0, signal: null });
    await gone(tree.leader);
    await gone(tree.grandchild);
  } catch (err) {
    tree.cleanUp();
    throw err;
  }
});

// ---------------------------------------------------------------- check results

test('writeCheck keeps one row per check', async () => {
  const d = tmpDir('片 a');
  await writeCheck(d, { name: 'x', status: 'pass', summary: 'ok', items: [] });
  await writeCheck(d, { name: 'x', status: 'fail', summary: 'no', items: [] });
  assert.equal(read(d, 'review/checks.md').match(/\| x \|/g).length, 1);
});

test('writeCheck writes the JSON result and the table, and a re-run replaces its row in place', async () => {
  const d = tmpDir('片 b');
  await writeCheck(d, { name: 'hook', status: 'pass', summary: 'ok', items: [{ id: 1 }] });
  await writeCheck(d, { name: 'reading', status: 'warn', summary: 'two labels are short', items: [] });
  await writeCheck(d, { name: 'hook', status: 'fail', summary: 'too late', items: [{ id: 2 }] });
  assert.deepEqual(JSON.parse(read(d, 'review/checks/hook.json')), {
    name: 'hook',
    status: 'fail',
    summary: 'too late',
    items: [{ id: 2 }],
  });
  assert.equal(
    read(d, 'review/checks.md'),
    '| name | status | summary |\n|---|---|---|\n| hook | fail | too late |\n| reading | warn | two labels are short |\n',
  );
});

test('writeCheck keeps the table intact when a summary has pipes or line breaks', async () => {
  const d = tmpDir('片 c');
  await writeCheck(d, { name: 'x', status: 'info', summary: 'a | b\nc\r\nd', items: [] });
  await writeCheck(d, { name: 'y', status: 'pass', summary: '', items: [] });
  assert.equal(
    read(d, 'review/checks.md'),
    '| name | status | summary |\n|---|---|---|\n| x | info | a \\| b c d |\n| y | pass |  |\n',
  );
});

test('writeCheck rejects names that could leave review/checks, and unknown statuses, before writing anything', async () => {
  const d = tmpDir('片 d');
  for (const name of ['', '../x', 'a/b', '.hidden', 'a b', 'x\n', undefined]) {
    await assert.rejects(writeCheck(d, { name, status: 'pass', summary: '', items: [] }), /check name/, String(name));
  }
  await assert.rejects(writeCheck(d, { name: 'x', status: 'passed', summary: '', items: [] }), /status/);
  await assert.rejects(writeCheck(d, { name: 'x', status: 'pass', summary: 1, items: [] }), /summary/);
  await assert.rejects(writeCheck(d, { name: 'x', status: 'pass', summary: '', items: {} }), /items/);
  assert.equal(existsSync(join(d, 'review')), false);
});

test('writeCheck calls made at the same time lose no row', async () => {
  const d = tmpDir('并发 checks');
  const names = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel'];
  await Promise.all(names.map((name) => writeCheck(d, { name, status: 'pass', summary: name, items: [] })));
  const rows = read(d, 'review/checks.md').split('\n').filter((line) => /^\| [a-z]+ \| (pass|warn|fail|info) \|/.test(line));
  assert.deepEqual(rows.map((row) => row.split(' | ')[0].slice(2)).sort(), names);
  for (const name of names) assert.equal(JSON.parse(read(d, `review/checks/${name}.json`)).name, name);
});

test('writeCheck never writes a credential', async (t) => {
  tmpHome();
  setEnv(t, { OPENAI_API_KEY: 'sk-check-SECRET' });
  const d = tmpDir('密钥 check');
  await writeCheck(d, {
    name: 'provider',
    status: 'fail',
    summary: 'rejected sk-check-SECRET',
    items: [{ detail: 'Authorization: Bearer sk-check-SECRET' }],
  });
  for (const file of ['review/checks.md', 'review/checks/provider.json']) {
    assert.doesNotMatch(read(d, file), /sk-check-SECRET/, file);
    assert.match(read(d, file), /\[redacted\]/, file);
  }
});

// ---------------------------------------------------------------- test helpers

test('fakeServer serves routes, records every call, and closes', async () => {
  const s = await fakeServer({
    '/f': 'abc',
    '/j': { status: 201, headers: { 'content-type': 'application/json' }, body: '{"a":1}' },
    '/echo': (call) => `${call.method} ${call.body}`,
    '/q?x=1': 'with query',
  });
  try {
    assert.equal(await (await fetch(`${s.url}/f`)).text(), 'abc');
    const j = await fetch(`${s.url}/j`);
    assert.equal(j.status, 201);
    assert.deepEqual(await j.json(), { a: 1 });
    assert.equal(await (await fetch(`${s.url}/echo`, { method: 'POST', body: 'hello' })).text(), 'POST hello');
    assert.equal(await (await fetch(`${s.url}/q?x=1`)).text(), 'with query');
    assert.equal((await fetch(`${s.url}/missing`)).status, 404);
    assert.deepEqual(
      s.calls.map((call) => `${call.method} ${call.path}`),
      ['GET /f', 'GET /j', 'POST /echo', 'GET /q', 'GET /missing'],
    );
  } finally {
    await s.close();
  }
  await assert.rejects(fetch(`${s.url}/f`));
});

test('tmpDir accepts CJK characters and spaces, and tmpHome points SCENEDESK_HOME at a fresh folder', () => {
  const d = tmpDir('测试 film 一');
  assert.ok(existsSync(d));
  assert.ok(d.endsWith('测试 film 一'));
  const a = tmpHome('家 home');
  assert.equal(a.root, process.env.SCENEDESK_HOME);
  assert.ok(a.root.endsWith('家 home'));
  assert.ok(existsSync(a.root));
  assert.notEqual(tmpHome().root, a.root);
});

// ---------------------------------------------------------------- doctor

const byName = (result) => Object.fromEntries(result.items.map((item) => [item.name, item]));

// The fake tools below are shell scripts, which Windows cannot run: those tests run on macOS and Linux.
const SHELL_TOOLS = isWindows && 'the fake tools are shell scripts';

function fakeTool(dir, name, body) {
  mkdirSync(dir, { recursive: true });
  const file = join(dir, name);
  writeFileSync(file, `#!/bin/sh\n${body}\n`);
  chmodSync(file, 0o755);
  return file;
}

const ENCODERS_WITH_X264 = [
  ' V....D mpeg4                MPEG-4 part 2',
  ' V....D libx264              libx264 H.264 / AVC / MPEG-4 AVC / MPEG-4 part 10 (codec h264)',
  ' V....D libx264rgb           libx264 H.264 / AVC / MPEG-4 AVC / MPEG-4 part 10 RGB (codec h264)',
].join('\n');
const ENCODERS_WITHOUT_X264 = ' V....D mpeg4                MPEG-4 part 2\n V....D libx265              libx265 H.265 / HEVC (codec hevc)';
const ENCODERS_RGB_ONLY = ' V....D libx264rgb           libx264 H.264 / AVC / MPEG-4 AVC / MPEG-4 part 10 RGB (codec h264)';

/**
 * An ffmpeg or ffprobe that prints canned `-version` and `-encoders` output. The script uses shell builtins
 * only, so the PATH a test gives doctor can hold nothing but the fake tools.
 */
function fakeFfTool(dir, name, { version, libavutil = '58. 29.100', encoders = ENCODERS_WITH_X264 }) {
  write(dir, `${name}.version.txt`, `${name} version ${version} Copyright (c) 2000-2024 the FFmpeg developers\nlibavutil      ${libavutil} / ${libavutil}\n`);
  write(dir, `${name}.encoders.txt`, `Encoders:\n ------\n${encoders}\n`);
  return fakeTool(
    dir,
    name,
    [
      'case " $* " in',
      `  *" -encoders "*) file="\${0%/*}/${name}.encoders.txt" ;;`,
      `  *) file="\${0%/*}/${name}.version.txt" ;;`,
      'esac',
      `while IFS= read -r line; do printf '%s\\n' "$line"; done < "$file"`,
    ].join('\n'),
  );
}

/** What setup leaves in <library>/.setup.json for each item it has installed and checked (see lib/installed.mjs). */
const markInstalled = (lib, installed) => writeJson(join(lib, '.setup.json'), { installed });

/** A library folder and a PATH in which every required item is in place, and setup has recorded each one. */
function healthyLab() {
  const bin = tmpDir('bin 工具');
  fakeFfTool(bin, 'ffmpeg', { version: '6.1.1' });
  fakeFfTool(bin, 'ffprobe', { version: '6.1.1' });
  fakeTool(bin, 'python3.11', 'echo 3.11.4');
  const lib = tmpDir('lib 目录');
  writeJson(join(lib, 'cli/setup/assets.json'), [
    { id: 'font', sha256: 'aa', dest: 'fonts/a.ttf' },
    { id: 'model', sha256: 'bb', dest: 'models/ocr/b.onnx' },
  ]);
  write(lib, 'fonts/a.ttf', 'x');
  write(lib, 'models/ocr/b.onnx', 'x');
  fakeTool(join(lib, '.venv/bin'), 'python', 'echo 3.11.4');
  mkdirSync(join(lib, '.browsers/chromium_headless_shell-1200'), { recursive: true });
  markInstalled(lib, { venv: 'lock-1', browser: '1.0.0', font: 'aa', model: 'bb' });
  return { bin, lib, env: { PATH: bin } };
}

test('doctor reports missing ffmpeg', async () => {
  const r = await doctor({ PATH: '/nonexistent' });
  assert.equal(r.items.find((i) => i.name === 'ffmpeg').ok, false);
});

test('doctor lists every requirement, what it found and how to fix it', async () => {
  const r = await doctor({ PATH: '/nonexistent' }, { libDir: tmpDir('empty lib'), homeDir: tmpDir('empty home') });
  assert.equal(r.ok, false);
  assert.deepEqual(r.items.map((i) => i.name), ['node', 'ffmpeg', 'ffprobe', 'python', 'venv', 'browser', 'assets', 'codex', 'skill']);
  for (const item of r.items) {
    assert.equal(typeof item.need, 'string', item.name);
    assert.equal(typeof item.ok, 'boolean', item.name);
    if (!item.ok) assert.equal(typeof item.fix, 'string', `${item.name} needs a fix`);
    if (item.name !== 'node') assert.equal(item.found, undefined, `${item.name} found nothing, so it reports nothing`);
  }
  assert.equal(byName(r).node.ok, true, 'the running node counts, whatever PATH says');
  assert.equal(byName(r).node.found, process.versions.node);
});

test('doctor finds everything in a healthy setup, and a missing codex does not matter', { skip: SHELL_TOOLS }, async () => {
  const { env, lib, bin } = healthyLab();
  const r = await doctor(env, { libDir: lib });
  assert.equal(r.ok, true);
  const items = byName(r);
  assert.equal(items.node.ok, true);
  assert.deepEqual([items.ffmpeg.found, items.ffprobe.found, items.python.found], ['6.1.1', '6.1.1', '3.11.4']);
  assert.equal(items.ffmpeg.path, join(bin, 'ffmpeg'));
  assert.equal(items.python.path, join(bin, 'python3.11'));
  assert.deepEqual([items.venv.ok, items.browser.ok, items.assets.ok], [true, true, true]);
  assert.equal(items.assets.found, '2 of 2 present');
  assert.equal(items.codex.ok, false);
  assert.equal(items.codex.optional, true);
});

test('doctor accepts ffmpeg and ffprobe 6 or newer, however the build names its version', { skip: SHELL_TOOLS }, async () => {
  const cases = [
    ['6.0', '58.  2.100', true],
    ['7.1.1-static', '59. 39.100', true],
    ['n6.1', '58. 29.100', true],
    ['N-118000-gabcdef0123', '59. 39.100', true], // a development build names no release; libavutil 58 is ffmpeg 6
    ['5.1.6-0+deb12u1', '57. 28.100', false],
    ['4.4.2-0ubuntu0.22.04.1', '56. 70.100', false],
    ['N-100000-g0123456789', '57. 28.100', false],
  ];
  for (const name of ['ffmpeg', 'ffprobe']) {
    for (const [version, libavutil, expected] of cases) {
      const { bin, env, lib } = healthyLab();
      fakeFfTool(bin, name, { version, libavutil });
      const item = byName(await doctor(env, { libDir: lib }))[name];
      assert.equal(item.ok, expected, `${name} ${version}`);
      assert.equal(item.found, version, `${name} ${version}`);
      assert.equal(typeof item.fix === 'string', !expected, `${name} ${version}`);
    }
  }
});

test('doctor requires the libx264 encoder in ffmpeg, and libx264rgb does not count', { skip: SHELL_TOOLS }, async () => {
  for (const [encoders, expected] of [
    [ENCODERS_WITH_X264, true],
    [ENCODERS_WITHOUT_X264, false],
    [ENCODERS_RGB_ONLY, false],
  ]) {
    const { bin, env, lib } = healthyLab();
    fakeFfTool(bin, 'ffmpeg', { version: '6.1.1', encoders });
    const r = await doctor(env, { libDir: lib });
    const item = byName(r).ffmpeg;
    assert.equal(item.ok, expected);
    assert.equal(r.ok, expected);
    if (!expected) assert.equal(item.found, '6.1.1 without libx264');
  }
});

test('doctor says so when ffmpeg is there but does not run', { skip: SHELL_TOOLS }, async () => {
  const { bin, env, lib } = healthyLab();
  fakeTool(bin, 'ffmpeg', 'echo "dyld: Library not loaded" >&2; exit 1');
  const item = byName(await doctor(env, { libDir: lib })).ffmpeg;
  assert.equal(item.ok, false);
  assert.match(item.found, /does not run/);
});

test('doctor looks for Python in the documented order and accepts only 3.11 or newer', { skip: SHELL_TOOLS }, async () => {
  const pythonFor = async (versions, extraEnv = {}) => {
    const bin = tmpDir('py bin');
    for (const [name, version] of Object.entries(versions)) fakeTool(bin, name, `echo ${version}`);
    const env = { PATH: bin, ...extraEnv };
    return { bin, item: byName(await doctor(env, { libDir: tmpDir('py lib') })).python };
  };

  let { bin, item } = await pythonFor({ python3: '3.14.0', 'python3.13': '3.13.1', 'python3.11': '3.11.9', 'python3.12': '3.12.3' });
  assert.deepEqual([item.ok, item.found, item.path], [true, '3.12.3', join(bin, 'python3.12')], 'python3.12 comes first');

  ({ bin, item } = await pythonFor({ python3: '3.14.0', 'python3.13': '3.13.1', 'python3.11': '3.11.9' }));
  assert.deepEqual([item.found, item.path], ['3.11.9', join(bin, 'python3.11')], 'then 3.11, before 3.13 and python3');

  ({ bin, item } = await pythonFor({ python3: '3.14.0', 'python3.13': '3.13.1' }));
  assert.deepEqual([item.found, item.path], ['3.13.1', join(bin, 'python3.13')], 'then 3.13, before python3');

  ({ bin, item } = await pythonFor({ python3: '3.12.1' }));
  assert.deepEqual([item.found, item.path], ['3.12.1', join(bin, 'python3')], 'python3 comes last');

  ({ bin, item } = await pythonFor({ 'python3.12': '3.10.14', 'python3.11': '3.11.0' }));
  assert.equal(item.found, '3.11.0', 'a too-old interpreter is skipped; 3.11.0 is old enough to pass');

  ({ item } = await pythonFor({ python3: '3.9.6', 'python3.12': '3.10.14' }));
  assert.equal(item.ok, false, '3.9 and 3.10 are both older than 3.11, though "9" sorts after "11" as text');
  assert.equal(item.need, '>= 3.11');
  assert.match(item.found, /python3 3\.9\.6/);
  assert.match(item.found, /python3\.12 3\.10\.14/);
  assert.equal(typeof item.fix, 'string');

  ({ item } = await pythonFor({}));
  assert.deepEqual([item.ok, item.found], [false, undefined]);
});

test('doctor tries SCENEDESK_PYTHON first, as a path or as a name, and falls through when it is no good', { skip: SHELL_TOOLS }, async () => {
  const bin = tmpDir('py bin');
  fakeTool(bin, 'python3.12', 'echo 3.12.3');
  const mine = fakeTool(tmpDir('my python'), 'mypy', 'echo 3.13.2');
  fakeTool(bin, 'named-python', 'echo 3.11.7');
  fakeTool(bin, 'old-python', 'echo 3.9.1');
  const lib = tmpDir('py lib');
  const python = async (value) => byName(await doctor({ PATH: bin, SCENEDESK_PYTHON: value }, { libDir: lib })).python;

  assert.deepEqual([(await python(mine)).found, (await python(mine)).path], ['3.13.2', mine]);
  assert.equal((await python('named-python')).path, join(bin, 'named-python'));
  assert.equal((await python('old-python')).found, '3.12.3', 'too old: the search goes on');
  assert.equal((await python(join(bin, 'does-not-exist'))).found, '3.12.3', 'missing: the search goes on');
});

test('doctor reports the venv, the browser and the pinned assets from the library folder', { skip: SHELL_TOOLS }, async () => {
  const lib = tmpDir('lib 目录');
  const status = async () => byName(await doctor({ PATH: '/nonexistent' }, { libDir: lib }));

  let s = await status();
  for (const name of ['venv', 'browser', 'assets']) {
    assert.equal(s[name].ok, false, name);
    assert.equal(s[name].found, undefined, name);
    assert.match(s[name].fix, /setup/, name);
  }

  writeJson(join(lib, 'cli/setup/assets.json'), [
    { id: 'a', sha256: 'sa', dest: 'fonts/a.ttf' },
    { id: 'b', sha256: 'sb', dest: 'models/ocr/b.onnx' },
    { id: 'c', sha256: 'sc', dest: 'models/whisper/c.bin' },
  ]);
  write(lib, 'fonts/a.ttf', 'x');
  markInstalled(lib, { a: 'sa' });
  s = await status();
  assert.deepEqual([s.assets.ok, s.assets.found], [false, '1 of 3 present']);

  write(lib, 'models/ocr/b.onnx', 'x');
  write(lib, 'models/whisper/c.bin', 'x');
  markInstalled(lib, { a: 'sa', b: 'sb', c: 'sc' });
  s = await status();
  assert.deepEqual([s.assets.ok, s.assets.found], [true, '3 of 3 present']);

  fakeTool(join(lib, '.venv/bin'), 'python', 'echo 3.11.4');
  mkdirSync(join(lib, '.browsers/chromium_headless_shell-1200'), { recursive: true });
  markInstalled(lib, { a: 'sa', b: 'sb', c: 'sc', venv: 'lock-1', browser: '1.0.0' });
  s = await status();
  assert.deepEqual([s.venv.ok, s.browser.ok], [true, true]);

  // the venv was installed from one lock; the library now pins another (a pull, a new package): out of date
  write(lib, 'requirements.lock', 'pinned==1.0\n');
  markInstalled(lib, { a: 'sa', b: 'sb', c: 'sc', venv: sha256(Buffer.from('pinned==1.0\n')), browser: '1.0.0' });
  assert.equal((await status()).venv.ok, true, 'installed from this very lock');
  write(lib, 'requirements.lock', 'pinned==1.0\nnew-package==2.0\n');
  s = await status();
  assert.equal(s.venv.ok, false);
  assert.match(s.venv.found, /out of date/);
  assert.match(s.venv.fix, /setup/);

  writeFileSync(join(lib, 'cli/setup/assets.json'), '{ not json');
  s = await status();
  assert.equal(s.assets.ok, false);
  assert.match(s.assets.found, /cannot be read/);
});

test('doctor counts a venv, a browser or an asset as installed only once setup has recorded it', { skip: SHELL_TOOLS }, async () => {
  const { env, lib } = healthyLab();
  const status = async () => byName(await doctor(env, { libDir: lib }));
  assert.equal((await doctor(env, { libDir: lib })).ok, true);

  // Everything is on disk, but setup recorded nothing: the state an interrupted run leaves behind.
  rmSync(join(lib, '.setup.json'));
  let s = await status();
  for (const name of ['venv', 'browser']) {
    assert.equal(s[name].ok, false, name);
    assert.match(s[name].found, /incomplete/, name);
    assert.match(s[name].fix, /setup/, name);
  }
  assert.deepEqual([s.assets.ok, s.assets.found], [false, '0 of 2 present']);

  // Recorded one by one, each counts as soon as it is recorded.
  markInstalled(lib, { browser: '1.0.0', font: 'aa' });
  s = await status();
  assert.deepEqual([s.venv.ok, s.browser.ok, s.assets.found], [false, true, '1 of 2 present']);

  // An asset recorded under an older pin is not the pinned file.
  markInstalled(lib, { venv: 'lock-1', browser: '1.0.0', font: 'aa', model: 'an-older-pin' });
  s = await status();
  assert.deepEqual([s.venv.ok, s.assets.ok, s.assets.found], [true, false, '1 of 2 present']);

  // A record without the files is not an install either.
  markInstalled(lib, { venv: 'lock-1', browser: '1.0.0', font: 'aa', model: 'bb' });
  rmSync(join(lib, '.browsers'), { recursive: true });
  rmSync(join(lib, 'models/ocr/b.onnx'));
  s = await status();
  assert.deepEqual([s.browser.ok, s.assets.found], [false, '1 of 2 present']);

  // A damaged record counts as an empty one.
  writeFileSync(join(lib, '.setup.json'), '{ not json');
  s = await status();
  assert.deepEqual([s.venv.ok, s.assets.found], [false, '0 of 2 present']);
});

test('doctor reports the optional codex CLI, working or not, and it never decides the result', { skip: SHELL_TOOLS }, async () => {
  const { bin, env, lib } = healthyLab();

  fakeTool(bin, 'codex', 'echo "codex-cli 0.99.0"');
  let r = await doctor(env, { libDir: lib });
  assert.deepEqual([byName(r).codex.ok, byName(r).codex.found, r.ok], [true, 'codex-cli 0.99.0', true]);

  fakeTool(bin, 'codex', 'echo "Error: Missing optional dependency @example/codex-darwin" >&2; echo "    at somewhere" >&2; exit 1');
  r = await doctor(env, { libDir: lib });
  const codex = byName(r).codex;
  assert.equal(codex.ok, false);
  assert.equal(codex.optional, true);
  assert.match(codex.found, /not working: Error: Missing optional dependency/);
  assert.equal(typeof codex.fix, 'string');
  assert.equal(r.ok, true, 'a broken optional tool does not fail the check');
});

test('doctor never prints what it finds through a credential: its messages are redacted', { skip: SHELL_TOOLS }, async (t) => {
  tmpHome();
  setEnv(t, { OPENAI_API_KEY: 'sk-doctor-SECRET' });
  const { bin, env, lib } = healthyLab();
  fakeTool(bin, 'codex', 'echo "Error: bad key sk-doctor-SECRET" >&2; exit 1');
  const r = await doctor(env, { libDir: lib });
  assert.doesNotMatch(JSON.stringify(r), /sk-doctor-SECRET/);
  assert.match(byName(r).codex.found, /\[redacted\]/);
});

// ---------------------------------------------------------------- the command line

async function cli(argv, commands = {}) {
  const dir = tmpDir('命令 commands');
  for (const [name, source] of Object.entries(commands)) write(dir, `${name}.mjs`, source);
  let stdout = '';
  let stderr = '';
  const code = await main(argv, {
    commandsDir: dir,
    stdout: { write: (text) => (stdout += text) },
    stderr: { write: (text) => (stderr += text) },
  });
  return { code, stdout, stderr };
}

test('scenedesk with no command prints the usage with every command, and exits 2', async () => {
  const r = await cli([], { alpha: 'export function run() {}', 'beta-two': 'export function run() {}' });
  assert.equal(r.code, 2);
  assert.match(r.stderr, /usage: scenedesk <command>/i);
  assert.match(r.stderr, /alpha/);
  assert.match(r.stderr, /beta-two/);
  assert.equal(r.stdout, '');
});

test('scenedesk --help prints the usage on stdout and exits 0', async () => {
  for (const flag of ['--help', '-h']) {
    const r = await cli([flag], { alpha: 'export function run() {}' });
    assert.equal(r.code, 0);
    assert.match(r.stdout, /alpha/);
    assert.equal(r.stderr, '');
  }
});

test('the usage lists each command with its summary; `scenedesk help` is `--help`', async () => {
  const commands = { alpha: "export const summary = 'does the first thing'; export function run() {}", beta: 'export function run() {}', broken: 'export const = ;' };
  const r = await cli(['help'], commands);
  assert.equal(r.code, 0);
  assert.match(r.stdout, /^ {2}alpha {3}does the first thing$/m, 'names are padded to the longest');
  assert.match(r.stdout, /^ {2}beta$/m, 'a command without a summary is listed by name');
  assert.match(r.stdout, /^ {2}broken$/m, 'a command that cannot be loaded is still listed');
  assert.match(r.stdout, /--help` shows what a command takes/);
});

test('`scenedesk <command> --help`, `-h` and `scenedesk help <command>` print its usage without running it', async () => {
  const commands = {
    alpha: "export const usage = 'usage: scenedesk alpha <film>'; export function run() { globalThis.__scenedeskRan = true; return 5; }",
    listed: "export const usage = ['usage: scenedesk listed a', '       scenedesk listed b']; export function run() { return 5; }",
    plain: 'export function run(args) { globalThis.__scenedeskArgs = args; return 4; }',
  };
  for (const argv of [['alpha', '--help'], ['alpha', 'film', '-h'], ['help', 'alpha']]) {
    const r = await cli(argv, commands);
    assert.deepEqual([r.code, r.stdout, r.stderr], [0, 'usage: scenedesk alpha <film>\n', ''], argv.join(' '));
  }
  assert.equal(globalThis.__scenedeskRan, undefined);
  assert.equal((await cli(['listed', '--help'], commands)).stdout, 'usage: scenedesk listed a\n       scenedesk listed b\n');
  // after `--` it is an argument like any other, and a command without a usage answers --help itself
  let r = await cli(['alpha', '--', '--help'], commands);
  assert.equal(r.code, 5);
  r = await cli(['plain', '--help'], commands);
  assert.equal(r.code, 4);
  assert.deepEqual(globalThis.__scenedeskArgs, ['--help']);
  delete globalThis.__scenedeskRan;
  delete globalThis.__scenedeskArgs;
});

test('every real command has a summary, and answers --help with its usage on stdout', async () => {
  const dir = fileURLToPath(new URL('../cli/commands/', import.meta.url));
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.mjs'))) {
    const name = file.slice(0, -4);
    const mod = await import(new URL(`../cli/commands/${file}`, import.meta.url).href);
    assert.equal(typeof mod.summary, 'string', `${name} exports a summary`);
    assert.ok(mod.summary.length > 0 && mod.summary.length <= 110, `${name}: a summary fits on one line`);
    let stdout = '';
    const code = await main([name, '--help'], { stdout: { write: (t) => (stdout += t) }, stderr: { write: () => {} } });
    assert.equal(code, 0, name);
    assert.match(stdout, new RegExp(`^usage: scenedesk ${name}\\b`), name);
  }
});

test('an unknown command, or a name that tries to leave the commands folder, exits 2', async () => {
  for (const name of ['nope', '../doctor', '..', 'a/b', 'Alpha', 'alpha.mjs']) {
    const r = await cli([name], { alpha: 'export function run() {}' });
    assert.equal(r.code, 2, name);
    assert.match(r.stderr, /unknown command/, name);
  }
});

test('a command gets its arguments and decides the exit code; no return value means 0', async () => {
  let r = await cli(['code', 'x', '--y'], { code: 'export async function run(args) { globalThis.__scenedeskArgs = args; return 3; }' });
  assert.equal(r.code, 3);
  assert.deepEqual(globalThis.__scenedeskArgs, ['x', '--y']);
  delete globalThis.__scenedeskArgs;
  r = await cli(['quiet'], { quiet: 'export function run() {}' });
  assert.equal(r.code, 0);
});

test('a command that throws exits 1, and its message is redacted', async (t) => {
  setEnv(t, { OPENAI_API_KEY: 'sk-cli-SECRET' });
  const r = await cli(['boom'], { boom: "export async function run() { throw new Error('rejected key ' + process.env.OPENAI_API_KEY); }" });
  assert.equal(r.code, 1);
  assert.match(r.stderr, /rejected key \[redacted\]/);
  assert.doesNotMatch(r.stderr, /sk-cli-SECRET/);
});

test('a command file without run() is an error, not a crash', async () => {
  const r = await cli(['empty'], { empty: 'export const x = 1;' });
  assert.equal(r.code, 1);
  assert.match(r.stderr, /empty\.mjs does not export run/);
});

test('the real CLI prints the doctor result as JSON, and exits 1 when something required is missing', () => {
  const r = spawnSync(process.execPath, [CLI, 'doctor', '--json'], {
    env: { PATH: '/nonexistent', SCENEDESK_HOME: tmpHome().root },
    encoding: 'utf8',
  });
  assert.equal(r.status, 1, r.stderr);
  const result = JSON.parse(r.stdout);
  assert.equal(result.ok, false);
  assert.equal(byName(result).ffmpeg.ok, false);
});

test('the real CLI prints a readable doctor report, and rejects an unknown option', () => {
  const env = { PATH: '/nonexistent', SCENEDESK_HOME: tmpHome().root };
  const report = spawnSync(process.execPath, [CLI, 'doctor'], { env, encoding: 'utf8' });
  assert.equal(report.status, 1);
  assert.match(report.stdout, /^FAIL\s+ffmpeg\s+not found\s+need: >= 6 with libx264$/m);
  assert.match(report.stdout, /^ok\s+node\s+\d+\.\d+\.\d+/m);
  assert.match(report.stdout, /^warn\s+codex\s+not found/m);
  assert.match(report.stdout, /fix: .*ffmpeg/);
  const bad = spawnSync(process.execPath, [CLI, 'doctor', '--wat'], { env, encoding: 'utf8' });
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /unknown option --wat/);
});

test('no recursive cpSync in scenedesk itself: on Windows it copies nothing, or crashes, on a path outside ASCII', () => {
  // A film in a folder named in Chinese, or a home folder under a Chinese user name, is an everyday path; Node's
  // native cpSync mishandles it on Windows (nodejs/node#61878). fs.promises.cp, copyFileSync and a mkdir + copyFile
  // walk do not.
  const root = fileURLToPath(new URL('..', import.meta.url));
  const found = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.m?js$/.test(entry.name)) {
        const code = readFileSync(path, 'utf8').split('\n').filter((line) => !/^\s*(\/\/|\*)/.test(line)).join('\n');
        if (/\bcpSync\s*\(/.test(code)) found.push(path.slice(root.length));
      }
    }
  };
  for (const dir of ['lib', 'cli', 'engine', 'images', 'audio', 'checks', 'scripts', 'skill']) walk(join(root, dir));
  assert.deepEqual(found, []);
});
