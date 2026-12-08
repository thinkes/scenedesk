// The storyboard (分镜表): the film's shots as a person reads them at the animatic gate and again before
// delivery, one section per shot: its time, the narration it covers, its size and angle, the camera, light,
// weather and time keys with their reasons, the transition into it, the sound and music under it, and the words
// on screen. It is built from what the film page says about itself (`film.shots`, `film.keys`, `film.events`),
// so it can never disagree with the render. Pure functions here; the command (cli/commands/storyboard.mjs)
// gathers the page facts.
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const r2 = (x) => Math.round(x * 100) / 100;
export const mmss = (t) => `${String(Math.floor(Math.max(0, t) / 60)).padStart(2, '0')}:${(Math.max(0, t) % 60).toFixed(1).padStart(4, '0')}`;
const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');
const readJson = (file, fallback) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : fallback);

/** The reasons (`why`) in a list of keys, each once, in order, with the time it first applies. */
function reasons(keys) {
  const seen = new Set();
  const out = [];
  for (const k of keys ?? []) {
    if (!k.why || seen.has(k.why)) continue;
    seen.add(k.why);
    out.push({ t: r2(k.t ?? 0), why: k.why });
  }
  return out;
}

/** A camera move in words: what changed between the first and last key, or "holds". */
function describeCamera(keys) {
  if (!keys?.length) return 'holds';
  const first = keys[0];
  const last = keys.at(-1);
  const parts = [];
  const dx = (last.x ?? 0) - (first.x ?? 0);
  const dy = (last.y ?? 0) - (first.y ?? 0);
  const dp = (last.push ?? 0) - (first.push ?? 0);
  if (Math.abs(dx) > 1) parts.push(`pans ${dx > 0 ? 'right' : 'left'} ${Math.round(Math.abs(dx))} px`);
  if (Math.abs(dy) > 1) parts.push(`tilts ${dy > 0 ? 'down' : 'up'} ${Math.round(Math.abs(dy))} px`);
  if (Math.abs(dp) > 0.004) parts.push(`${dp > 0 ? 'pushes in' : 'pulls out'} ${Math.round(Math.abs(dp) * 100)}%`);
  const f0 = first.focus;
  const f1 = last.focus;
  if (typeof f0 === 'number' && typeof f1 === 'number' && Math.abs(f1 - f0) > 0.05) parts.push(`racks focus ${r2(f0)} → ${r2(f1)}`);
  return parts.length ? parts.join(', ') : 'holds';
}

/** How a time key list reads: "freeze at 12.3 s", "slow ×0.25", "time-lapse ×8". */
function describeTime(keys) {
  const out = [];
  for (const k of keys ?? []) {
    if (k.rate === 0) out.push(`freeze at ${r2(k.t)} s`);
    else if (k.rate != null && k.rate < 1) out.push(`slow ×${k.rate} from ${r2(k.t)} s`);
    else if (k.rate != null && k.rate > 1) out.push(`fast ×${k.rate} from ${r2(k.t)} s`);
  }
  return out;
}

/**
 * The rows of the storyboard.
 * @param {{ shots: object[], keys: Record<string, object>, events?: object[], timeline: object, script?: object, music?: object[] }} facts
 * @returns {{ rows: object[], summary: object }}
 */
export function storyboardRows({ shots, keys = {}, events = [], timeline, script, music = [] }) {
  const lines = timeline.lines ?? [];
  const scriptLines = new Map((script?.lines ?? []).map((l) => [l.id, l]));
  const chapters = timeline.chapters ?? [];
  const rows = shots.map((shot, i) => {
    const k = keys[shot.id] ?? {};
    const mid = (shot.start + shot.end) / 2;
    // a line belongs to the shot it starts in; a line that runs across shots is named in each, marked as continuing
    const here = lines.filter((l) => l.start < shot.end - 1e-6 && l.end > shot.start + 1e-6);
    const narration = here.map((l) => ({ id: l.id, text: l.text, continues: l.start < shot.start - 1e-6 }));
    const screen = here.filter((l) => l.start >= shot.start - 1e-6).flatMap((l) => scriptLines.get(l.id)?.screen ?? []);
    const chapter = chapters.find((c) => mid >= c.start && mid < c.end) ?? chapters.findLast?.((c) => c.start <= mid) ?? null;
    const sound = {};
    for (const e of events) if (e.t >= shot.start - 1e-6 && e.t < shot.end - 1e-6) sound[e.type] = (sound[e.type] ?? 0) + 1;
    const cues = music.filter((c) => (c.t0 ?? 0) < shot.end && (c.t1 ?? Infinity) > shot.start).map((c) => c.id);
    return {
      n: i + 1,
      id: shot.id,
      start: r2(shot.start),
      end: r2(shot.end),
      duration: r2(shot.end - shot.start),
      chapter: chapter ? { id: chapter.id, title: chapter.title ?? chapter.id } : null,
      scene: shot.scene ?? null,
      size: shot.size,
      angle: shot.angle,
      narration,
      screen,
      camera: { move: describeCamera(k.camera), why: reasons(k.camera) },
      light: { changes: (k.light ?? []).length > 1 ? 'changes' : 'steady', why: reasons(k.light) },
      time: { notes: describeTime(k.time), why: reasons(k.time) },
      weather: (k.atmosphere ?? []).map((a) => ({ kind: a.kind, why: reasons(a.keys)[0]?.why ?? null })),
      transition: shot.transition ?? null,
      cut: shot.cut ?? null,
      sound,
      music: cues,
    };
  });
  const total = rows.at(-1)?.end ?? 0;
  const count = (f) => rows.reduce((m, r) => ({ ...m, [f(r)]: (m[f(r)] ?? 0) + 1 }), {});
  const durations = rows.map((r) => r.duration).sort((a, b) => a - b);
  const summary = {
    shots: rows.length,
    duration: r2(total),
    meanShot: rows.length ? r2(total / rows.length) : 0,
    shortest: durations[0] ?? 0,
    longest: durations.at(-1) ?? 0,
    sizes: count((r) => r.size),
    angles: count((r) => r.angle),
    transitions: rows.filter((r) => r.transition).length,
    transitionsPerMinute: total ? r2((rows.filter((r) => r.transition).length / total) * 60) : 0,
    unnarrated: rows.filter((r) => r.narration.length === 0).map((r) => r.id),
    unreasoned: rows.filter((r) => r.camera.move !== 'holds' && r.camera.why.length === 0).map((r) => r.id),
  };
  return { rows, summary };
}

