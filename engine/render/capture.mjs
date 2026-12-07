// Capture: draw a frame in the page and take it as a JPEG (q95), through the DevTools protocol directly, which
// skips the waiting a full page screenshot does (§6.8).

const abortError = () => Object.assign(new Error('the render was stopped'), { name: 'AbortError' });

/**
 * A capturer bound to one page.
 * @param {import('playwright-core').Page} page
 */
export async function frameCapturer(page, { quality = 95 } = {}) {
  const cdp = await page.context().newCDPSession(page);
  return {
    /** Render film time t and return the frame as JPEG bytes. */
    async capture(t) {
      await page.evaluate((s) => {
        window.__scenedesk.setTime(s * 1000);
        window.film.render(s);
      }, t);
      const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality, captureBeyondViewport: false });
      return Buffer.from(data, 'base64');
    },
    detach: () => cdp.detach().catch(() => {}),
  };
}

/**
 * Render the frames [from, to) at fps and hand each JPEG to onFrame, in order.
 * @param {import('playwright-core').Page} page
 * @param {{ from: number, to: number, fps: number, onFrame: (jpeg: Buffer, frame: number) => unknown, signal?: AbortSignal }} options
 */
export async function renderRange(page, { from, to, fps, onFrame, signal }) {
  const capturer = await frameCapturer(page);
  try {
    for (let frame = from; frame < to; frame++) {
      if (signal?.aborted) throw abortError();
      await onFrame(await capturer.capture(frame / fps), frame);
    }
  } finally {
    await capturer.detach();
  }
}
