// The Google image API (Gemini multimodal image generation & editing, plus Imagen).
// Reads GEMINI_API_KEY or GOOGLE_API_KEY from the environment or credentials.json, passed in the x-goog-api-key
// header so no key ever sits in a URL.
//   gemini-*  → POST /v1beta/models/<model>:generateContent (supports reference images as inlineData parts)
//   imagen-*  → POST /v1beta/models/<model>:predict
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { providerConfig } from '../../lib/config.mjs';
import { readCredential } from '../../lib/home.mjs';
import { estimateImage } from '../prices.mjs';
import { adapter, aspectRatioOf, ensurePng, Failure, httpFailure, inlineImage } from './util.mjs';

export const DEFAULT_MODEL = 'gemini-2.5-flash-image';

adapter(async (req) => {
  const key = readCredential('GEMINI_API_KEY') ?? readCredential('GOOGLE_API_KEY');
  if (!key) {
    throw new Failure('the Google image provider needs GEMINI_API_KEY or GOOGLE_API_KEY in the environment or in credentials.json', 'no-credentials');
  }
  const config = providerConfig('google');
  const base = (config.url ?? 'https://generativelanguage.googleapis.com').replace(/\/$/, '');
  const model = req.model ?? config.imageModel ?? DEFAULT_MODEL;
  const prompt = req.avoid?.length ? `${req.prompt}\nAvoid: ${req.avoid.join(', ')}` : req.prompt;
  const headers = { 'x-goog-api-key': key, 'Content-Type': 'application/json' };

  let url;
  let body;
  const isImagen = model.startsWith('imagen-');
  if (isImagen) {
    const aspectRatio = aspectRatioOf(req.size, ['1:1', '3:4', '4:3', '9:16', '16:9']);
    url = `${base}/v1beta/models/${encodeURIComponent(model)}:predict`;
    body = {
      instances: [{ prompt }],
      parameters: { sampleCount: req.n ?? 1, aspectRatio, outputOptions: { mimeType: 'image/png' } },
    };
  } else {
    const aspectRatio = aspectRatioOf(req.size, ['1:1', '3:2', '2:3', '4:3', '3:4', '16:9', '9:16']);
    url = `${base}/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const parts = [
      ...(req.references ?? []).map((file) => ({ inlineData: inlineImage(file) })),
      { text: prompt },
    ];
    body = {
      contents: [{ role: 'user', parts }],
      generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio } },
    };
  }

  let res;
  try {
    res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
  } catch (err) {
    throw new Failure(`could not reach Google Gemini API (${err.cause?.code ?? err.message})`, 'network', true);
  }
  if (!res.ok) throw await httpFailure(res, 'Google');
  const json = await res.json();

  const encoded = [];
  if (isImagen) {
    for (const p of json.predictions ?? []) {
      if (p?.bytesBase64Encoded) encoded.push(p.bytesBase64Encoded);
    }
  } else {
    for (const cand of json.candidates ?? []) {
      for (const part of cand?.content?.parts ?? []) {
        const inline = part?.inlineData ?? part?.inline_data;
        if (inline?.data) encoded.push(inline.data);
      }
    }
  }
  if (encoded.length === 0) throw new Failure('Google answered with no image data', 'provider-failed', true);

  mkdirSync(req.outDir, { recursive: true });
  const images = [];
  for (let i = 0; i < encoded.length; i++) {
    const file = join(req.outDir, `google-${i}.png`);
    images.push(await ensurePng(Buffer.from(encoded[i], 'base64'), file));
  }

  let amount = null;
  try {
    amount = estimateImage('google', { model, size: req.size, quality: req.quality ?? 'medium', n: images.length });
  } catch {
    amount = null;
  }

  return {
    images,
    model,
    cost: amount === null ? null : { amount, currency: 'USD', source: 'estimated' },
    usage: json.usageMetadata ?? null,
    transparent: false,
    terms: 'Google Gemini API: subject to the Google APIs Terms of Service and Generative AI Additional Terms',
  };
});
