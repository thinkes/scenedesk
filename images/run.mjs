// Running a provider adapter: a separate Node process per request, given the request on stdin, killed with
// everything it started when it takes too long. Its stderr is kept, redacted, as the request's log.
//
// Adapters are found in <user data>/providers/<name>.mjs (your own) and then images/providers/<name>.mjs.
import { existsSync } from 'node:fs';
import { appendFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { home, redact } from '../lib/home.mjs';
import { spawnTracked } from '../lib/proc.mjs';

export class AdapterError extends Error {
  constructor(message, { code = 'provider-failed', retryable = false, provider } = {}) {
    super(message);
    this.name = 'AdapterError';
    this.code = code;
    this.retryable = retryable;
    this.provider = provider;
  }
}

/** The adapter file for a provider. */
export function adapterPath(provider) {
  if (!/^[a-z][a-z0-9-]*$/.test(provider)) throw new AdapterError(`'${provider}' is not a provider name`, { code: 'unknown-provider' });
  for (const dir of [join(home().root, 'providers'), join(import.meta.dirname, 'providers')]) {
    const file = join(dir, `${provider}.mjs`);
    if (existsSync(file)) return file;
  }
  throw new AdapterError(`no image provider called '${provider}'`, { code: 'unknown-provider', provider });
}

function killTree(child) {
  try {
    process.kill(-child.pid, 'SIGKILL');
  } catch {
    try {
      child.kill('SIGKILL');
    } catch {
      // already gone
    }
  }
}

/**
 * Run one request through a provider's adapter.
 * @param {string} provider
 * @param {object} req a normalised request, with outDir
 * @param {{ timeoutMs?: number, logFile?: string }} [options]
 * @returns {Promise<{ images: { path: string, width: number, height: number }[], model: string, cost: object | null, transparent: boolean, terms: string }>}
 */
export async function runAdapter(provider, req, { timeoutMs = 600000, logFile } = {}) {
  const file = adapterPath(provider);
  await mkdir(req.outDir, { recursive: true });
  if (logFile) await mkdir(dirname(logFile), { recursive: true });
  const child = spawnTracked(process.execPath, [file], { stdio: ['pipe', 'pipe', 'pipe'], env: process.env });
  let stdout = '';
  let stderr = '';
  child.stdout.setEncoding('utf8').on('data', (d) => {
    stdout += d;
  });
  child.stderr.setEncoding('utf8').on('data', (d) => {
    stderr += d;
  });
  child.stdin.on('error', () => {});
  child.stdin.end(JSON.stringify(req));
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    killTree(child);
  }, timeoutMs);
  const code = await new Promise((resolve) => {
    child.once('close', (c) => resolve(c));
    child.once('error', () => resolve(-1));
  });
  clearTimeout(timer);
  if (logFile && stderr) await appendFile(logFile, redact(stderr));
  if (timedOut) throw new AdapterError(`${provider} took longer than ${Math.round(timeoutMs / 1000)} s and was stopped`, { code: 'timeout', retryable: true, provider });
  let out;
  try {
    out = JSON.parse(stdout);
  } catch {
    const last = redact(stderr.trim().split('\n').at(-1) ?? '');
    throw new AdapterError(`${provider} failed (exit ${code})${last ? `: ${last}` : ''}`, { code: 'provider-failed', provider });
  }
  if (code !== 0 || out.error) {
    const e = out.error ?? {};
    throw new AdapterError(redact(`${provider}: ${e.message ?? `failed (exit ${code})`}`), { code: e.code ?? 'provider-failed', retryable: Boolean(e.retryable), provider });
  }
  if (!Array.isArray(out.images) || out.images.length === 0 || out.images.some((i) => !existsSync(i.path))) {
    throw new AdapterError(`${provider} reported success but left no image`, { code: 'provider-failed', provider });
  }
  return out;
}
