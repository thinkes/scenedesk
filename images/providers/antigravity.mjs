// Local Antigravity CLI (`agy`) image provider: lets agents without a built-in image tool (such as Claude Code,
// or a terminal build) delegate image generation to the local Antigravity CLI's `image-generator` subagent.
import { mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { providerConfig } from '../../lib/config.mjs';
import { redact } from '../../lib/home.mjs';
import { adapter, collectCliImage, execCli, Failure, requireWorkingCli } from './util.mjs';

adapter(async (req) => {
  const config = providerConfig('antigravity');
  const bin = await requireWorkingCli('Antigravity', 'agy', { command: config.command, envVar: 'SCENEDESK_AGY_BIN' });

  mkdirSync(req.outDir, { recursive: true });
  const before = new Set(readdirSync(req.outDir));
  const target = join(req.outDir, 'antigravity-0.png');
  const avoidLine = req.avoid?.length ? `\nStrictly avoid: ${req.avoid.join(', ')}.` : '';
  const refLine = req.references?.length
    ? `\nReference image file(s) for style and character consistency:\n${req.references.map((f) => `- ${f}`).join('\n')}`
    : '';
  const instruction = [
    `Use the image-generator subagent to generate exactly one ${req.size} PNG image (${req.background} background) and save or copy the final PNG to: ${target}`,
    `Visual brief: ${req.prompt}${avoidLine}${refLine}`,
    `Do not render any text, letters, numbers, signatures or watermarks inside the image. Reply with the saved PNG path on the last line.`,
  ].join('\n');

  const dirs = new Set([req.outDir, ...(req.references ?? []).map((f) => dirname(f))]);
  const args = Array.isArray(config.args)
    ? [...config.args, instruction]
    : [
        '--mode', 'auto',
        '--dangerously-skip-permissions',
        '--disable-slash-commands',
        ...(config.imageModel || req.model ? ['--model', req.model ?? config.imageModel] : []),
        ...[...dirs].flatMap((d) => ['--add-dir', d]),
        '-p', instruction,
      ];

  const run = await execCli(bin, args, { cwd: req.outDir });
  const found = await collectCliImage(req.outDir, target, run.stdout, before);
  if (!found) {
    const detail = redact((run.stderr || run.stdout).trim().split('\n').at(-1) ?? `exit ${run.code}`);
    throw new Failure(`Antigravity CLI did not produce an image${detail ? `: ${detail}` : ''}`, 'provider-failed', run.code !== 0);
  }

  return {
    images: [found],
    model: req.model ?? config.imageModel ?? 'agy-image-generator',
    cost: { amount: 0, currency: 'USD', source: 'subscription' },
    transparent: false,
    terms: config.terms ?? 'Google Antigravity CLI: subject to your Antigravity account terms',
  };
});
