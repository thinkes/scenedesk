#!/usr/bin/env node
// The scenedesk command line: `scenedesk <command> [args]`.
//
// A command is a file in cli/commands/ named <command>.mjs. It exports `run(args: string[])`, which may
// return the process exit code (nothing means 0), and may export `summary` (its line in `scenedesk --help`) and
// `usage` (what `scenedesk <command> --help` prints; a run() made with command() carries its own). Adding a
// command means adding that file; nothing is registered here.
import { readdirSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { redact } from '../lib/home.mjs';
import { wantsHelp } from './command.mjs';

const COMMANDS_DIR = fileURLToPath(new URL('./commands/', import.meta.url));

// Only plain lower-case names count, so a command name can never point outside the commands folder.
function listCommands(dir) {
  return readdirSync(dir)
    .filter((file) => /^[a-z][a-z0-9-]*\.mjs$/.test(file))
    .map((file) => file.slice(0, -'.mjs'.length))
    .sort();
}

const load = (dir, name) => import(pathToFileURL(join(dir, `${name}.mjs`)).href);

// Every command with its summary line, if it has one. A command file that cannot be loaded is still listed.
async function usage(dir, commands) {
  const loaded = await Promise.allSettled(commands.map((name) => load(dir, name)));
  const width = Math.max(0, ...commands.map((name) => name.length));
  const rows = commands.map((name, i) => {
    const summary = loaded[i].status === 'fulfilled' ? loaded[i].value.summary : undefined;
    return typeof summary === 'string' && summary !== '' ? `  ${name.padEnd(width)}  ${summary}` : `  ${name}`;
  });
  return `usage: scenedesk <command> [args]\n\ncommands:\n${rows.join('\n')}\n\n\`scenedesk <command> --help\` shows what a command takes.\n`;
}

// What `scenedesk <command> --help` prints: the command's own usage, if it says one.
function usageOf(command) {
  const text = command.usage ?? command.run?.usage;
  if (Array.isArray(text)) return text.join('\n');
  return typeof text === 'string' ? text : undefined;
}

/**
 * Run one command line and return the exit code: 0 for success, 2 for a usage error, 1 when the command
 * fails, or whatever the command returns. Messages are redacted before they are printed.
 * @param {string[]} argv
 * @param {{ commandsDir?: string, stdout?: { write(text: string): unknown }, stderr?: { write(text: string): unknown } }} [options]
 * @returns {Promise<number>}
 */
export async function main(argv, { commandsDir = COMMANDS_DIR, stdout = process.stdout, stderr = process.stderr } = {}) {
  let [name, ...args] = argv;
  const commands = listCommands(commandsDir);
  if (name === undefined) {
    stderr.write(await usage(commandsDir, commands));
    return 2;
  }
  // `scenedesk help` is `scenedesk --help`, and `scenedesk help <command>` is `scenedesk <command> --help`
  if (name === 'help' && !commands.includes('help')) {
    if (args.length === 0) name = '--help';
    else [name, args] = [args[0], ['--help']];
  }
  if (name === '--help' || name === '-h') {
    stdout.write(await usage(commandsDir, commands));
    return 0;
  }
  if (!commands.includes(name)) {
    stderr.write(`scenedesk: unknown command '${redact(name)}'\n\n${await usage(commandsDir, commands)}`);
    return 2;
  }
  try {
    const command = await load(commandsDir, name);
    if (typeof command.run !== 'function') throw new Error(`${name}.mjs does not export run()`);
    const help = wantsHelp(args) ? usageOf(command) : undefined;
    if (help !== undefined) {
      stdout.write(`${help}\n`);
      return 0;
    }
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
