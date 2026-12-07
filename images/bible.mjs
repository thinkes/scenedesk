// The art bible and the pictures made from it (§6.6). The bible names what the film needs drawn: style anchors,
// characters (views, expressions, poses), props, icons and scenes. Its plan lists every picture in the order
// they must be made (each later picture uses the earlier ones as references), with a prompt from the style's
// recipe, what to avoid, a size and an estimate. Nothing is made until that exact plan is approved, and a batch
// stops before any request the budget cannot cover.
//
//   art/bible.json  { provider?, anchors: [{ name, subject, purpose }],
//                     characters: [{ name, description, views?: ['front','side','back'], expressions?, poses? }],
//                     props: [{ name, subject }], icons: [{ name, subject }],
//                     scenes: [{ name, subject, refs?: [names], size?, angle? }] }
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { canonicalJson, sha256 } from '../lib/hash.mjs';
import { readCredential, redact } from '../lib/home.mjs';
import { providerConfig, readConfig } from '../lib/config.mjs';
import { addCost, assertBudget, budgetLeft } from '../lib/ledger.mjs';
import { checkImage, fitImage, imageSize, keyImage } from './checks.mjs';
import { addAsset, cachedRequest, generateCached, getAsset, readManifest, useAsset } from './library.mjs';
import { estimateImage } from './prices.mjs';
import { ensurePng, execCli, findCli } from './providers/util.mjs';
import { requestKey } from './request.mjs';

/** What a generated picture must never hold. */
export const FIXED_AVOID = ['text', 'letters', 'numbers', 'calligraphy', 'signature', 'seal', 'stamp', 'watermark', 'frame', 'border'];

/** The style's image recipe (styles/<style>/art/recipe.json). */
export function loadRecipe(film) {
  const file = join(film.style.dir, 'art', 'recipe.json');
  if (!existsSync(file)) throw new Error(`the ${film.style.json.slug ?? 'film\'s'} style has no image recipe (art/recipe.json)`);
  return JSON.parse(readFileSync(file, 'utf8'));
}

const promptFor = (recipe, kind, subject, extra = '') => `${recipe.prefix} ${subject}${extra}. ${recipe.kinds[kind]?.suffix ?? ''}`.trim();

/**
 * Every picture the bible needs, in the order they are made.
 * @param {object} bible
 * @param {object} recipe
 * @param {{ provider: string, model?: string, quality?: string, prices?: object }} options
 * @returns {{ items: object[], total: number, planHash: string }}
 */
