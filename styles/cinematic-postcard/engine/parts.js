// Cinematic postcard helpers:
//   matchPlate      full-bleed 35mm photographic plate locked to a shared horizon/arc coordinate with living optical motion
//   horizonScene    painterly procedural twilight/dawn/mirror horizon arc (for starters, gallery and pure-code studies)
//   arcTitle        editorial serif typography curved seamlessly along a convex horizon arc with adaptive polarity
//   horizonWord     serene straight editorial serif wordmark floating in open sky for release frames
//   atmosphereGlow  subtle drifting volumetric mist, sunlight bloom or aperture air over photography
import { fontString } from '../../../engine/runtime/text.js';
import { rngSeeded } from '../../../engine/runtime/random.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const easeOutCubic = (t) => 1 - (1 - clamp01(t)) ** 3;
const lerp = (a, b, k) => a + (b - a) * k;

/** Transform a local bounding box through the context's active transform matrix. */
function transformBox(ctx, x, y, w, h) {
  const m = ctx.getTransform();
  const pts = [
    [x, y],
    [x + w, y],
    [x, y + h],
    [x + w, y + h],
  ].map(([px, py]) => [m.a * px + m.c * py + m.e, m.b * px + m.d * py + m.f]);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  return { x: left, y: top, w: Math.max(...xs) - left, h: Math.max(...ys) - top };
}

/**
 * Full-bleed photographic plate locked to a geometric horizon/arc coordinate.
 * Uses `anchorX`/`anchorY` + `shiftY` (fraction of frame height) to align each plate's curve apex cleanly across cuts.
 */
