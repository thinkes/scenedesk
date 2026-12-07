// Image requests (§6.9). Every provider adapter takes the same request and gives the same response, so the
// art department can swap one for another; the request's key decides what is cached.
//
// Request, JSON on the adapter's stdin:
//   { op: 'generate' | 'edit', prompt, avoid: string[], references: path[], mask?, size: 'WxH',
//     background: 'opaque' | 'transparent', quality?, n: 1, seed?, model?, variant: 0, outDir }
// Response, JSON on its stdout:
//   { images: [{ path, width, height }], model, cost: { amount, currency, source } | null, transparent, terms }
// Error: a non-zero exit with { error: { code, message, retryable } } on stdout.
import { readFileSync } from 'node:fs';
import { canonicalJson, sha256 } from '../lib/hash.mjs';

const SIZE = /^\d{2,5}x\d{2,5}$/;

/** The SHA-256 of a file's bytes. */
export const fileSha = (path) => sha256(readFileSync(path));

/** A request with every default filled in, checked. */
export function normalizeRequest(req) {
  const r = {
    op: req.op ?? ((req.references ?? []).length > 0 ? 'edit' : 'generate'),
    prompt: String(req.prompt ?? ''),
    avoid: [...(req.avoid ?? [])].map(String),
    references: [...(req.references ?? [])],
    mask: req.mask ?? null,
    size: req.size ?? '1024x1024',
    background: req.background ?? 'opaque',
    quality: req.quality ?? null,
    n: req.n ?? 1,
    seed: req.seed ?? null,
    model: req.model ?? null,
    variant: req.variant ?? 0,
    outDir: req.outDir,
  };
  if (!['generate', 'edit'].includes(r.op)) throw new Error(`unknown image op '${r.op}'`);
  if (r.prompt.trim() === '') throw new Error('an image request needs a prompt');
  if (!SIZE.test(r.size)) throw new Error(`image size must be WxH, not '${r.size}'`);
  if (!['opaque', 'transparent'].includes(r.background)) throw new Error("background must be 'opaque' or 'transparent'");
  if (!Number.isInteger(r.n) || r.n < 1) throw new Error('n must be a whole number of at least 1');
  if (!Number.isInteger(r.variant) || r.variant < 0) throw new Error('variant must be a whole number of at least 0');
  return r;
}

/**
 * The key of a request: what the provider would be asked, with references by the bytes they hold, so the same
 * picture asked twice is made once, and changing a reference picture changes the key.
 */
export function requestKey(provider, req) {
  const r = normalizeRequest(req);
  return sha256(canonicalJson({
    provider,
    model: r.model,
    op: r.op,
    prompt: r.prompt,
    avoid: r.avoid,
    refs: r.references.map(fileSha),
    mask: r.mask ? fileSha(r.mask) : null,
    size: r.size,
    background: r.background,
    quality: r.quality,
    n: r.n,
    seed: r.seed,
    variant: r.variant,
  }));
}
