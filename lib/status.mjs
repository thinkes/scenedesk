// Where a film stands (`scenedesk status <film>`): what each stage of the workflow (AGENTS.md § The workflow) has made,
// read from the film's folder alone, and the one step that comes next, so that neither a person nor an agent has to
// work out from a dozen files what to do now. It runs nothing and changes nothing.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { loadFilm } from './film.mjs';
import { STANDARD_GATES } from './gates.mjs';
import { madeFrom, madeSources } from './made.mjs';
import { scriptNotes } from './script.mjs';

const mtime = (file) => {
  try {
    return statSync(file).mtimeMs;
  } catch {
    return 0;
  }
};
const newest = (files) => Math.max(0, ...files.map(mtime));
/** Whether something made from sources is as new as they are, give or take the seconds a checkout spreads files over. */
const fresh = (made, sources) => made > 0 && made + SLACK_MS >= sources;
const SLACK_MS = 2000;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const filesIn = (dir, test = () => true) => {
  try {
    return readdirSync(dir).filter(test).map((name) => join(dir, name));
  } catch {
    return [];
  }
};
const readJson = (file, fallback) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
};
const count = (value) => (Array.isArray(value) ? value.length : value && typeof value === 'object' ? Object.keys(value).length : 0);

/** Whether TREATMENT.md says more than the template's headings. */
export function treatmentWritten(file) {
  if (!existsSync(file)) return false;
  return readFileSync(file, 'utf8').split('\n').filter((line) => line.trim() && !/^#{1,6}\s/.test(line)).length >= 3;
}

/** The checks' statuses from review/checks.md: { name: status }. */
export function checkStatuses(file) {
  const out = {};
  if (!existsSync(file)) return out;
  for (const m of readFileSync(file, 'utf8').matchAll(/^\| ([a-z-]+) \| (pass|warn|fail|info) \|/gm)) out[m[1]] = m[2];
  return out;
}

/** Times worth a still: the first image, the quarters, and the last. */
const stillTimes = (duration) => {
  if (!(duration > 0)) return '1.5';
  return [...new Set([Math.min(1.5, duration / 2), duration * 0.25, duration * 0.5, duration * 0.75, Math.max(0, duration - 1)].map((t) => Math.round(t * 10) / 10))].join(',');
};

/**
 * The stages of a film and the step that comes next.
 * @param {string} dir the film folder, as the user names it (the commands in `next` use it as given)
 * @returns {{ film: object, stages: { n: string, name: string, done: boolean, optional?: boolean, detail: string }[],
 *   next: string, gated: boolean }}
 */
export function filmStatus(dir) {
  const film = loadFilm(dir);
  // as the user named it, quoted only when a shell needs it (a Windows path keeps its backslashes)
  const at = /[\s"'$`]/.test(dir) ? `"${dir.replace(/"/g, '\\"')}"` : dir;
  const p = (...parts) => join(film.dir, ...parts);
  // made files are up to date when they are as new as their sources, or when review/made.json records them as made
  // from sources with the contents those have now (a checkout or a copy gives every file a new time)
  const sourcesOf = madeSources(film);
  const upToDate = (key, made) => made.length > 0 && made.every((f) => mtime(f) > 0)
    && (fresh(Math.min(...made.map(mtime)), newest(sourcesOf[key])) || madeFrom(film.dir, key, sourcesOf[key]));
  const lines = film.script?.lines ?? [];
  const timeline = film.timeline;
  const duration = timeline?.duration;
  const voiceless = !lines.length && Array.isArray(timeline?.beats) && timeline.beats.length > 0;
  const gated = film.settings?.mode === 'gated';
  const decided = new Map(readJson(p('review', 'gates.json'), []).map((g) => [g.gate, g.status]));
  const stages = [];
  let next = null;
  const stage = (n, name, done, detail, todo, { optional = false } = {}) => {
    stages.push({ n, name, done, detail, ...(optional ? { optional } : {}) });
    if (!done && !optional && !next) next = todo;
  };
  // in gated mode a gate waits for a person's decision before the stage after it
  const gateFor = (name, show) => {
    if (!gated || next) return;
    const status = decided.get(name);
    if (status !== 'approved') next = `${status === 'changes' ? 'the person asked for changes at' : 'show the person'} gate ${STANDARD_GATES.indexOf(name) + 1} (${show}), then \`scenedesk gate ${at} ${name} <approved|changes> "<their words>"\``;
  };

  // 1. topic and brief
  stage('1', 'treatment', treatmentWritten(p('TREATMENT.md')), existsSync(p('TREATMENT.md')) ? (treatmentWritten(p('TREATMENT.md')) ? 'TREATMENT.md written' : 'TREATMENT.md has only its headings') : 'no TREATMENT.md',
    'write TREATMENT.md: the topic cards or brief, the logline, the beat sheet and time budget, the film language (docs/directing.md § The treatment)');

  // 3. script
  if (voiceless) stage('3', 'script', true, `voiceless: cut to a beat grid of ${timeline.bpm} bpm`);
  else if (!lines.length) {
    stage('3', 'script', false, 'script.json has no lines',
      `write script.json (one breath a line, the hook marked), then \`scenedesk script ${at} check\`; a voiceless spot is cut to a beat grid instead: \`scenedesk timeline ${at} --bpm <n> --duration <s>\``);
  } else {
    const notes = scriptNotes(film.script, { genre: film.settings?.genre });
    const printed = upToDate('review/script.md', [p('review', 'script.md')]);
    const hook = lines.some((l) => (l.marks ?? []).some((m) => m.kind === 'hook'));
    stage('3', 'script', printed, `${lines.length} lines${hook ? ', hook marked' : ', no hook marked'}${notes.length ? `; ${notes.length} craft note(s)` : ''}${printed ? '' : '; not printed since it changed'}`,
      `\`scenedesk script ${at} check\` (weigh its notes), then \`scenedesk script ${at} print\``);
  }
  gateFor('script', 'review/script.md');

  // 4. voice and timeline
  if (voiceless) stage('4', 'voice and timeline', true, `no voice; timeline ${duration.toFixed(1)} s on the beat grid`);
  else {
    const recorded = readJson(p('voice', 'voice.json'), {});
    const voiced = lines.filter((l) => recorded[l.id]).length;
    const timed = Boolean(timeline) && upToDate('timeline.json', [p('timeline.json')]);
    const detail = lines.length
      ? `${voiced}/${lines.length} lines voiced; ${timeline ? `timeline ${duration.toFixed(1)} s${timed ? '' : ', older than the script or the voice'}` : 'no timeline'}`
      : 'nothing to voice yet';
    if (!lines.length || voiced < lines.length) stage('4', 'voice and timeline', false, detail, `\`scenedesk voice plan ${at}\`, then \`scenedesk voice synth ${at} --within-budget\` (or \`--approve <hash>\` once the person says yes)`);
    else stage('4', 'voice and timeline', timed, detail, `\`scenedesk timeline ${at}\``);
  }

  // 5. pictures and clips: optional, for scenery drawn in code needs none
  const pictures = count(readJson(p('art', 'manifest.json'), {}).assets);
  const clips = count(readJson(p('media', 'manifest.json'), {}).clips);
  stage('5', 'pictures and clips', true, pictures || clips ? `${pictures} picture(s), ${clips} clip(s)` : 'none: everything drawn in code', null, { optional: true });
  if (pictures) gateFor('art', 'the pictures');

  // 6. animatic: shots, music, looking at it
  const shots = filesIn(p('shots'), (name) => name.endsWith('.js'));
  // frames looked at: `scenedesk still` (review/stills) or the storyboard's frame of every shot (review/storyboard)
  const stills = filesIn(p('review', 'stills'), (name) => name.endsWith('.png'));
  const boardFrames = filesIn(p('review', 'storyboard'), (name) => name.endsWith('.png'));
  const looked = upToDate('review/stills', stills) || upToDate('review/storyboard', boardFrames);
  const storyboard = upToDate('review/storyboard.md', [p('review', 'storyboard.md')]);
  const cues = count(readJson(p('music', 'cues.json'), []));
  const notesWritten = existsSync(p('review', 'director-notes.md'));
  const sketched = shots.length >= 2 || (duration ?? 0) < 12;
  const animatic = [
    [sketched, `draw the shots in film.js and shots/*.js with the library's presets (docs/technique.md; \`scenedesk library search <words>\`)`],
    [cues > 0, `\`scenedesk music compose ${at}\` (or \`music add\` a licensed track), with its why and meaning in music/cues.json`],
    [looked, `\`scenedesk still ${at} --at ${stillTimes(duration)}\`, and look at every frame`],
    [storyboard, `\`scenedesk storyboard ${at} --stills --contact 2\`, and read the shot list`],
    [notesWritten, 'write review/director-notes.md beat by beat (docs/directing.md § Looking at your own work), and fix what it finds'],
  ];
  const missing = animatic.find(([done]) => !done);
  stage('6', 'animatic', !missing,
    `${plural(shots.length, 'shot file')}; ${stills.length || boardFrames.length ? `${plural(stills.length + boardFrames.length, 'frame')} looked at${looked ? '' : ', older than the shots'}` : 'no frames looked at'}; ${storyboard ? 'storyboard' : 'no storyboard'}; ${cues ? plural(cues, 'music cue') : 'no music'}; ${notesWritten ? "director's notes" : "no director's notes"}`,
    missing?.[1]);
  gateFor('animatic', `\`scenedesk preview ${at}\` with review/storyboard.md beside it`);

  // 7–8. production and the final film: build renders what changed, mixes, masters and runs every check
  const built = mtime(p('out', 'film.mp4'));
  const builtFresh = upToDate('out/film.mp4', [p('out', 'film.mp4')]);
  const statuses = checkStatuses(p('review', 'checks.md'));
  const failed = Object.keys(statuses).filter((k) => statuses[k] === 'fail');
  const warned = Object.keys(statuses).filter((k) => statuses[k] === 'warn');
  stage('8', 'final film', builtFresh, built ? `out/film.mp4${builtFresh ? '' : ', older than what it is made from'}` : 'not built', `\`scenedesk build ${at}\` (renders what changed, mixes, masters, writes subtitles, covers and credits, and runs every check)`);
  stage('7', 'checks', builtFresh && failed.length === 0 && Object.keys(statuses).length > 0,
    Object.keys(statuses).length ? `${failed.length ? `failed: ${failed.join(', ')}` : 'none failed'}${warned.length ? `; to look at: ${warned.join(', ')}` : ''}` : 'not run',
    failed.length ? `fix what failed (${failed.join(', ')}; review/checks.md, docs/checks.md), then \`scenedesk build ${at}\` again` : `\`scenedesk check ${at}\``);
  gateFor('final', 'the film on a phone');

  // 9. delivery
  const name = film.json.name;
  const delivered = mtime(p('out', `${name}.mp4`));
  const deliveredFresh = fresh(delivered, built) && existsSync(p('out', 'LISTENING.md'));
  stage('9', 'delivery', deliveredFresh, delivered ? `out/${name}.mp4${deliveredFresh ? '' : ', older than out/film.mp4'}` : 'not delivered', `\`scenedesk deliver ${at}\``);

  if (!next) next = `delivered: out/${name}.mp4 and its package. No person has watched or listened to it yet: say so, and point to out/LISTENING.md`;
  stages.sort((a, b) => a.n.localeCompare(b.n));
  return { film: { dir, name, style: film.json.style, genre: film.settings?.genre ?? 'explainer', language: film.json.language }, stages, next, gated };
}
