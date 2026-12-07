// A fake image provider for tests. It reads <SCENEDESK_HOME>/fake-provider.json:
//   { "sequence": [step, …], "default": step }   step: { "kind": "png", "file"?: path, "color"?: [r,g,b], "w"?, "h"? }
//                                                       | { "kind": "fail", "code", "message"?, "retryable"? }
//                                                       | { "kind": "hang" }
// Each call takes the next step (then the default, a plain PNG), and appends its request to fake-calls.jsonl.
import { appendFileSync, copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';

function png(w, h, [r, g, b]) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) raw.set([r, g, b], y * (w * 3 + 1) + 1 + x * 3);
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body) >>> 0);
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (d) => {
  input += d;
});
process.stdin.on('end', () => {
  const req = JSON.parse(input);
  const home = process.env.SCENEDESK_HOME;
  const calls = join(home, 'fake-calls.jsonl');
  appendFileSync(calls, `${JSON.stringify({ prompt: req.prompt, variant: req.variant, references: req.references.length })}\n`);
  const n = readFileSync(calls, 'utf8').trim().split('\n').length;
  const configFile = join(home, 'fake-provider.json');
  const config = existsSync(configFile) ? JSON.parse(readFileSync(configFile, 'utf8')) : {};
  const step = config.sequence?.[n - 1] ?? config.default ?? { kind: 'png' };
  process.stderr.write(`fake provider call ${n}: ${step.kind}\n`);
  if (step.kind === 'hang') {
    setInterval(() => {}, 1000);
    return;
  }
  if (step.kind === 'fail') {
    process.stdout.write(JSON.stringify({ error: { code: step.code ?? 'refused', message: step.message ?? 'the fake refused', retryable: Boolean(step.retryable) } }));
    process.exitCode = 1;
    return;
  }
  const out = join(req.outDir, `fake-${n}.png`);
  if (step.file) copyFileSync(step.file, out);
  else writeFileSync(out, png(step.w ?? 64, step.h ?? 64, step.color ?? [(n * 40) % 256, 120, 200]));
  process.stdout.write(JSON.stringify({ images: [{ path: out, width: step.w ?? 64, height: step.h ?? 64 }], model: 'fake-1', cost: { amount: config.cost ?? 0.04, currency: 'USD', source: 'estimated' }, transparent: false, terms: 'test pictures' }));
});
