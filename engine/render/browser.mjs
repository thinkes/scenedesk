// The headless browser: launching it in one raster mode, finding out which mode a machine has, and opening a
// film page in it. This is the only module that loads playwright-core.
//
// The browser is the pinned chromium-headless-shell that `scenedesk setup` put in <library>/.browsers. Playwright
// reads PLAYWRIGHT_BROWSERS_PATH when it first loads, so it is set here, before the import, to the library's
// folder. (A user's own PLAYWRIGHT_BROWSERS_PATH is therefore not used.)
//
// Raster modes (§5, §6.8): `gpu` keeps the WebGL compositor and the 2D layers on the GPU; `software` renders
// WebGL with SwiftShader and keeps 2D layers on the CPU. One film is always rendered in one mode.
import { join } from 'node:path';
import { libRoot } from '../../lib/home.mjs';
import { blockedFor } from './server.mjs';

const CLOCK_SCRIPT = join(import.meta.dirname, '..', 'runtime', 'clock.js');
const SOFTWARE = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i;

const BASE_ARGS = ['--force-color-profile=srgb', '--font-render-hinting=none', '--hide-scrollbars', '--mute-audio'];

let playwright;
async function loadPlaywright() {
  if (!playwright) {
    process.env.PLAYWRIGHT_BROWSERS_PATH = join(libRoot(), '.browsers');
    playwright = await import('playwright-core');
  }
  return playwright;
}

/**
 * Whether a WebGL renderer string names a software rasteriser.
 * @param {string} renderer the UNMASKED_RENDERER_WEBGL string
 * @returns {'gpu' | 'software'}
 */
export function classifyRenderer(renderer) {
  return SOFTWARE.test(String(renderer)) ? 'software' : 'gpu';
}

/**
 * The command-line flags for a raster mode.
 * @param {'gpu' | 'software'} raster
 * @returns {string[]}
 */
export function browserArgs(raster) {
  if (raster === 'software') return [...BASE_ARGS, '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  if (raster !== 'gpu') throw new Error(`unknown raster mode '${raster}'; use gpu or software`);
  const args = [...BASE_ARGS, '--enable-gpu', '--ignore-gpu-blocklist'];
  if (process.platform === 'darwin') args.push('--use-angle=metal');
  return args;
}

// The WebGL2 renderer string of a fresh page, or null when WebGL2 is missing.
async function readRenderer(browser) {
  const page = await browser.newPage();
  try {
    return await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return null;
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      const name = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return String(name);
    });
  } finally {
    await page.close();
  }
}

/**
 * Launch the pinned headless browser in a raster mode and report the WebGL renderer it got.
 * @param {'gpu' | 'software'} raster
 * @returns {Promise<{ browser: import('playwright-core').Browser, renderer: string }>}
 */
export async function launchBrowser(raster) {
  const { chromium } = await loadPlaywright();
  let browser;
  try {
    // Our commands handle Ctrl-C themselves and close their browsers; Playwright still kills them on exit.
    browser = await chromium.launch({ headless: true, args: browserArgs(raster), handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false });
  } catch (err) {
    if (/Executable doesn't exist|browserType\.launch: .*not found/i.test(err.message)) {
      throw new Error('the headless browser is not installed; run `node cli/scenedesk.mjs setup --yes`', { cause: err });
    }
    throw err;
  }
  const renderer = await readRenderer(browser);
  if (renderer === null) {
    await browser.close();
    throw new Error(`WebGL2 is not available in ${raster} mode; run \`node cli/scenedesk.mjs doctor\``);
  }
  return { browser, renderer };
}

/**
 * Find out which raster mode this machine has: launch with the GPU flags and read the renderer. A software
 * rasteriser there means the machine has no usable GPU.
 * @returns {Promise<{ raster: 'gpu' | 'software', renderer: string }>}
 */
export async function detectRaster() {
  const { browser, renderer } = await launchBrowser('gpu');
  await browser.close();
  return { raster: classifyRenderer(renderer), renderer };
}

/**
 * Open a film page: a viewport of the film's size at device scale 1, the virtual clock injected before any of
 * the page's scripts, and every request to another origin aborted and added to the server's `blocked` list.
 * The page is not navigated; call page.goto(url) after this.
 * @param {import('playwright-core').Browser} browser
 * @param {{ url: string, size: { w: number, h: number } | [number, number], raster: 'gpu' | 'software', seed: number }} options
 * @returns {Promise<import('playwright-core').Page>}
 */
export async function newFilmPage(browser, { url, size, raster, seed }) {
  const [width, height] = Array.isArray(size) ? size : [size.w, size.h];
  const origin = new URL(url).origin;
  const blocked = blockedFor(origin);
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  // closing the page closes the context made for it
  page.once('close', () => context.close().catch(() => {}));
  await page.addInitScript(({ raster: r, seed: s }) => {
    window.__scenedeskConfig = Object.freeze({ raster: r, seed: s });
  }, { raster, seed: seed >>> 0 });
  await page.addInitScript({ path: CLOCK_SCRIPT });
  await page.route('**/*', (route) => {
    const target = route.request().url();
    let targetOrigin;
    try {
      targetOrigin = new URL(target).origin;
    } catch {
      targetOrigin = 'null';
    }
    if (targetOrigin === origin) return route.continue();
    blocked?.push(target);
    return route.abort('blockedbyclient');
  });
  return page;
}

/**
 * Wait until the film page has called defineFilm (window.film with its `ready` promise). Polled from Node,
 * not with page.waitForFunction: the page's virtual clock holds requestAnimationFrame, which Playwright's
 * polling uses, so a film.js that awaits anything before defineFilm would never be seen.
 * @param {import('playwright-core').Page} page
 * @param {{ timeout?: number }} [options]
 */
export async function waitForFilm(page, { timeout = 60000 } = {}) {
  const until = Date.now() + timeout;
  for (;;) {
    if (await page.evaluate(() => Boolean(window.film && typeof window.film.ready?.then === 'function'))) return;
    if (Date.now() > until) throw new Error(`page.waitForFunction: Timeout ${timeout}ms exceeded.`);
    await new Promise((r) => setTimeout(r, 40));
  }
}
