// `scenedesk media`: import local video footage, fulfill AI video clips, list clips, and schedule native sync audio.
import { parseArgs } from 'node:util';
import { loadFilm } from '../../lib/film.mjs';
import { redact } from '../../lib/home.mjs';
import { addSyncAudio, importClip, readMediaManifest } from '../../lib/media.mjs';

const USAGE = [
  'usage: scenedesk media list <film>',
  '       scenedesk media import <film> <file> --name <id> --licence <id> --source <text> [--author <name>] [--fps <n>]',
  '       scenedesk media fulfill <film> <name> <file> --via <provider> [--licence <id>] [--source <text>]',
  '       scenedesk media sync <film> <clip> --at <anchor|sec> [--in <sec>] [--dur <sec>] [--gain <dB>]',
].join('\n');

export const summary = 'import, list and sync video clips';
export const usage = USAGE;

export async function run(args = [], { stdout = process.stdout, stderr = process.stderr } = {}) {
  const [sub, ...rest] = args;
  if (!sub || sub === '--help' || sub === '-h') {
    (sub ? stdout : stderr).write(`${USAGE}\n`);
    return sub ? 0 : 2;
  }
  try {
    if (sub === 'list') {
      const filmDir = rest[0];
      if (!filmDir) {
        stderr.write(`scenedesk media list: film folder is required\n${USAGE}\n`);
        return 2;
      }
      const film = loadFilm(filmDir);
      const clips = Object.values(readMediaManifest(film.dir).clips ?? {});
      if (clips.length === 0) stdout.write('No video clips in media/manifest.json\n');
      else {
        for (const c of clips) {
          stdout.write(`${c.name.padEnd(18)} ${c.width}x${c.height}  ${c.frameCount} frames @ ${c.fps} fps (${c.duration} s)${c.audio ? '  [audio]' : ''}\n`);
        }
      }
      return 0;
    }
    if (sub === 'import' || sub === 'fulfill') {
      const parsed = parseArgs({
        args: rest,
        allowPositionals: true,
        strict: true,
        options: {
          name: { type: 'string' },
          licence: { type: 'string' },
          source: { type: 'string' },
          author: { type: 'string' },
          fps: { type: 'string' },
          via: { type: 'string' },
        },
      });
      const filmDir = parsed.positionals[0];
      const name = sub === 'fulfill' ? parsed.positionals[1] : parsed.values.name;
      const file = sub === 'fulfill' ? parsed.positionals[2] : parsed.positionals[1];
      if (!filmDir || !file || !name) {
        stderr.write(`scenedesk media ${sub}: missing required arguments\n${USAGE}\n`);
        return 2;
      }
      const film = loadFilm(filmDir);
      const fps = parsed.values.fps ? Number(parsed.values.fps) : film.json.fps ?? 24;
      const entry = await importClip(film.dir, file, {
        name,
        fps,
        licence: parsed.values.licence ?? (sub === 'fulfill' ? 'generated' : ''),
        source: parsed.values.source ?? (parsed.values.via ? `generated via ${parsed.values.via}` : ''),
        author: parsed.values.author,
        via: parsed.values.via,
      });
      stdout.write(`Imported clip '${entry.name}': ${entry.frameCount} frames @ ${entry.fps} fps (${entry.duration} s)${entry.audio ? ', audio extracted' : ''}\n`);
      return 0;
    }
    if (sub === 'sync') {
      const normalized = [];
      for (let i = 0; i < rest.length; i++) {
        if (rest[i] === '--gain' && /^-?\d/.test(rest[i + 1] ?? '')) normalized.push(`--gain=${rest[++i]}`);
        else normalized.push(rest[i]);
      }
      const parsed = parseArgs({
        args: normalized,
        allowPositionals: true,
        strict: true,
        options: {
          at: { type: 'string' },
          in: { type: 'string' },
          dur: { type: 'string' },
          gain: { type: 'string' },
        },
      });
      const [filmDir, clip] = parsed.positionals;
      if (!filmDir || !clip || parsed.values.at === undefined) {
        stderr.write(`scenedesk media sync: <film>, <clip>, and --at are required\n${USAGE}\n`);
        return 2;
      }
      const film = loadFilm(filmDir);
      const rawAt = parsed.values.at;
      const at = /^-?\d+(?:\.\d+)?$/.test(rawAt) ? Number(rawAt) : rawAt;
      const item = await addSyncAudio(film.dir, {
        clip,
        at,
        in: parsed.values.in !== undefined ? Number(parsed.values.in) : 0,
        dur: parsed.values.dur !== undefined ? Number(parsed.values.dur) : undefined,
        gainDb: parsed.values.gain !== undefined ? Number(parsed.values.gain) : 0,
      });
      stdout.write(`Scheduled sync audio for '${item.clip}' at ${item.at} (in ${item.in} s, gain ${item.gainDb} dB)\n`);
      return 0;
    }
    stderr.write(`scenedesk media: unknown subcommand '${redact(sub)}'\n${USAGE}\n`);
    return 2;
  } catch (err) {
    stderr.write(`scenedesk media: ${redact(err?.message ?? String(err))}\n`);
    return 1;
  }
}