export function planBible(bible, recipe, { provider = 'openai', model, quality, prices } = {}) {
  const avoid = [...new Set([...(recipe.avoid ?? []), ...FIXED_AVOID])];
  const items = [];
  const anchors = (bible.anchors ?? []).map((a) => a.name);
  const add = (item) => {
    const size = item.size ?? recipe.kinds[item.kind]?.size ?? '1024x1024';
    items.push({ ...item, avoid, size, background: 'opaque', cutout: Boolean(recipe.kinds[item.kind]?.cutout) });
  };
  for (const a of bible.anchors ?? []) add({ name: a.name, kind: 'anchor', purpose: a.purpose ?? 'style anchor', prompt: promptFor(recipe, 'anchor', a.subject), references: [] });
  for (const c of bible.characters ?? []) {
    add({ name: `${c.name}-front`, kind: 'character', purpose: `${c.name}: front view, the reference for the rest`, prompt: promptFor(recipe, 'character', c.description, ', seen from the front'), references: [...anchors] });
  }
  for (const c of bible.characters ?? []) {
    const front = `${c.name}-front`;
    const refs = [...anchors.slice(0, 1), front];
    for (const view of (c.views ?? ['front', 'side', 'back']).filter((v) => v !== 'front')) {
      add({ name: `${c.name}-${view}`, kind: 'character', purpose: `${c.name}: ${view} view`, prompt: promptFor(recipe, 'character', c.description, `, seen from the ${view}`), references: refs });
    }
    for (const e of c.expressions ?? []) add({ name: `${c.name}-${slug(e)}`, kind: 'character', purpose: `${c.name}: ${e}`, prompt: promptFor(recipe, 'character', c.description, `, ${e}`), references: refs });
    for (const p of c.poses ?? []) add({ name: `${c.name}-${slug(p)}`, kind: 'character', purpose: `${c.name}: ${p}`, prompt: promptFor(recipe, 'character', c.description, `, ${p}`), references: refs });
  }
  for (const p of bible.props ?? []) add({ name: p.name, kind: 'prop', purpose: p.purpose ?? `prop: ${p.name}`, prompt: promptFor(recipe, 'prop', p.subject), references: [...anchors] });
  for (const i of bible.icons ?? []) add({ name: i.name, kind: 'icon', purpose: i.purpose ?? `icon: ${i.name}`, prompt: promptFor(recipe, 'icon', i.subject), references: [...anchors] });
  const known = new Set(items.map((i) => i.name));
  for (const s of bible.scenes ?? []) {
    const size = s.size ?? 'wide';
    const angle = s.angle ?? 'eye';
    const framing = `, ${recipe.framing.sizes[size] ?? size}, ${recipe.framing.angles[angle] ?? angle}`;
    const named = (s.refs ?? []).map((r) => (known.has(r) ? r : known.has(`${r}-front`) ? `${r}-front` : null)).filter(Boolean);
    const missing = (s.refs ?? []).filter((r) => !known.has(r) && !known.has(`${r}-front`));
    if (missing.length) throw new Error(`scene ${s.name} names ${missing.join(', ')}, which the bible does not draw`);
    add({ name: s.name, kind: 'scene', purpose: s.purpose ?? `scene: ${s.name} (${size}, ${angle})`, prompt: promptFor(recipe, 'scene', s.subject, framing), references: [...anchors, ...named], shot: { size, angle } });
  }
  const names = new Set();
  for (const item of items) {
    if (names.has(item.name)) throw new Error(`the bible draws two pictures called ${item.name}`);
    names.add(item.name);
    item.estimate = prices ? estimateImage(provider, { model, size: item.size, quality }, prices) : 0;
    item.itemHash = sha256(canonicalJson({ provider, model: model ?? null, quality: quality ?? null, name: item.name, prompt: item.prompt, avoid: item.avoid, references: item.references, size: item.size }));
  }
  const total = Math.round(items.reduce((n, i) => n + i.estimate, 0) * 1e6) / 1e6;
  return { items, total, planHash: sha256(canonicalJson({ provider, items: items.map(({ estimate: _e, ...rest }) => rest) })) };
}

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';

const DEFAULT_MODELS = {
  openai: 'gpt-image-2.5-sunburst',
  google: 'gemini-2.5-flash-image',
  antigravity: 'agy-image-generator',
  codex: 'codex-imagegen',
  agent: 'built-in',
};

async function cliStatus(defaultName, configName, envVar, env = process.env) {
  const cfg = providerConfig(configName);
  const bin = findCli(defaultName, { command: cfg.command, envVar, env });
  if (!bin) return { ready: false, detail: `'${defaultName}' not on PATH` };
  const probe = await execCli(bin, ['--version'], { env });
  if (probe.code !== 0) {
    const lines = (probe.stderr || probe.stdout).split('\n').map((s) => s.trim()).filter(Boolean);
    const errLine = lines.find((s) => /^(Error|[A-Za-z]+Error):/.test(s)) ?? lines[0] ?? `exit ${probe.code}`;
    return { ready: false, detail: redact(`installed but not working: ${errLine.slice(0, 90)}`), path: bin };
  }
  return { ready: true, detail: redact(`${probe.stdout.trim().split('\n')[0] || 'ok'} (${bin})`), path: bin };
}

/**
 * Inspect every image generation path: host agent built-in handoff, remote APIs (Google, OpenAI), local CLI
 * bridges (Antigravity `agy`, OpenAI `codex`), and local ComfyUI.
 */
export async function imageProvidersStatus({ env = process.env } = {}) {
  const [agy, codex] = await Promise.all([
    cliStatus('agy', 'antigravity', 'SCENEDESK_AGY_BIN', env),
    cliStatus('codex', 'codex', 'SCENEDESK_CODEX_BIN', env),
  ]);
  const hasGoogle = Boolean(readCredential('GEMINI_API_KEY') ?? readCredential('GOOGLE_API_KEY'));
  const hasOpenAI = Boolean(readCredential('OPENAI_API_KEY'));
  const comfyUrl = providerConfig('comfyui').url;
  return [
    { name: 'agent', kind: 'host-builtin', ready: true, cost: 'included', detail: 'host agent built-in tool (Antigravity image-generator, GPT/Codex imagegen) via `art plan --provider agent` + `art fulfill`' },
    { name: 'google', kind: 'remote-api', ready: hasGoogle, cost: 'paid', detail: hasGoogle ? `ready (${providerConfig('google').imageModel ?? DEFAULT_MODELS.google})` : 'set GEMINI_API_KEY or GOOGLE_API_KEY' },
    { name: 'openai', kind: 'remote-api', ready: hasOpenAI, cost: 'paid', detail: hasOpenAI ? `ready (${providerConfig('openai').imageModel ?? DEFAULT_MODELS.openai})` : 'set OPENAI_API_KEY' },
    { name: 'antigravity', kind: 'local-cli', ready: agy.ready, cost: 'included', detail: agy.detail },
    { name: 'codex', kind: 'local-cli', ready: codex.ready, cost: 'included', detail: codex.detail },
    { name: 'comfyui', kind: 'local-server', ready: Boolean(comfyUrl), cost: 'free', detail: comfyUrl ? `ready (${comfyUrl})` : 'set providers.comfyui.url in config.json' },
  ];
}

