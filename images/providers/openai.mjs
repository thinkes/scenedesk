// The OpenAI image API. Without references: POST /v1/images/generations. With references: POST
// /v1/images/edits, the references as data URLs. The key is OPENAI_API_KEY; the model is the request's, else
// config.providers.openai.imageModel, else gpt-image-2.5-sunburst. The cost is worked out from the usage the
// answer reports and the price table.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { providerConfig } from '../../lib/config.mjs';
import { readCredential } from '../../lib/home.mjs';
import { costFromUsage, estimateImage } from '../prices.mjs';
import { adapter, dataUrl, Failure, httpFailure, pngSize } from './util.mjs';

export const DEFAULT_MODEL = 'gpt-image-2.5-sunburst';

adapter(async (req) => {
  const key = readCredential('OPENAI_API_KEY');
  if (!key) throw new Failure('the OpenAI image provider needs OPENAI_API_KEY in the environment or in credentials.json', 'no-credentials');
  const config = providerConfig('openai');
  const base = (config.url ?? 'https://api.openai.com').replace(/\/$/, '');
  const model = req.model ?? config.imageModel ?? DEFAULT_MODEL;
  const quality = req.quality ?? config.imageQuality ?? 'medium';
  const prompt = req.avoid?.length ? `${req.prompt}\nAvoid: ${req.avoid.join(', ')}` : req.prompt;
  const body = { model, prompt, size: req.size, quality, background: req.background === 'transparent' ? 'transparent' : 'opaque', output_format: 'png', n: req.n ?? 1 };
  let path = '/v1/images/generations';
  if (req.op === 'edit' || req.references?.length) {
    path = '/v1/images/edits';
    body.images = req.references.map((file) => ({ image_url: dataUrl(file) }));
    if (req.mask) body.mask = { image_url: dataUrl(req.mask) };
  }
  let res;
  try {
    res = await fetch(`${base}${path}`, { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch (err) {
    throw new Failure(`could not reach OpenAI (${err.cause?.code ?? err.message})`, 'network', true);
  }
  if (!res.ok) throw await httpFailure(res, 'OpenAI');
  const json = await res.json();
  const data = json.data ?? [];
  if (data.length === 0) throw new Failure('OpenAI answered with no image', 'provider-failed', true);
  mkdirSync(req.outDir, { recursive: true });
  const images = data.map((d, i) => {
    if (!d.b64_json) throw new Failure('OpenAI answered with a URL instead of image data', 'provider-failed');
    const file = join(req.outDir, `openai-${i}.png`);
    writeFileSync(file, Buffer.from(d.b64_json, 'base64'));
    return { path: file, ...pngSize(file) };
  });
  const fromUsage = costFromUsage('openai', model, json.usage);
  let amount = fromUsage;
  if (amount === null) {
    try {
      amount = estimateImage('openai', { model, size: req.size, quality, n: images.length });
    } catch {
      amount = null;
    }
  }
  return {
    images,
    model,
    cost: amount === null ? null : { amount, currency: 'USD', source: 'estimated' },
    usage: json.usage ?? null,
    transparent: body.background === 'transparent',
    terms: 'OpenAI: you own the output, subject to the OpenAI usage policies and terms of use',
  };
});