export function matchPlate(kit, name, o = {}) {
  const { w, h } = kit.size;
  const img = kit.image(name);
  if (!img) throw new Error(`kit.matchPlate: unknown asset '${name}' (check art/manifest.json)`);
  const p = clamp01(o.p ?? 0.5);
  const e = o.ease === 'linear' ? p : easeOutCubic(p);
  const scale = lerp(o.scaleFrom ?? 1.03, o.scaleTo ?? 1.07, e);
  const panX = lerp(o.panXFrom ?? 0, o.panXTo ?? 0, e) * w;
  const panY = lerp(o.panYFrom ?? 0, o.panYTo ?? 0, e) * h;
  const shiftY = (o.shiftY ?? 0) * h;
  const anchorX = o.anchorX ?? 0.5;
  const anchorY = o.anchorY ?? 0.5;
  const z = o.z ?? 1;

  // Log full-frame centered bounding box for eye-trace and framing checks
  const log = globalThis.__scenedesk?.assetLog;
  if (Array.isArray(log)) log.push({ name, z, box: { x: 0, y: 0, w, h } });

  const logging = Array.isArray(globalThis.__scenedesk?.textLog) || Array.isArray(globalThis.__scenedesk?.assetLog);
  if (logging) return { x: 0, y: 0, w, h };

  kit.raw((ctx) => {
    const iw = img.width || w;
    const ih = img.height || h;
    const baseScale = Math.max(w / iw, h / ih) * scale;
    const dw = iw * baseScale;
    const dh = ih * baseScale;
    // Clamp draw rect gently so shiftY/pan never reveals raw canvas edges
    const rawX = w * anchorX - dw * anchorX + panX;
    const rawY = h * anchorY - dh * anchorY + shiftY + panY;
    const dx = Math.min(0, Math.max(w - dw, rawX));
    const dy = Math.min(0, Math.max(h - dh, rawY));
    ctx.globalAlpha = o.alpha ?? 1;
    ctx.drawImage(img, dx, dy, dw, dh);

    // Optional soft atmospheric veil over upper sky only (zero sharp edge, zero card)
    if (o.skyScrim) {
      const { color = '#0c1118', alpha = 0.24, stop = 0.58 } = typeof o.skyScrim === 'object' ? o.skyScrim : { alpha: o.skyScrim };
      const g = ctx.createLinearGradient(0, 0, 0, h * stop);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalAlpha = clamp01(alpha);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h * stop);
      ctx.restore();
    }
    if (o.warmLift) {
      const g = ctx.createRadialGradient(w * 0.5, h * 0.62, 0, w * 0.5, h * 0.62, w * 0.55);
      g.addColorStop(0, `rgba(255, 224, 170, ${clamp01(o.warmLift).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255, 224, 170, 0)');
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }, { z, layer: o.layer ?? 'ink' });

  return { x: 0, y: 0, w, h };
}

/**
 * Painterly procedural atmospheric horizon arc — for starters, gallery previews and pure-code studies.
 * Locks its convex silhouette crest to `arcY` (default 0.62) so it matches photographic match-cuts seamlessly.
 */
export function horizonScene(kit, o = {}) {
  const { w, h } = kit.size;
  const mood = o.mood ?? 'dawn'; // 'dawn' | 'twilight' | 'dune' | 'mirror'
  const arcY = (o.arcY ?? 0.62) * h;
  const radius = o.radius ?? w * 1.45;
  const p = clamp01(o.p ?? 0.5);
  const z = o.z ?? 1;

  const palettes = {
    twilight: { skyTop: '#0d1a2c', skyMid: '#1f3652', skyLow: '#3a4e68', orb: '#f7e5c2', ridge: '#10151d', rim: 'rgba(247, 229, 194, 0.35)' },
    dawn: { skyTop: '#dce6ee', skyMid: '#efe6d8', skyLow: '#f6dec6', orb: '#fff7e8', ridge: '#25313e', rim: 'rgba(255, 245, 224, 0.45)' },
    dune: { skyTop: '#c4d8e2', skyMid: '#e6dfd1', skyLow: '#f0dec2', orb: '#fff4dc', ridge: '#b97b4c', rim: 'rgba(255, 232, 196, 0.5)' },
    mirror: { skyTop: '#c8c4d4', skyMid: '#e8d8dc', skyLow: '#f4e2d6', orb: '#fff9f2', ridge: '#23262e', rim: 'rgba(255, 250, 244, 0.4)' },
  };
  const pal = palettes[mood] ?? palettes.dawn;

  const logging = Array.isArray(globalThis.__scenedesk?.textLog) || Array.isArray(globalThis.__scenedesk?.assetLog);
  if (logging) return;

  kit.raw((ctx) => {
    // Rich multi-stop sky gradient
    const sg = ctx.createLinearGradient(0, 0, 0, h);
    sg.addColorStop(0, pal.skyTop);
    sg.addColorStop(0.45, pal.skyMid);
    sg.addColorStop(0.72, pal.skyLow);
    sg.addColorStop(1, mood === 'mirror' ? pal.skyTop : pal.ridge);
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, w, h);

    // Soft glowing sun / moon orb resting behind the arc crest
    if (o.orb !== false) {
      const ox = w * (o.orbX ?? 0.5);
      const oy = arcY - h * lerp(0.055, 0.08, p);
      const or = h * (o.orbR ?? 0.085);
      const halo = ctx.createRadialGradient(ox, oy, or * 0.3, ox, oy, or * 4.2);
      halo.addColorStop(0, pal.orb);
      halo.addColorStop(0.35, mood === 'twilight' ? 'rgba(247, 229, 194, 0.25)' : 'rgba(255, 244, 220, 0.38)');
      halo.addColorStop(1, 'rgba(255, 244, 220, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = pal.orb;
      ctx.beginPath();
      ctx.arc(ox, oy, or, 0, Math.PI * 2);
      ctx.fill();
    }

    // Convex horizon dome / arch locked to (w/2, arcY + radius)
    const cy = arcY + radius;
    if (mood === 'mirror') {
      // Mirrored serene water below and slender curved footbridge spanning the exact arc
      const wg = ctx.createLinearGradient(0, arcY, 0, h);
      wg.addColorStop(0, pal.skyLow);
      wg.addColorStop(0.55, pal.skyMid);
      wg.addColorStop(1, pal.skyTop);
      ctx.fillStyle = wg;
      ctx.fillRect(0, arcY, w, h - arcY);

      ctx.strokeStyle = pal.ridge;
      ctx.lineWidth = Math.max(8, h * 0.012);
      ctx.beginPath();
      ctx.arc(w / 2, cy, radius, Math.PI * 1.32, Math.PI * 1.68);
      ctx.stroke();

      // Subtle mirror reflection of the arch below
      ctx.save();
      ctx.globalAlpha = 0.26;
      ctx.strokeStyle = pal.ridge;
      ctx.lineWidth = Math.max(7, h * 0.011);
      ctx.beginPath();
      ctx.arc(w / 2, arcY - radius + h * 0.008, radius, Math.PI * 0.32, Math.PI * 0.68);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.fillStyle = pal.ridge;
      ctx.beginPath();
      ctx.arc(w / 2, cy, radius, Math.PI * 1.25, Math.PI * 1.75);
      ctx.lineTo(w + 80, h + 80);
      ctx.lineTo(-80, h + 80);
      ctx.closePath();
      ctx.fill();

      // Delicate backlit atmospheric rim hugging the apex
      ctx.strokeStyle = pal.rim;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(w / 2, cy, radius + 1.5, Math.PI * 1.34, Math.PI * 1.66);
      ctx.stroke();
    }
  }, { z, layer: o.layer ?? 'ink' });
}

/**
 * Editorial serif typography curved gracefully along the shared convex horizon arc.
 * Logs exact screen-space bounding boxes to `__scenedesk.textLog` and honors `__scenedesk.hideTexts`
 * so contrast, reading and glyph checks validate the real curved glyphs natively.
 */
export function arcTitle(kit, o = {}) {
  const { w, h } = kit.size;
  const key = o.key;
  if (!key) throw new Error('kit.arcTitle needs a key');
  const text = String(o.text ?? '');
  if (!text.trim()) return null;

  const polarity = o.polarity ?? 'light'; // 'light' (ivory on dark sky) | 'dark' (ink on bright sky)
  const color = o.color ?? (polarity === 'dark' ? '#151412' : '#f8f5ee');
  const role = o.role ?? 'title';
  const size = o.size ?? h * 0.056;
  const weight = o.weight ?? 400;
  const italic = o.italic ?? false;
  const family = o.family ?? kit.fonts?.[role] ?? kit.fonts?.title ?? 'EB Garamond';
  const cx = o.x ?? w / 2;
  const apexY = o.y ?? h * 0.568;
  const radius = o.radius ?? w * 1.48;
  const tracking = (o.tracking ?? 0.025) * size;
  const p = clamp01(o.p ?? 1);
  const alpha = (o.alpha ?? 1) * Math.min(1, easeOutCubic(p) * 1.25);
  const dy = (1 - easeOutCubic(p)) * size * 0.14;
  const lift = o.lift ?? 0.22; // whisper-soft optical legibility halo (0 = off, never a visible box)
  const z = o.z ?? 1;

  kit.raw((ctx) => {
    const glyphs = [...text];
    const font = fontString(size, family, weight, italic);
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    const widths = glyphs.map((ch) => ctx.measureText(ch).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + Math.max(0, glyphs.length - 1) * tracking;
    const centerY = apexY + dy + radius;

    // Precompute each glyph's arc position and exact local bounding box
    let cursor = -totalW / 2;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const placed = [];
    for (let i = 0; i < glyphs.length; i++) {
      const gw = widths[i];
      const mid = cursor + gw / 2;
      const theta = mid / radius; // radians from straight-up apex (-PI/2)
      const gx = cx + radius * Math.sin(theta);
      const gy = centerY - radius * Math.cos(theta);
      placed.push({ ch: glyphs[i], gx, gy, theta });
      minX = Math.min(minX, gx - gw * 0.65);
      maxX = Math.max(maxX, gx + gw * 0.65);
      minY = Math.min(minY, gy - size * 0.92);
      maxY = Math.max(maxY, gy + size * 0.28);
      cursor += gw + tracking;
    }

    const box = transformBox(ctx, minX, minY, Math.max(1, maxX - minX), Math.max(1, maxY - minY));
    const log = globalThis.__scenedesk?.textLog;
    if (Array.isArray(log)) {
      const m = ctx.getTransform();
      log.push({
        id: key,
        text,
        box,
        role,
        family,
        size: size * Math.hypot(m.a, m.b),
        alpha,
        color,
        align: 'center',
        progress: 1,
      });
    }

    if (alpha <= 0.001 || globalThis.__scenedesk?.hideTexts?.has?.(key)) return;

    // Optional ultra-wide optical contrast lift (soft Gaussian-like gradient, invisible as a shape)
    if (lift > 0.005) {
      const rx = Math.max(totalW * 0.85, size * 3.2);
      const ry = size * 1.45;
      ctx.save();
      ctx.translate(cx, apexY + dy - size * 0.28);
      ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
      const tintRgb = polarity === 'dark' ? '248, 244, 236' : '12, 16, 24';
      g.addColorStop(0, `rgba(${tintRgb}, ${(clamp01(lift) * alpha).toFixed(3)})`);
      g.addColorStop(0.55, `rgba(${tintRgb}, ${(clamp01(lift) * 0.45 * alpha).toFixed(3)})`);
      g.addColorStop(1, `rgba(${tintRgb}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = color;
    for (const g of placed) {
      ctx.save();
      ctx.translate(g.gx, g.gy);
      ctx.rotate(g.theta);
      ctx.fillText(g.ch, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }, { z, layer: o.layer ?? 'ink' });
}

/**
 * Serene straight editorial serif wordmark floating in open sky for the silent release frame.
 */
export function horizonWord(kit, o = {}) {
  const { w, h } = kit.size;
  const key = o.key;
  if (!key) throw new Error('kit.horizonWord needs a key');
  const polarity = o.polarity ?? 'dark';
  const color = o.color ?? (polarity === 'dark' ? '#171614' : '#f8f5ee');
  const size = o.size ?? h * 0.056;
  const x = o.x ?? w / 2;
  const y = o.y ?? h * 0.44;
  const p = clamp01(o.p ?? 1);
  const e = easeOutCubic(p);
  const alpha = (o.alpha ?? 1) * Math.min(1, e * 1.2);
  const dy = (1 - e) * size * 0.16;
  const lift = o.lift ?? 0.16;
  const z = o.z ?? 1;

  if (lift > 0.005 && alpha > 0.01 && !globalThis.__scenedesk?.hideTexts?.has?.(key)) {
    kit.raw((ctx) => {
      const rx = Math.max(size * 4.2, w * 0.18);
      const ry = size * 1.5;
      ctx.save();
      ctx.translate(x, y + dy);
      ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
      const rgb = polarity === 'dark' ? '248, 244, 236' : '12, 16, 24';
      g.addColorStop(0, `rgba(${rgb}, ${(clamp01(lift) * alpha).toFixed(3)})`);
      g.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }, { z, layer: o.layer ?? 'ink' });
  }

  kit.text(key, String(o.text ?? ''), {
    x,
    y: y + dy,
    size,
    role: o.role ?? 'title',
    weight: o.weight ?? 400,
    italic: o.italic ?? false,
    align: 'center',
    color,
    alpha,
    z,
    layer: o.layer,
  });

  if (o.sub && p > 0.35) {
    const se = easeOutCubic((p - 0.35) / 0.65);
    kit.text(`${key}:sub`, String(o.sub), {
      x,
      y: y + dy + size * 1.05,
      size: Math.max(24, size * 0.42),
      role: 'label',
      align: 'center',
      color: polarity === 'dark' ? '#35322d' : '#e4dfd4',
      alpha: alpha * se * 0.9,
      z,
      layer: o.layer,
    });
  }
}

/**
 * Subtle optical sunlight breath or floating atmospheric dust over photography so still plates live at 24 fps.
 */
export function atmosphereGlow(kit, o = {}) {
  const { w, h } = kit.size;
  const logging = Array.isArray(globalThis.__scenedesk?.textLog) || Array.isArray(globalThis.__scenedesk?.assetLog);
  if (logging) return;
  const t = o.t ?? 0;
  const seed = o.seed ?? 17;
  const motes = o.motes ?? 14;
  const glow = o.glow ?? 0.14;
  const x = (o.x ?? 0.5) * w;
  const y = (o.y ?? 0.6) * h;
  const color = o.color ?? '255, 236, 198';
  const z = o.z ?? 1;

  kit.raw((ctx) => {
    if (glow > 0.005) {
      const pulse = 0.88 + 0.12 * Math.sin(t * 1.6);
      const r = Math.hypot(w, h) * 0.42;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${color}, ${(clamp01(glow) * pulse).toFixed(3)})`);
      g.addColorStop(1, `rgba(${color}, 0)`);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
    if (motes > 0) {
      const r = rngSeeded(seed, 'motes');
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < motes; i++) {
        const bx = r.next() * w;
        const by = r.next() * h * 0.72;
        const spx = (r.next() - 0.5) * 18;
        const spy = -6 - r.next() * 14;
        const rad = 1.4 + r.next() * 2.6;
        const ph = r.next() * Math.PI * 2;
        const mx = ((bx + t * spx) % w + w) % w;
        const my = ((by + t * spy) % (h * 0.75) + h * 0.75) % (h * 0.75);
        const a = (0.12 + 0.18 * (0.5 + 0.5 * Math.sin(t * 2.1 + ph))) * (o.moteAlpha ?? 1);
        ctx.fillStyle = `rgba(${color}, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(mx, my, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }, { z, layer: o.layer ?? 'ink' });
}
