// Helpers for tests that open pages in the headless browser. Browser tests run in software raster mode, so they
// pass on any machine (CI has no GPU). One browser is shared per test file and closed when the file ends.
import { after } from 'node:test';
import { cpSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { launchBrowser, newFilmPage, waitForFilm } from '../../engine/render/browser.mjs';
import { filmServer } from '../../engine/render/page-settings.mjs';
import { startServer } from '../../engine/render/server.mjs';
import { tmpDir } from './index.mjs';

export const REPO = resolve(import.meta.dirname, '../..');
export const FIXTURES = join(REPO, 'tests', 'fixtures');

let shared;
const open = new Set();

// Registered when this module loads, at the top level of the test file, so it runs once the whole file is done
// (registered inside a running test it would belong to that test and close the browser too early).
after(async () => {
  for (const item of open) await item.close().catch(() => {});
  if (shared) await (await shared).browser.close();
});

/** The browser shared by one test file, in software mode. */
export async function sharedBrowser() {
  shared ??= launchBrowser('software');
  return shared;
}

/** A fixture film copied into a fresh folder (whose name may hold CJK and spaces). */
export function copyFixture(name, into = tmpDir(name)) {
  mkdirSync(into, { recursive: true });
  cpSync(join(FIXTURES, 'films', name), into, { recursive: true });
  return into;
}

/** The path of a fixture film, used in place. */
export const fixturePath = (name) => join(FIXTURES, 'films', name);

/**
 * Open a static fixture page from tests/fixtures/pages/<name>/ and wait for it to load.
 * @returns {Promise<{ page, blocked: string[], close: () => Promise<void> }>}
 */
export async function openFixture(name, { raster = 'software' } = {}) {
  const { browser } = await sharedBrowser();
  const server = await startServer({ filmDir: join(FIXTURES, 'pages', name) });
  const page = await newFilmPage(browser, { url: server.url, size: { w: 320, h: 180 }, raster, seed: 1 });
  await page.goto(`${server.url}/index.html`);
  await page.waitForFunction(() => window.__done === true, null, { timeout: 10000 }).catch(() => {});
  const item = {
    page,
    blocked: server.blocked,
    server,
    close: async () => {
      open.delete(item);
      await page.close().catch(() => {});
      await server.close();
    },
  };
  open.add(item);
  return item;
}

/**
 * Open a film folder in the browser and wait for film.ready. `query` is added to the page URL (fixtures read
 * a `variant` from it). With `expectError`, resolves to the ready error's message instead.
 */
export async function openFilm(dir, { raster = 'software', seed, query = '', expectError = false, size } = {}) {
  const { browser } = await sharedBrowser();
  const server = await filmServer(dir);
  const settings = await (await fetch(`${server.url}/@settings`)).json().catch(() => ({}));
  const filmSize = size ?? settings.size ?? { w: 1920, h: 1080 };
  const page = await newFilmPage(browser, { url: server.url, size: filmSize, raster, seed: seed ?? settings.seed ?? 1 });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(`${server.url}/index.html${query}`);
  await waitForFilm(page, { timeout: 20000 });
  const outcome = await page.evaluate(async () => {
    try {
      await window.film.ready;
      return { ok: true };
    } catch (err) {
      return { ok: false, message: String(err?.message ?? err) };
    }
  });
  const item = {
    page,
    server,
    errors,
    close: async () => {
      open.delete(item);
      await page.close().catch(() => {});
      await server.close();
    },
  };
  open.add(item);
  if (expectError) {
    await item.close();
    if (outcome.ok) throw new Error('film.ready resolved, but an error was expected');
    return outcome.message;
  }
  if (!outcome.ok) {
    await item.close();
    throw new Error(`film.ready failed: ${outcome.message}`);
  }
  return item;
}

/** Fetch a URL's text. */
export const text = async (url) => (await fetch(url)).text();
