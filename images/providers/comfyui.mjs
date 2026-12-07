// ComfyUI, running on this machine (or wherever config.providers.comfyui.url says). The workflow is an API-format
// export whose nodes are found by title:
//   scenedesk:prompt (text), scenedesk:negative (text), scenedesk:seed (seed or noise_seed), scenedesk:size (width,
//   height), scenedesk:reference (image; img2img only), scenedesk:output (the SaveImage node)
// References are uploaded, the prompt is queued, its history polled every second, and each output fetched.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { providerConfig } from '../../lib/config.mjs';
import { sha256 } from '../../lib/hash.mjs';
import { adapter, Failure, httpFailure, pngSize } from './util.mjs';

const WORKFLOWS = join(import.meta.dirname, '..', 'comfyui', 'workflows');

function byTitle(workflow) {
  const nodes = new Map();
  for (const [id, node] of Object.entries(workflow)) {
    const title = node?._meta?.title;
    if (typeof title === 'string' && title.startsWith('scenedesk:')) nodes.set(title, { id, node });
  }
  return nodes;
}

async function call(url, init, what) {
  let res;
  try {
    res = await fetch(url, init);
  } catch (err) {
    throw new Failure(`could not reach ComfyUI at ${new URL(url).origin} (${err.cause?.code ?? err.message}); is it running?`, 'network', true);
  }
  if (!res.ok) throw await httpFailure(res, `ComfyUI (${what})`);
  return res;
}

adapter(async (req) => {
  const config = providerConfig('comfyui');
  const base = (config.url ?? 'http://127.0.0.1:8188').replace(/\/$/, '');
  const refs = req.references ?? [];
  const workflowFile = refs.length > 0 ? config.img2img ?? join(WORKFLOWS, 'img2img.json') : config.workflow ?? config.txt2img ?? join(WORKFLOWS, 'txt2img.json');
  if (!existsSync(workflowFile)) throw new Failure(`the ComfyUI workflow ${workflowFile} does not exist`, 'config');
  const workflow = JSON.parse(readFileSync(workflowFile, 'utf8'));
  const nodes = byTitle(workflow);
  const need = ['scenedesk:prompt', 'scenedesk:seed', 'scenedesk:output', ...(refs.length > 0 ? ['scenedesk:reference'] : ['scenedesk:size'])];
  for (const title of need) {
    if (!nodes.has(title)) throw new Failure(`the ComfyUI workflow ${basename(workflowFile)} has no node titled ${title}`, 'config');
  }
  const [w, h] = req.size.split('x').map(Number);
  nodes.get('scenedesk:prompt').node.inputs.text = req.prompt;
  if (nodes.has('scenedesk:negative')) nodes.get('scenedesk:negative').node.inputs.text = (req.avoid ?? []).join(', ');
  const seed = req.seed ?? parseInt(sha256(`${req.prompt}\n${req.variant ?? 0}`).slice(0, 12), 16);
  const seedNode = nodes.get('scenedesk:seed').node.inputs;
  if ('noise_seed' in seedNode) seedNode.noise_seed = seed;
  else seedNode.seed = seed;
  if (nodes.has('scenedesk:size')) Object.assign(nodes.get('scenedesk:size').node.inputs, { width: w, height: h });
  if (refs.length > 0) {
    const form = new FormData();
    form.append('image', new Blob([readFileSync(refs[0])], { type: 'image/png' }), `scenedesk-${sha256(readFileSync(refs[0])).slice(0, 16)}.png`);
    form.append('overwrite', 'true');
    const up = await (await call(`${base}/upload/image`, { method: 'POST', body: form }, 'upload')).json();
    nodes.get('scenedesk:reference').node.inputs.image = up.subfolder ? `${up.subfolder}/${up.name}` : up.name;
  }
  const queued = await (await call(`${base}/prompt`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: workflow, client_id: 'scenedesk' }) }, 'prompt')).json();
  const id = queued.prompt_id;
  if (!id) throw new Failure(`ComfyUI did not queue the prompt: ${JSON.stringify(queued.error ?? queued).slice(0, 300)}`, 'rejected');
  const outputId = nodes.get('scenedesk:output').id;
  const pollMs = Number(config.pollMs ?? 1000);
  let entry;
  for (;;) {
    const history = await (await call(`${base}/history/${id}`, {}, 'history')).json();
    entry = history[id];
    if (entry?.status?.status_str === 'error') throw new Failure(`ComfyUI failed on the prompt: ${JSON.stringify(entry.status.messages ?? []).slice(0, 300)}`, 'provider-failed');
    if (entry?.outputs?.[outputId]?.images?.length) break;
    await new Promise((r) => setTimeout(r, pollMs));
  }
  mkdirSync(req.outDir, { recursive: true });
  const images = [];
  for (const [i, img] of entry.outputs[outputId].images.entries()) {
    const q = new URLSearchParams({ filename: img.filename, subfolder: img.subfolder ?? '', type: img.type ?? 'output' });
    const bytes = Buffer.from(await (await call(`${base}/view?${q}`, {}, 'view')).arrayBuffer());
    const file = join(req.outDir, `comfyui-${i}.png`);
    writeFileSync(file, bytes);
    images.push({ path: file, ...pngSize(file) });
  }
  return { images, model: `comfyui:${basename(workflowFile)}`, cost: null, transparent: false, terms: 'local model: check its licence' };
});