/** The provider a film's pictures come from: explicit choice, remote API keys, ComfyUI, or a working local CLI. */
export async function chooseImageProvider(film, bible = {}, { provider: override, env = process.env } = {}) {
  const named = override ?? bible.provider ?? film.json.images?.provider ?? film.settings.images?.provider ?? readConfig().images?.provider;
  if (named) return named;
  if (readCredential('GEMINI_API_KEY') ?? readCredential('GOOGLE_API_KEY')) return 'google';
  if (readCredential('OPENAI_API_KEY')) return 'openai';
  if (providerConfig('comfyui').url) return 'comfyui';
  if ((await cliStatus('agy', 'antigravity', 'SCENEDESK_AGY_BIN', env)).ready) return 'antigravity';
  if ((await cliStatus('codex', 'codex', 'SCENEDESK_CODEX_BIN', env)).ready) return 'codex';
  return null;
}

function readBible(film) {
  const file = join(film.dir, 'art', 'bible.json');
  if (!existsSync(file)) throw new Error('the film has no art/bible.json yet: write the bible first (anchors, characters, props, icons, scenes)');
  return JSON.parse(readFileSync(file, 'utf8'));
}

function resolveRefPaths(manifest, names) {
  return names.map((name) => {
    const entry = manifest.assets?.[name];
    const asset = entry && getAsset(entry.id);
    return asset ? asset.path : null;
  });
}

/**
 * The plan for the film's bible, marking what is already made, written to art/plan.json.
 * @param {object} film
 * @param {{ provider?: string, env?: NodeJS.ProcessEnv }} [options]
 * @returns {Promise<{ provider, model, quality, items, total, left, planHash }>}
 */
export async function artPlan(film, { provider: override, env = process.env } = {}) {
  const bible = readBible(film);
  let savedProvider = null;
  const planFile = join(film.dir, 'art', 'plan.json');
  if (!override && !bible.provider && !film.json.images?.provider && existsSync(planFile)) {
    try {
      savedProvider = JSON.parse(readFileSync(planFile, 'utf8')).provider ?? null;
    } catch {
      savedProvider = null;
    }
  }
  const provider = await chooseImageProvider(film, bible, { provider: override ?? savedProvider, env });
  if (!provider) {
    throw new Error('no image provider is set up: pass `--provider agent` to use your agent\'s built-in generator (`art fulfill`), set GEMINI_API_KEY / OPENAI_API_KEY, install the `agy` or `codex` CLI, or configure ComfyUI (`scenedesk art providers` shows all options)');
  }
  const config = providerConfig(provider);
  const model = film.json.images?.model ?? config.imageModel ?? DEFAULT_MODELS[provider] ?? null;
  const quality = film.settings.images?.quality ?? config.imageQuality ?? 'medium';
  const { imagePrices } = await import('./prices.mjs');
  const plan = planBible(bible, loadRecipe(film), { provider, model, quality, prices: imagePrices() });
  const manifest = readManifest(film);
  for (const item of plan.items) {
    const entry = manifest.assets?.[item.name];
    item.cached = Boolean(entry && entry.itemHash === item.itemHash && existsSync(join(film.dir, 'art', entry.file)));
    item.referenceFiles = resolveRefPaths(manifest, item.references);
    if (item.cached) item.estimate = 0;
  }
  const total = Math.round(plan.items.reduce((n, i) => n + i.estimate, 0) * 1e6) / 1e6;
  const out = { provider, model, quality, items: plan.items, total, left: budgetLeft(film, 'images'), planHash: plan.planHash };
  await mkdir(join(film.dir, 'art'), { recursive: true });
  await writeFile(planFile, `${JSON.stringify({ ...out, made: new Date().toISOString() }, null, 2)}\n`);
  return out;
}

