// What every provider adapter does around its own request: read the request from stdin, write the answer or a
// typed error to stdout, learn a PNG's size, and run local CLI tools safely.
import { accessSync, constants, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { delimiter, dirname, join, resolve } from 'node:path';
import { runFfmpeg } from '../../lib/ffmpeg.mjs';
import { redact } from '../../lib/home.mjs';
import { spawnTracked } from '../../lib/proc.mjs';

/** Run an adapter: `handler(req)` resolves to the response; an error becomes { error } and exit 1. */
export function adapter(handler) {
  let input = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (d) => {
    input += d;
  });
  process.stdin.on('end', async () => {
    try {
      const out = await handler(JSON.parse(input));
      process.stdout.write(JSON.stringify(out));
    } catch (err) {
      process.stdout.write(JSON.stringify({ error: { code: err.code ?? 'provider-failed', message: err.message, retryable: Boolean(err.retryable) } }));
      process.exitCode = 1;
    }
  });
}

export class Failure extends Error {
  constructor(message, code = 'provider-failed', retryable = false) {
    super(message);
    this.code = code;
    this.retryable = retryable;
  }
}

/** A PNG's width and height, from its header. */
export function pngSize(file) {
  const b = readFileSync(file);
  if (b.length < 24 || b.readUInt32BE(0) !== 0x89504e47) throw new Failure(`${file} is not a PNG`);
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

/** A file as `{ mimeType, data }` (base64) for APIs like Google Gemini `inlineData`. */
export function inlineImage(file) {
  const b = readFileSync(file);
  const mimeType = b.readUInt32BE(0) === 0x89504e47 ? 'image/png' : b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : 'image/webp';
  return { mimeType, data: b.toString('base64') };
}

/** A file as a data URL. */
export function dataUrl(file) {
  const { mimeType, data } = inlineImage(file);
  return `data:${mimeType};base64,${data}`;
}

/** Write bytes or copy an image file to `outFile` as a verified PNG (converting JPEG/WebP via ffmpeg if needed). */
export async function ensurePng(source, outFile) {
  mkdirSync(dirname(outFile), { recursive: true });
  const buf = Buffer.isBuffer(source) ? source : readFileSync(source);
  if (buf.length >= 24 && buf.readUInt32BE(0) === 0x89504e47) {
    if (typeof source === 'string' && resolve(source) === resolve(outFile)) return { path: outFile, ...pngSize(outFile) };
    writeFileSync(outFile, buf);
    return { path: outFile, ...pngSize(outFile) };
  }
  const tmp = `${outFile}.raw`;
  writeFileSync(tmp, buf);
  try {
    await runFfmpeg(['-v', 'error', '-y', '-i', tmp, outFile]);
  } finally {
    rmSync(tmp, { force: true });
  }
  return { path: outFile, ...pngSize(outFile) };
}

/** Map a `WxH` request size to the closest standard aspect ratio token (`1:1`, `3:2`, `2:3`, `4:3`, `3:4`, `16:9`, `9:16`). */
export function aspectRatioOf(size = '1024x1024', allowed = ['1:1', '3:2', '2:3', '4:3', '3:4', '16:9', '9:16']) {
  const [w, h] = String(size).split('x').map(Number);
  const target = w > 0 && h > 0 ? w / h : 1;
  let best = allowed[0];
  let bestDiff = Infinity;
  for (const r of allowed) {
    const [rw, rh] = r.split(':').map(Number);
    const diff = Math.abs(Math.log((rw / rh) / target));
    if (diff < bestDiff) {
      bestDiff = diff;
      best = r;
    }
  }
  return best;
}

function isExecutable(file) {
  try {
    accessSync(file, constants.X_OK);
    return statSync(file).isFile();
  } catch {
    return false;
  }
}

/** Find a local CLI binary from config, an env override, or PATH. */
export function findCli(defaultName, { command, envVar, env = process.env } = {}) {
  const candidate = (command ?? (envVar ? env[envVar] : undefined) ?? defaultName).trim();
  if (!candidate) return null;
  if (candidate.includes('/')) return isExecutable(candidate) ? resolve(candidate) : null;
  for (const dir of (env.PATH ?? '').split(delimiter)) {
    if (!dir) continue;
    const full = join(dir, candidate);
    if (isExecutable(full)) return full;
  }
  return null;
}

/** Run a child CLI process and capture `{ code, stdout, stderr }`. */
export function execCli(bin, args, { cwd, env = process.env, input } = {}) {
  const child = spawnTracked(bin, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] });
  let stdout = '';
  let stderr = '';
  child.stdout.setEncoding('utf8').on('data', (d) => { stdout += d; });
  child.stderr.setEncoding('utf8').on('data', (d) => { stderr += d; });
  child.stdin.on('error', () => {});
  if (input !== undefined) child.stdin.end(input);
  else child.stdin.end();
  return new Promise((resolveDone) => {
    child.once('close', (code) => resolveDone({ code: code ?? 1, stdout, stderr }));
    child.once('error', (err) => resolveDone({ code: -1, stdout, stderr: `${stderr}\n${err.message}`.trim() }));
  });
}

