// The pre-render checks (§6.8): the film must load cleanly, become ready in time, draw its first frame, draw
// the same pixels for the same time (twice, and in a second browser), stay off the network, load every font,
// have every drawn character in its font, keep its WebGL contexts, and never call Math.random while rendering.
import { join } from 'node:path';
import { loadFilm } from '../../lib/film.mjs';
import { glyphCheck } from '../../lib/fonts.mjs';
import { sha256 } from '../../lib/hash.mjs';
import { launchBrowser, newFilmPage, waitForFilm } from './browser.mjs';
import { filmServer } from './page-settings.mjs';

const FONT = /\.(ttf|otf|woff2?)(\?|$)/i;

// Mean and spread of the luma of what the film's canvas shows, at 64 × 36.
const FRAME_STATS = () => {
  const canvases = [...document.querySelectorAll('canvas')].filter((c) => c.isConnected && c.width > 0);
  const top = canvases.sort((a, b) => b.width * b.height - a.width * a.height)[0];
  if (!top) return { mean: 0, std: 0, none: true };
  const probe = document.createElement('canvas');
  probe.width = 64;
  probe.height = 36;
  const ctx = probe.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(top, 0, 0, 64, 36);
  const { data } = ctx.getImageData(0, 0, 64, 36);
  let sum = 0;
  let sq = 0;
  const n = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    const y = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    sum += y;
    sq += y * y;
  }
  const mean = sum / n;
  return { mean, std: Math.sqrt(Math.max(0, sq / n - mean * mean)) };
};

async function openPage(browser, server, settings, raster) {
  const page = await newFilmPage(browser, { url: server.url, size: settings.size, raster, seed: settings.seed });
  const log = { pageErrors: [], consoleErrors: [], failed: [], fontFailures: [] };
  const local = (url) => url.startsWith(server.url);
  page.on('pageerror', (err) => log.pageErrors.push(err.message));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    // a font that failed to load is the fonts check's to report, not the load check's
    const where = m.location()?.url ?? '';
    if (FONT.test(where)) log.fontFailures.push(`${where.replace(server.url, '')}: ${m.text()}`);
    else if (/ERR_BLOCKED_BY_CLIENT/.test(m.text())) return; // a request we blocked: the network check reports it
    else log.consoleErrors.push(m.text());
  });
  page.on('response', (r) => {
    if (!local(r.url()) || r.status() < 400) return;
    (FONT.test(r.url()) ? log.fontFailures : log.failed).push(`${r.status()} ${r.url().slice(server.url.length)}`);
  });
  page.on('requestfailed', (r) => {
    if (!local(r.url())) return;
    (FONT.test(r.url()) ? log.fontFailures : log.failed).push(`${r.failure()?.errorText ?? 'failed'} ${r.url().slice(server.url.length)}`);
  });
  await page.goto(`${server.url}/index.html`);
  return { page, log };
}

async function waitReady(page, timeoutMs) {
  try {
    await waitForFilm(page, { timeout: timeoutMs });
  } catch {
    return { ok: false, message: 'the page never called defineFilm()' };
  }
  return page.evaluate(async (ms) => {
    let timer;
    const late = new Promise((resolve) => {
      timer = setTimeout(() => resolve({ ok: false, message: `film.ready did not resolve within ${ms / 1000} s` }), ms);
    });
    try {
      return await Promise.race([window.film.ready.then(() => ({ ok: true })), late]);
    } catch (err) {
      return { ok: false, message: String(err?.message ?? err) };
    } finally {
      clearTimeout(timer);
    }
  }, timeoutMs);
}

const pngAt = async (page, t) => {
  await page.evaluate((s) => {
    window.__scenedesk.setTime(s * 1000);
    window.film.render(s);
  }, t);
  return sha256(await page.screenshot({ type: 'png' }));
};

/**
 * Run the pre-render checks.
 * @param {string} filmDir
 * @param {{ raster?: 'gpu' | 'software', readyTimeoutMs?: number }} [options]
 * @returns {Promise<import('../../lib/checks.mjs').CheckResult>}
 */