const VARIANTS = 3; // the first try and two more

/**
 * Make the approved plan's pictures.
 * @param {object} film
 * @param {string} approveHash
 * @param {{ only?: string[], approvedBy?: 'user' | 'budget', onProgress?: (line: string) => void }} [options]
 * @returns {Promise<{ made: number, cached: number, failed: string[], spent: number }>}
 */
export async function artGenerate(film, approveHash, { only, approvedBy = 'user', onProgress } = {}) {
  const plan = await artPlan(film);
  if (plan.provider === 'agent') {
    throw new Error('this plan uses provider "agent" (your host agent\'s built-in image tool): generate each uncached picture in art/plan.json with your built-in tool, then register it with `scenedesk art fulfill <film> <name> <file>`');
  }
  if (plan.planHash !== approveHash) {
    throw new Error(`the art plan changed since it was approved (it is now ${plan.planHash}); run \`scenedesk art plan\` again and approve the new one`);
  }
  const style = film.style.json;
  const palette = Object.values(style.palette ?? {});
  const checks = style.checks?.image ?? {};
  const keyed = style.art?.alpha === 'key';
  const result = { made: 0, cached: 0, failed: [], spent: 0 };
  for (const item of plan.items) {
    if (only && !only.includes(item.name)) continue;
    if (item.cached) {
      result.cached++;
      continue;
    }
    const manifest = readManifest(film);
    const references = item.references.map((name) => {
      const entry = manifest.assets?.[name];
      const asset = entry && getAsset(entry.id);
      if (!asset) throw new Error(`${item.name} needs ${name} first; make the plan in order`);
      return asset.path;
    });
    let accepted = null;
    let lastCheck = null;
    for (let variant = 0; variant < VARIANTS && !accepted; variant++) {
      const req = { prompt: item.prompt, avoid: item.avoid, references, size: item.size, background: 'opaque', quality: plan.quality, model: plan.model, variant };
      const fromCache = Boolean(cachedRequest(requestKey(plan.provider, req)));
      if (!fromCache) assertBudget(film, 'images', item.estimate);
      const r = await generateCached(plan.provider, req, { logDir: join(film.dir, 'art', 'logs'), extra: { purpose: item.purpose, name: item.name } });
      if (!r.cached) {
        const actual = typeof r.response?.cost?.amount === 'number' ? r.response.cost.amount : null;
        await addCost(film, { kind: 'images', provider: plan.provider, model: r.response?.model ?? plan.model, units: { images: r.assets.length }, estimate: item.estimate, actual, key: r.key, item: item.name, variant, approvedBy });
        result.spent += actual ?? item.estimate;
      }
      const id = r.assets[0];
      lastCheck = await checkImage(getAsset(id).path, { checks, palette, cutout: item.cutout });
      onProgress?.(`${item.name} (try ${variant + 1}${r.cached ? ', cached' : ''}): ${lastCheck.ok ? 'ok' : lastCheck.items.filter((i) => !i.ok).map((i) => i.detail).join('; ')}`);
      if (lastCheck.ok) accepted = id;
    }
    if (!accepted) {
      result.failed.push(item.name);
      continue;
    }
    let file;
    if (keyed && item.cutout) {
      await mkdir(join(film.dir, 'art', 'keyed'), { recursive: true });
      file = join(film.dir, 'art', 'keyed', `${item.name}.png`);
      await keyImage(getAsset(accepted).path, file);
    }
    await useAsset(film, item.name, accepted, { file, role: item.kind, purpose: item.purpose, keyed: Boolean(file), itemHash: item.itemHash, shot: item.shot, checks: lastCheck.items });
    result.made++;
  }
  result.spent = Math.round(result.spent * 1e6) / 1e6;
  return result;
}

/**
 * Bring in a picture that was not generated: real material, a museum's public-domain painting, the user's own art.
 * @param {object} film
 * @param {string} png any picture ffmpeg or Pillow can read (PNG, JPEG, WebP, TIFF)
 * @param {{ name: string, source: string, licence: string, role?: string, purpose?: string, key?: boolean,
 *   fit?: { w: number, h: number } }} meta
 */
