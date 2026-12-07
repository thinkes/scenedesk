// The user's configuration, <user data>/config.json: provider base URLs, models and the like. Never secrets
// (those live in credentials.json or the environment, lib/home.mjs).
//
//   { "providers": { "volcengine": { "url": … }, "openai": { "url": …, "imageModel": … }, "comfyui": { "url": … } },
//     "budget": { "images": 5, "voice": 2 }, "mode": "express" | "gated" }
import { readFileSync, existsSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { dirname } from 'node:path';
import { home } from './home.mjs';

/** The configuration, or {} when there is none. */
export function readConfig() {
  const file = home().config;
  if (!existsSync(file)) return {};
  try {
    const json = JSON.parse(readFileSync(file, 'utf8'));
    return json && typeof json === 'object' && !Array.isArray(json) ? json : {};
  } catch {
    throw new Error(`${file} is not valid JSON`);
  }
}

/** One provider's settings. */
export const providerConfig = (name) => readConfig().providers?.[name] ?? {};

/** Merge values into the configuration and save it. */
export function updateConfig(patch) {
  const file = home().config;
  const merged = { ...readConfig(), ...patch };
  mkdirSync(dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.tmp`;
  writeFileSync(temp, `${JSON.stringify(merged, null, 2)}\n`);
  renameSync(temp, file);
  return merged;
}