export async function prerenderChecks(filmDir, { raster = 'software', readyTimeoutMs = 60000 } = {}) {
  const film = loadFilm(filmDir);
  const server = await filmServer(film.dir);
  const items = [];
  const add = (check, ok, detail, extra = {}) => items.push({ check, ok, detail, ...extra });
  const browsers = [];
  try {
    const settings = await (await fetch(`${server.url}/@settings`)).json();
    const a = await launchBrowser(raster);
    browsers.push(a.browser);
    const { page, log } = await openPage(a.browser, server, settings, raster);
    const ready = await waitReady(page, readyTimeoutMs);
    add('ready', ready.ok, ready.ok ? 'film.ready resolved' : ready.message);

    const later = ['first-frame', 'repeatable', 'workers', 'fonts', 'glyphs', 'webgl', 'random'];
    if (!ready.ok) {
      for (const check of later) add(check, true, 'not run: the film did not become ready', { skipped: true });
    } else {
      const info = await page.evaluate(() => ({ duration: film.duration, fps: film.fps, shots: film.shots.map((s) => [s.start, s.end]) }));
      const frames = Math.round(info.duration * info.fps);
      const last = (frames - 1) / info.fps;
      const spread = info.shots.filter((_, i, all) => all.length <= 6 || i % Math.ceil(all.length / 6) === 0).slice(0, 6);
      const samples = [0, ...spread.map(([s, e]) => Math.round(((s + e) / 2) * info.fps) / info.fps), last];

      // frame 0, as ready drew it
      const stats = await page.evaluate(FRAME_STATS);
      const allowBlank = Boolean(film.json.checks?.render?.allowBlankFirstFrame);
      add('first-frame', allowBlank || stats.std > 0.5, stats.none ? 'no canvas is shown' : `frame 0 luma spread ${stats.std.toFixed(2)} (mean ${stats.mean.toFixed(1)})${allowBlank ? '; a blank first frame is allowed' : ''}`);

      // the same t gives the same pixels
      const tA = samples[Math.min(1, samples.length - 1)];
      const tB = samples[Math.min(2, samples.length - 1)] === tA ? last : samples[Math.min(2, samples.length - 1)];
      const h1 = await pngAt(page, tA);
      await pngAt(page, tB);
      const h2 = await pngAt(page, tA);
      add('repeatable', h1 === h2, h1 === h2 ? `t=${tA.toFixed(3)} drew the same pixels twice` : `t=${tA.toFixed(3)} drew different pixels after t=${tB.toFixed(3)}: something in render() depends on what was drawn before`);

      // texts at the sample times and every half second, for the glyph check
      const texts = [];
      for (let t = 0; t < info.duration; t += 0.5) texts.push(...(await page.evaluate((s) => film.texts(s), t)));
      for (const t of samples) texts.push(...(await page.evaluate((s) => film.texts(s), t)));
      for (const t of samples) await pngAt(page, t);

      // a second browser
      const b = await launchBrowser(raster);
      browsers.push(b.browser);
      const second = await openPage(b.browser, server, settings, raster);
      const readyB = await waitReady(second.page, readyTimeoutMs);
      const h3 = readyB.ok ? await pngAt(second.page, tA) : null;
      add('workers', h3 === h1, h3 === h1 ? 'a second browser drew the same pixels' : readyB.ok ? `a second browser drew different pixels at t=${tA.toFixed(3)}` : `a second browser could not load the film: ${readyB.message}`);

      const fonts = await page.evaluate(() => [...document.fonts].map((f) => ({ family: f.family.replace(/^"|"$/g, ''), status: f.status })));
      const broken = fonts.filter((f) => f.status === 'error' || f.status === 'unloaded');
      const fontProblems = [...broken.map((f) => `${f.family}: ${f.status}`), ...log.fontFailures];
      add('fonts', fontProblems.length === 0, fontProblems.length === 0 ? `${fonts.length} font face(s) loaded` : `fonts that did not load: ${fontProblems.join('; ')}`);

      const glyphs = await glyphCheck(texts, { subsetDir: join(film.dir, 'fonts') });
      add('glyphs', glyphs.status === 'pass', glyphs.summary, { texts: glyphs.items });

      const state = await page.evaluate(() => ({ lost: window.__scenedesk.lostContexts, random: window.__scenedesk.randomInRender, stack: window.__scenedesk.randomStack }));
      add('webgl', state.lost === 0, state.lost === 0 ? 'no WebGL context was lost' : `${state.lost} WebGL context(s) lost`);
      add('random', state.random === 0, state.random === 0 ? 'render() never called Math.random' : `render() called Math.random ${state.random} time(s); use the kit's keyed random (f.rand) instead. First call: ${String(state.stack).split('\n').slice(0, 4).join(' | ')}`);
    }

    const loadProblems = [...log.pageErrors.map((e) => `page error: ${e}`), ...log.consoleErrors.map((e) => `console error: ${e}`), ...log.failed.map((e) => `request failed: ${e}`)];
    items.unshift({ check: 'load', ok: loadProblems.length === 0, detail: loadProblems.length === 0 ? 'no page errors, console errors or failed requests' : loadProblems.join('; ') });
    add('network', server.blocked.length === 0, server.blocked.length === 0 ? 'nothing went outside the local server' : `blocked requests: ${[...new Set(server.blocked)].join(', ')}`);
  } finally {
    await Promise.all(browsers.map((b) => b.close().catch(() => {})));
    await server.close();
  }
  const failed = items.filter((i) => !i.ok);
  return {
    name: 'render',
    status: failed.length > 0 ? 'fail' : 'pass',
    summary: failed.length > 0 ? `failed: ${failed.map((i) => `${i.check} (${i.detail})`).join('; ')}` : `all ${items.length} pre-render checks pass (${raster})`,
    items,
  };
}
