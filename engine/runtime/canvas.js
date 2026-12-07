// The canvas factory. Style engines get every canvas from here, so the raster mode decides where 2D layers
// live: on the CPU in software mode (willReadFrequently), where uploading them to WebGL is a copy rather than
// a read-back from an emulated GPU (§5). Every WebGL canvas reports a lost context to __scenedesk.lostContexts,
// which the pre-render checks read.

/**
 * A canvas and its context.
 * @param {number} width
 * @param {number} height
 * @param {'2d' | 'webgl2' | 'webgl'} [kind]
 * @param {object} [attrs] context attributes
 * @returns {{ canvas: HTMLCanvasElement, ctx: any }}
 */
export function makeCanvas(width, height, kind = '2d', attrs = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const fk = globalThis.__scenedesk;
  if (kind === '2d') {
    const ctx = canvas.getContext('2d', { willReadFrequently: fk?.raster === 'software', ...attrs });
    return { canvas, ctx };
  }
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    if (fk) fk.lostContexts++;
  });
  const ctx = canvas.getContext(kind, { preserveDrawingBuffer: true, premultipliedAlpha: false, antialias: false, ...attrs });
  if (!ctx) throw new Error(`${kind} is not available in this browser; run \`node cli/scenedesk.mjs doctor\``);
  return { canvas, ctx };
}