export async function artImport(film, png, { name, source, licence, role = 'found', purpose, key = false, fit, credit } = {}) {
  if (!source) throw new Error('say where the picture comes from with --source (a URL, a book, "my own drawing")');
  if (!licence) throw new Error('say under what licence it may be used with --licence (CC0, public domain, CC BY 4.0, "my own")');
  if (!name) throw new Error('give the picture a --name');
  if (!existsSync(png)) throw new Error(`${png} does not exist`);
  await mkdir(join(film.dir, 'art', 'imported'), { recursive: true });
  // everything is kept as PNG; a found picture can be fitted to the frame
  let file = png;
  if (fit || extname(png).toLowerCase() !== '.png') {
    file = join(film.dir, 'art', 'imported', `${name}.png`);
    const { w, h } = fit ?? (await imageSize(png));
    await fitImage(png, file, w, h);
  }
  const id = await addAsset(file, { provider: 'import', model: null, prompt: null, source, licence, credit: credit ?? null, terms: licence, cost: { amount: 0, currency: 'USD', source: 'reported' } });
  let keyedFile;
  if (key) {
    keyedFile = join(film.dir, 'art', 'keyed', `${name}.png`);
    await mkdir(join(film.dir, 'art', 'keyed'), { recursive: true });
    await keyImage(getAsset(id).path, keyedFile);
  }
  await useAsset(film, name, id, { file: keyedFile, role, purpose: purpose ?? `imported: ${name}`, keyed: Boolean(keyedFile), credit: credit ?? null });
  return { id, name };
}

/**
 * Register a bible picture generated by the host agent's own built-in image tool (Antigravity `image-generator`
 * or GPT/Codex `imagegen`): enforces reference order, runs the OCR no-text, border and palette checks, keys
 * cutouts to transparency, and records `itemHash` so downstream items receive its path as a reference.
 * @param {object} film
 * @param {string} itemName name of the item in art/bible.json
 * @param {string} imageFile path of the generated image
 * @param {{ via?: string, force?: boolean }} [options]
 */
export async function artFulfill(film, itemName, imageFile, { via = 'agent', force = false } = {}) {
  if (!itemName) throw new Error('say which bible item this picture fulfills');
  if (!imageFile || !existsSync(imageFile)) throw new Error(`${imageFile ?? 'image file'} does not exist`);
  const plan = await artPlan(film, { provider: 'agent' });
  const item = plan.items.find((i) => i.name === itemName);
  if (!item) {
    throw new Error(`'${itemName}' is not in art/bible.json (items: ${plan.items.map((i) => i.name).join(', ')})`);
  }
  const manifest = readManifest(film);
  const references = item.references.map((name) => {
    const entry = manifest.assets?.[name];
    const asset = entry && getAsset(entry.id);
    if (!asset) throw new Error(`${item.name} needs ${name} first; make the plan in order`);
    return asset.path;
  });

  await mkdir(join(film.dir, 'art', 'imported'), { recursive: true });
  const pngOut = join(film.dir, 'art', 'imported', `${item.name}.png`);
  await ensurePng(imageFile, pngOut);

  const style = film.style.json;
  const palette = Object.values(style.palette ?? {});
  const checks = style.checks?.image ?? {};
  const check = await checkImage(pngOut, { checks, palette, cutout: item.cutout });
  if (!check.ok && !force) {
    const reasons = check.items.filter((i) => !i.ok).map((i) => i.detail).join('; ');
    throw new Error(`${item.name} failed image checks (${reasons}); regenerate a clean image without text and run \`art fulfill\` again`);
  }

  const providerName = via && via !== 'agent' ? via : 'agent';
  const id = await addAsset(pngOut, {
    provider: providerName,
    model: providerName === 'agent' ? 'built-in' : providerName,
    prompt: item.prompt,
    avoid: item.avoid,
    references,
    terms: 'generated by the host agent\'s built-in image tool',
    cost: { amount: 0, currency: 'USD', source: 'subscription' },
  });

  let keyedFile;
  if (style.art?.alpha === 'key' && item.cutout) {
    await mkdir(join(film.dir, 'art', 'keyed'), { recursive: true });
    keyedFile = join(film.dir, 'art', 'keyed', `${item.name}.png`);
    await keyImage(getAsset(id).path, keyedFile);
  }
  await useAsset(film, item.name, id, {
    file: keyedFile,
    role: item.kind,
    purpose: item.purpose,
    keyed: Boolean(keyedFile),
    itemHash: item.itemHash,
    shot: item.shot,
    checks: check.items,
  });
  return { id, name: item.name, keyed: Boolean(keyedFile), checks: check.items };
}
