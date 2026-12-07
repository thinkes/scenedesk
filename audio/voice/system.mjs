// The computer's own voice, free and offline: macOS `say`, Windows SAPI via PowerShell, or `espeak-ng` on Linux.
// It sounds plainer than a paid voice, but a film can be drafted end to end with it, and the timeline aligns it.
// Note: Apple's macOS Software License Agreement restricts System Voices (`say`) to personal, non-commercial use
// and forbids public sharing or redistribution; replace them with recordings or a licensed voice before publishing.
import { execFile } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { decodeAudio } from '../../lib/wav.mjs';
import { ProviderError } from './volcengine.mjs';

export const name = 'system';
const run = promisify(execFile);

const PREFERRED = {
  zh: ['Tingting (Premium)', 'Tingting (Enhanced)', 'Lilian (Premium)', 'Lili (Premium)', 'Tingting'],
  en: ['Ava (Premium)', 'Zoe (Premium)', 'Evan (Premium)', 'Samantha (Enhanced)', 'Samantha', 'Daniel'],
  ja: ['Kyoko (Enhanced)', 'Kyoko'],
};

/** The voices `say` has: [{ name, locale }]. */
export async function macVoices() {
  const { stdout } = await run('say', ['-v', '?']);
  return stdout
    .split('\n')
    .map((line) => /^(.+?)\s+([a-z]{2,3}_[A-Z0-9]{2,3})\s+#/.exec(line))
    .filter(Boolean)
    .map((m) => ({ name: m[1].trim(), locale: m[2] }));
}

const NOVELTY = /^(Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Wobble|Fred|Good News|Jester|Junior|Kathy|Organ|Superstar|Ralph|Trinoids|Whisper|Zarvox|Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley)\b/;
const quality = (name) => (/Premium|高级|高品质/.test(name) ? 3 : /Enhanced|优化/.test(name) ? 2 : 0);
// "Samantha (英语（美国）)" and "Samantha (Enhanced)" are both Samantha
const baseName = (name) => name.replace(/\s*[(（].*$/, '');

/** The best installed voice for a language: a premium or enhanced one first, then the usual narrators. */
export async function bestVoice(language) {
  const base = String(language).split('-')[0];
  if (process.platform === 'win32') return base === 'zh' ? 'zh-CN' : base === 'ja' ? 'ja-JP' : 'en-US';
  if (process.platform !== 'darwin') return base === 'zh' ? 'cmn' : base;
  const voices = (await macVoices()).filter((v) => !NOVELTY.test(v.name));
  const loc = base === 'zh' ? 'zh_CN' : base === 'en' ? 'en_US' : null;
  const fits = voices.filter((v) => v.locale === loc || (loc === null && v.locale.startsWith(`${base}_`)));
  const preferred = (PREFERRED[base] ?? []).map(baseName);
  const score = (v) => quality(v.name) * 10 + (preferred.includes(baseName(v.name)) ? 5 - preferred.indexOf(baseName(v.name)) / 10 : 0);
  const best = fits.sort((a, b) => score(b) - score(a))[0];
  return best?.name ?? null;
}

/**
 * @param {{ text: string, voice?: string, language?: string, settings?: { rate?: number } }} req
 */
export async function synthesize({ text, voice, language = 'en', settings = {} }) {
  const dir = await mkdtemp(join(tmpdir(), 'scenedesk-say-'));
  const file = join(dir, 'line.wav');
  try {
    const chosen = voice ?? (await bestVoice(language));
    if (!chosen) throw new ProviderError(`no system voice speaks ${language}; install one, or choose another provider`, { code: 'no-voice' });
    if (process.platform === 'darwin') {
      const args = ['-v', chosen, '--file-format=WAVE', '--data-format=LEF32@48000', '-o', file];
      if (settings.rate) args.push('-r', String(settings.rate));
      await run('say', [...args, '--', text]);
    } else if (process.platform === 'win32') {
      // Windows SAPI offline speech via PowerShell; text & output path come from env so quotes never break.
      const ps = [
        'Add-Type -AssemblyName System.Speech;',
        '$s = New-Object System.Speech.Synthesis.SpeechSynthesizer;',
        '$v = $s.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Name -eq $env:SD_VOICE -or $_.VoiceInfo.Culture.Name -like ($env:SD_VOICE + "*") } | Select-Object -First 1;',
        'if ($v) { $s.SelectVoice($v.VoiceInfo.Name) }',
        'if ($env:SD_RATE) { $s.Rate = [int]$env:SD_RATE }',
        '$s.SetOutputToWaveFile($env:SD_OUT);',
        '$s.Speak($env:SD_TEXT);',
        '$s.Dispose();',
      ].join(' ');
      const env = { ...process.env, SD_VOICE: chosen, SD_OUT: file, SD_TEXT: text, ...(settings.rate ? { SD_RATE: String(settings.rate) } : {}) };
      await run('powershell', ['-NoProfile', '-NonInteractive', '-Command', ps], { env }).catch((err) => {
        if (err.code === 'ENOENT') throw new ProviderError('the system voice needs PowerShell with System.Speech on Windows, or choose another provider', { code: 'no-voice' });
        throw err;
      });
    } else {
      await run('espeak-ng', ['-v', chosen, '-w', file, ...(settings.rate ? ['-s', String(settings.rate)] : []), '--', text]).catch((err) => {
        if (err.code === 'ENOENT') throw new ProviderError('the system voice needs espeak-ng on Linux; install it with your package manager, or choose another provider', { code: 'no-voice' });
        throw err;
      });
    }
    const { channels } = await decodeAudio(file);
    const engine = process.platform === 'darwin' ? 'say' : process.platform === 'win32' ? 'sapi' : 'espeak-ng';
    return { pcm: channels[0], sampleRate: 48000, units: { characters: [...text].length }, billed: 0, model: `${engine}:${chosen}` };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
