// Local Codex CLI (`codex`) image provider: lets agents without a built-in image tool (such as Claude Code,
// or a terminal build) delegate image generation to a working local Codex CLI (`codex exec`).
import { mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { providerConfig } from '../../lib/config.mjs';
import { redact } from '../../lib/home.mjs';
import { adapter, collectCliImage, execCli, Failure, requireWorkingCli } from './util.mjs';

adapter(async (req) => {
  const config = providerConfig('codex');
  const bin = await requireWorkingCli('Codex', 'codex', { command: config.command, envVar: 'SCENEDESK_CODEX_BIN' });

  mkdirSync(req.outDir, { recursive: true });
  const before = new Set(readdirSync(req.outDir));
  const target = join(req.outDir, 'codex-0.png');
  const avoidLine = req.avoid?.length ? `\nStrictly avoid: ${req.avoid.join(', ')}.` : '';
  const instruction = [
    `Generate one ${req.size} PNG image (${req.background} background) using your built-in image generation tool and write the PNG to: ${target}`,
    `Prompt: ${req.prompt}${avoidLine}`,
    `Never paint any text, letters, numbers, signatures or watermarks inside the image. Print the saved PNG path when done.`,
  ].join('\n');

  const refDirs = [...new Set((req.references ?? []).map((f) => dirname(f)))];
  const args = Array.isArray(config.args)
    ? [...config.args, instruction]
    : [
        'exec',
        '--full-auto',
        '--skip-git-repo-check',
        '--cd', req.outDir,
        ...refDirs.flatMap((d) => ['--add-dir', d]),
        ...(config.imageModel || req.model ? ['--model', req.model ?? config.imageModel] : []),
        ...(req.references ?? []).flatMap((f) => ['-i', f]),
        instruction,
      ];

  const run = await execCli(bin, args, { cwd: req.outDir });
  const found = await collectCliImage(req.outDir, target, run.stdout, before);
  if (!found) {
    const detail = redact((run.stderr || run.stdout).trim().split('\n').at(-1) ?? `exit ${run.code}`);
    throw new Failure(`Codex CLI did not produce an image${detail ? `: ${detail}` : ''}`, 'provider-failed', run.code !== 0);
  }

  return {
    images: [found],
    model: req.model ?? config.imageModel ?? 'codex-imagegen',
    cost: { amount: 0, currency: 'USD', source: 'subscription' },
    transparent: false,
    terms: config.terms ?? 'OpenAI Codex CLI: subject to your OpenAI account and usage terms',
  };
});
