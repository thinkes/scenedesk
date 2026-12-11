// Build a film's storyboard from its page: the glue between the page's facts and lib/storyboard.mjs.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { resolveAnchor } from '../runtime/anchors.js';
import { madeSources, recordMade } from '../../lib/made.mjs';
import { musicRanges, pageStoryboardFacts, storyboardRows, writeStoryboard } from '../../lib/storyboard.mjs';
import { withFilmPage } from './open.mjs';

/**
 * Sample times for a contact sheet: an even grid every `step` seconds plus 50 ms before and after every cut.
 * @param {number} duration
 * @param {{ id: string, start: number, end: number }[]} shots
 * @param {number} step
 * @returns {{ t: number, tag: string }[]}
 */
export function contactTimes(duration, shots, step) {
  const maxT = Math.max(0, duration - 0.04);
  const raw = [];
  for (let t = 0; t < duration - 1e-6; t += step) {
    raw.push({ t: Math.min(maxT, Math.round(t * 1000) / 1000), tag: '' });
  }
  for (const s of (shots ?? []).slice(1)) {
    raw.push({ t: Math.max(0, Math.round((s.start - 0.05) * 1000) / 1000), tag: 'cut-' });
    raw.push({ t: Math.min(maxT, Math.round((s.start + 0.05) * 1000) / 1000), tag: 'cut+' });
  }
  raw.sort((a, b) => a.t - b.t || (a.tag ? -1 : 1));
  const out = [];
  for (const item of raw) {
    const prev = out.at(-1);
    if (prev && Math.abs(item.t - prev.t) < 0.03) {
      if (!prev.tag && item.tag) prev.tag = item.tag;
      continue;
    }
    const shot = (shots ?? []).find((s) => item.t >= s.start - 1e-6 && item.t < s.end - 1e-6) ?? shots?.at(-1);
    out.push({ t: item.t, shot: shot?.id ?? '', tag: item.tag });
  }
  return out;
}

/**
 * Write review/storyboard.md and review/storyboard.json for a loaded film; with `stills`, a frame from the middle of
 * every shot too (review/storyboard/<shot>.png); with `contact` (seconds), a tiled contact sheet (review/contact-sheet.png).
 * @returns {Promise<{ file: string, board: { rows: object[], summary: object }, contactFile?: string, contactFrames?: number }>}
 */
export async function makeStoryboard(film, { stills = false, contact, raster } = {}) {
  if (!film.timeline) throw new Error('the film has no timeline yet: run `scenedesk timeline` first');
  const pictures = {};
  let contactFile;
  let contactFrames = 0;
  const facts = await withFilmPage(film.dir, async (page) => {
    const got = await page.evaluate(pageStoryboardFacts);
    if (stills) {
      await mkdir(join(film.dir, 'review', 'storyboard'), { recursive: true });
      for (const s of got.shots) {
        await page.evaluate((time) => {
          window.__scenedesk.setTime(time * 1000);
          window.film.render(time);
        }, (s.start + s.end) / 2);
        await page.screenshot({ path: join(film.dir, 'review', 'storyboard', `${s.id}.png`), type: 'png' });
        pictures[s.id] = `storyboard/${s.id}.png`;
      }
    }
    if (typeof contact === 'number' && contact > 0) {
      const samples = contactTimes(got.duration, got.shots, contact);
      contactFrames = samples.length;
      if (samples.length > 0) {
        const dataUrl = await page.evaluate((list) => {
          const src = document.querySelector('canvas');
          if (!src) throw new Error('no canvas on film page for contact sheet');
          const cols = Math.min(4, list.length);
          const rows = Math.ceil(list.length / cols);
          const cw = 360;
          const ch = Math.max(120, Math.round((cw * src.height) / Math.max(1, src.width)));
          const labelH = 26;
          const pad = 12;
          const out = document.createElement('canvas');
          out.width = cols * (cw + pad) + pad;
          out.height = rows * (ch + labelH + pad) + pad;
          const ctx = out.getContext('2d');
          ctx.fillStyle = '#14161a';
          ctx.fillRect(0, 0, out.width, out.height);
          ctx.font = '13px monospace';
          ctx.textBaseline = 'middle';
          list.forEach((item, idx) => {
            window.__scenedesk.setTime(item.t * 1000);
            window.film.render(item.t);
            const col = idx % cols;
            const row = Math.floor(idx / cols);
            const x = pad + col * (cw + pad);
            const y = pad + row * (ch + labelH + pad);
            ctx.drawImage(src, 0, 0, src.width, src.height, x, y, cw, ch);
            ctx.fillStyle = '#20242b';
            ctx.fillRect(x, y + ch, cw, labelH);
            ctx.fillStyle = item.tag ? '#f2c14e' : '#e4e7ec';
            const caption = `${item.t.toFixed(2)}s  ${item.shot}${item.tag ? ` [${item.tag}]` : ''}`;
            ctx.fillText(caption, x + 8, y + ch + labelH / 2);
          });
          return out.toDataURL('image/png');
        }, samples);
        await mkdir(join(film.dir, 'review'), { recursive: true });
        contactFile = join(film.dir, 'review', 'contact-sheet.png');
        await writeFile(contactFile, Buffer.from(dataUrl.slice('data:image/png;base64,'.length), 'base64'));
      }
    }
    return got;
  }, { raster });
  const music = musicRanges(film, (spec) => (typeof spec === 'number' ? spec : resolveAnchor(spec, film.timeline)));
  const board = storyboardRows({ ...facts, timeline: film.timeline, script: film.script, music });
  const file = await writeStoryboard(film, board, { stills: pictures, contactSheet: contactFile ? 'contact-sheet.png' : undefined });
  const sources = madeSources(film);
  recordMade(film.dir, 'review/storyboard.md', sources['review/storyboard.md']);
  if (stills) recordMade(film.dir, 'review/storyboard', sources['review/storyboard']);
  return { file, board, ...(contactFile ? { contactFile, contactFrames } : {}) };
}