/** Verify a CLI starts cleanly (`--version`), or throw a `provider-unavailable` Failure. */
export async function requireWorkingCli(label, defaultName, opts = {}) {
  const bin = findCli(defaultName, opts);
  if (!bin) throw new Failure(`${label} CLI ('${defaultName}') is not installed on PATH`, 'no-credentials');
  const probe = await execCli(bin, ['--version'], { env: opts.env });
  if (probe.code !== 0) {
    const first = redact((probe.stderr || probe.stdout).trim().split('\n')[0] ?? `exit ${probe.code}`);
    throw new Failure(`${label} CLI is installed (${bin}) but not working: ${first}`, 'provider-unavailable');
  }
  return bin;
}

const IMAGE_EXT = /\.(png|jpe?g|webp)$/i;

/** Find the image a CLI agent wrote: `targetFile`, else a new image in `outDir`, else a path named in `stdout`. */
export async function collectCliImage(outDir, targetFile, stdout = '', before = new Set()) {
  if (existsSync(targetFile) && statSync(targetFile).size > 0) return ensurePng(targetFile, targetFile);
  if (existsSync(outDir)) {
    const created = readdirSync(outDir)
      .filter((f) => !before.has(f) && !f.endsWith('.raw') && IMAGE_EXT.test(f))
      .map((f) => join(outDir, f))
      .filter((f) => statSync(f).isFile() && statSync(f).size > 0);
    if (created.length > 0) return ensurePng(created[0], targetFile);
  }
  const candidates = [];
  for (const line of String(stdout).split(/\r?\n/).map((s) => s.trim()).filter(Boolean)) {
    if (line.startsWith('/') && IMAGE_EXT.test(line)) candidates.push(line);
  }
  for (const m of String(stdout).matchAll(/(?:file:\/\/)?(\/[^\s"'`<>()[\]]+\.(?:png|jpe?g|webp))/gi)) {
    candidates.push(m[1]);
  }
  for (const candidate of candidates) {
    if (existsSync(candidate) && statSync(candidate).isFile() && statSync(candidate).size > 0) {
      copyFileSync(candidate, `${targetFile}.picked`);
      try {
        return await ensurePng(`${targetFile}.picked`, targetFile);
      } finally {
        rmSync(`${targetFile}.picked`, { force: true });
      }
    }
  }
  return null;
}

/** An HTTP failure, typed: 429 and 5xx can be retried, the rest cannot. */
export async function httpFailure(res, who) {
  let detail = '';
  try {
    const body = await res.text();
    try {
      const json = JSON.parse(body);
      detail = json.error?.message ?? json.message ?? '';
    } catch {
      detail = body.slice(0, 200);
    }
  } catch {
    detail = '';
  }
  const code = res.status === 401 || res.status === 403 ? 'unauthorized' : res.status === 429 ? 'rate-limited' : res.status >= 500 ? 'server' : 'rejected';
  return new Failure(`${who} answered HTTP ${res.status}${detail ? `: ${detail}` : ''}`, code, res.status === 429 || res.status >= 500);
}
