#!/usr/bin/env node
// The scenedesk command line: `scenedesk <command> [args]`.
//
// A command is a file in cli/commands/ named <command>.mjs. It exports `run(args: string[])`, which may
// return the process exit code (nothing means 0). Adding a command means adding that file; nothing is
// registered here.
import { readdirSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { redact } from '../lib/home.mjs';

const COMMANDS_DIR = fileURLToPath(new URL('./commands/', import.meta.url));

// Only plain lower-case names count, so a command name can never point outside the commands folder.
function listCommands(dir) {
  return readdirSync(dir)
    .filter((file) => /^[a-z][a-z0-9-]*\.mjs$/.test(file))
    .map((file) => file.slice(0, -'.mjs'.length))
    .sort();
}

const usage = (commands) => `usage: scenedesk <command> [args]\n\ncommands:\n${commands.map((name) => `  ${name}`).join('\n')}\n`;

/**
 * Run one command line and return the exit code: 0 for success, 2 for a usage error, 1 when the command
 * fails, or whatever the command returns. Messages are redacted before they are printed.
 * @param {string[]} argv
 * @param {{ commandsDir?: string, stdout?: { write(text: string): unknown }, stderr?: { write(text: string): unknown } }} [options]
 * @returns {Promise<number>}
 */
export async function main(argv, { commandsDir = COMMANDS_DIR, stdout = process.stdout, stderr = process.stderr } = {}) {
  const [name, ...args] = argv;
  const commands = listCommands(commandsDir);
  if (name === undefined) {
    stderr.write(usage(commands));
    return 2;
  }
  if (name === '--help' || name === '-h') {
    stdout.write(usage(commands));
    return 0;
  }
  if (!commands.includes(name)) {
    stderr.write(`scenedesk: unknown command '${redact(name)}'\n\n${usage(commands)}`);
    return 2;
  }
  try {
    const command = await import(pathToFileURL(join(commandsDir, `${name}.mjs`)).href);
    if (typeof command.run !== 'function') throw new Error(`${name}.mjs does not export run()`);
    const code = await command.run(args);
    return typeof code === 'number' ? code : 0;
  } catch (err) {
    stderr.write(`scenedesk: ${redact(err?.stack ?? String(err))}\n`);
    return 1;
  }
}

function isMain() {
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) process.exitCode = await main(process.argv.slice(2));