/** The storyboard as Markdown. `stills` maps a shot id to the picture file's path, relative to the document. */
export function storyboardMarkdown({ title }, { rows, summary }, { stills = {}, contactSheet } = {}) {
  const out = [`# Storyboard: ${title ?? 'Untitled'}`, ''];
  if (contactSheet) out.push(`![Contact sheet](${contactSheet})`, '');
  out.push(
    `${summary.shots} shots in ${mmss(summary.duration)}: on average ${summary.meanShot} s a shot (shortest ${summary.shortest} s, longest ${summary.longest} s); ` +
      `${summary.transitions} transition(s), ${summary.transitionsPerMinute} a minute.`,
    `Sizes: ${Object.entries(summary.sizes).map(([k, v]) => `${k} ${v}`).join(', ')}. Angles: ${Object.entries(summary.angles).map(([k, v]) => `${k} ${v}`).join(', ')}.`,
    '',
    '| # | shot | time | s | size / angle | camera | transition in |',
    '|---|---|---|---|---|---|---|',
  );
  for (const r of rows) {
    const tr = r.transition ? `${r.transition.kind} (${r.transition.means})` : r.cut ? `cut (${r.cut.means})` : 'cut';
    out.push(`| ${r.n} | ${r.id} | ${mmss(r.start)} | ${r.duration} | ${r.size} / ${r.angle} | ${cell(r.camera.move)} | ${cell(tr)} |`);
  }
  out.push('');
  if (summary.unnarrated.length) out.push(`> Shots with no narration under them: ${summary.unnarrated.join(', ')}. Fine for a pillow shot; ask whether each is meant.`, '');
  if (summary.unreasoned.length) out.push(`> Camera moves with no reason given: ${summary.unreasoned.join(', ')}.`, '');
  let chapter;
  for (const r of rows) {
    if (r.chapter && r.chapter.id !== chapter) {
      chapter = r.chapter.id;
      out.push(`## ${r.chapter.title}`, '');
    }
    out.push(`### ${r.n}. ${r.id} · ${mmss(r.start)}–${mmss(r.end)} (${r.duration} s) · ${r.size}, ${r.angle}${r.scene ? ` · ${r.scene}` : ''}`, '');
    if (stills[r.id]) out.push(`![${r.id}](${stills[r.id]})`, '');
    if (r.narration.length) for (const l of r.narration) out.push(`- **${l.id}**${l.continues ? ' (continues)' : ''} ${l.text}`);
    else out.push('- *no narration*');
    for (const s of r.screen) out.push(`- on screen: ${s}`);
    out.push(`- camera ${r.camera.move}${r.camera.why.map((w) => `; ${w.why}`).join('')}`);
    if (r.light.why.length) out.push(`- light: ${r.light.why.map((w) => w.why).join('; ')}`);
    for (const t of r.time.notes) out.push(`- time: ${t}${r.time.why[0] ? ` (${r.time.why[0].why})` : ''}`);
    for (const w of r.weather) out.push(`- weather: ${w.kind}${w.why ? ` (${w.why})` : ''}`);
    if (r.transition) out.push(`- transition in: ${r.transition.kind}, ${r.transition.dur} s, means ${r.transition.means}: ${r.transition.why}`);
    else if (r.cut) out.push(`- cut in, means ${r.cut.means}: ${r.cut.why}`);
    const sounds = Object.entries(r.sound).map(([k, v]) => `${k}${v > 1 ? ` ×${v}` : ''}`);
    if (sounds.length) out.push(`- sound: ${sounds.join(', ')}`);
    if (r.music.length) out.push(`- music: ${r.music.join(', ')}`);
    out.push('');
  }
  return out.join('\n');
}

/** Gather the page's facts for a storyboard. Runs inside the page. */
export const pageStoryboardFacts = () => {
  const f = window.film;
  const keys = {};
  for (const s of f.shots) keys[s.id] = f.keys(s.id);
  return { shots: f.shots, keys, events: f.events(), duration: f.duration };
};

/** Read a film's music cues as time ranges, when they have been resolved against the timeline. */
export function musicRanges(film, resolve) {
  const cues = readJson(join(film.dir, 'music', 'cues.json'), []);
  return cues.map((c) => ({ id: c.id, t0: resolve(c.from ?? c.at ?? 0), t1: resolve(c.to ?? 'film.end') }));
}

/** Write review/storyboard.md and review/storyboard.json. */
export async function writeStoryboard(film, board, { stills = {}, contactSheet } = {}) {
  const dir = join(film.dir, 'review');
  await mkdir(dir, { recursive: true });
  const md = join(dir, 'storyboard.md');
  await writeFile(md, `${storyboardMarkdown({ title: film.json.title }, board, { stills, contactSheet })}\n`);
  await writeFile(join(dir, 'storyboard.json'), `${JSON.stringify(board, null, 1)}\n`);
  return md;
}
