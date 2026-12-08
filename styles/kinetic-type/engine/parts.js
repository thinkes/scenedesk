// Kinetic typography helpers: headline, counter, card, pill, bar, rule, cta.
import { tint } from './compose.js';

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);
const easeOut = (t) => 1 - (1 - clamp01(t)) ** 3;

export function headline(kit, o = {}) {
  const { key, text = '', sub = '', x = kit.size.w / 2, y = kit.size.h * 0.45, align = 'center', p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.headline needs a key');
  const size = o.size ?? kit.size.h * 0.11;
  const e = easeOut(p);
  if (o.p !== undefined) kit.cue('write', p, `${key}:head`);
  const dy = (1 - e) * size * 0.45;
  kit.text(`${key}:text`, text, {
    x, y: y + dy, size, role: 'title', align, z, weight: 700, alpha: Math.min(1, e * 1.4),
    color: tint(kit.tokens, o.color, kit.tokens.ink), maxWidth: o.maxWidth ?? kit.safe.w * 0.92,
  });
  if (o.accent) {
    const rw = Math.min(kit.safe.w * 0.4, size * 2.4) * e;
    const rx = align === 'left' ? x : align === 'right' ? x - rw : x - rw / 2;
    kit.raw((ctx, haze) => {
      if (rw <= 0) return;
      ctx.globalAlpha = haze?.alpha ?? 1;
      ctx.fillStyle = tint(kit.tokens, o.accent, kit.tokens.accent);
      ctx.fillRect(rx, y + size * 0.62, rw, Math.max(4, size * 0.075));
    }, { z });
  }
  if (sub && p > 0.3) {
    const se = easeOut((p - 0.3) / 0.7);
    kit.text(`${key}:sub`, sub, {
      x, y: y + size * 0.95 + (1 - se) * 18, size: size * 0.34, role: 'label', align, z, alpha: se,
      color: kit.tokens.ink2, maxWidth: o.maxWidth ?? kit.safe.w * 0.84,
    });
  }
}

export function counter(kit, o = {}) {
  const { key, from = 0, to = 100, prefix = '', suffix = '', decimals = 0, label = '', x = kit.size.w / 2, y = kit.size.h * 0.46, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.counter needs a key');
  if (o.p !== undefined) kit.cue('tap', p, `${key}:count`);
  const size = o.size ?? kit.size.h * 0.17;
  const val = from + (to - from) * easeOut(p);
  const formatted = `${prefix}${val.toFixed(decimals)}${suffix}`;
  kit.text(`${key}:num`, formatted, {
    x, y, size, role: 'title', align: o.align ?? 'center', z, weight: 700,
    color: tint(kit.tokens, o.color, kit.tokens.accent),
  });
  if (label) {
    kit.text(`${key}:label`, label, {
      x, y: y + size * 0.68, size: Math.max(26, size * 0.24), role: 'label', align: o.align ?? 'center', z,
      color: tint(kit.tokens, o.labelColor, o.color ? tint(kit.tokens, o.color, kit.tokens.ink) : kit.tokens.ink), alpha: clamp01(p * 1.6),
    });
  }
}

export function card(kit, o = {}) {
  const { key, x = kit.safe.x, y = kit.safe.y, w = kit.safe.w * 0.28, h = kit.safe.h * 0.38, title = '', body = '', tag = '', p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.card needs a key');
  if (o.p !== undefined) kit.cue('brush', p, `${key}:card`);
  const e = easeOut(p);
  const dy = (1 - e) * 32;
  const fill = tint(kit.tokens, o.fill, kit.tokens.surface);
  const accent = tint(kit.tokens, o.accent, kit.tokens.accent);
  kit.raw((ctx, haze) => {
    if (e <= 0) return;
    ctx.globalAlpha = (haze?.alpha ?? 1) * e;
    ctx.fillStyle = fill;
    ctx.fillRect(x, y + dy, w, h);
    ctx.fillStyle = accent;
    ctx.fillRect(x, y + dy, w * e, Math.max(5, h * 0.025));
    ctx.strokeStyle = kit.tokens.grid;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y + dy, w, h);
  }, { z });
  const pad = Math.min(w, h) * 0.1;
  if (tag) {
    kit.text(`${key}:tag`, tag.toUpperCase(), {
      x: x + pad, y: y + dy + pad * 1.15, size: Math.max(22, h * 0.075), role: 'label', align: 'left', z, weight: 600,
      color: kit.tokens.ink2, alpha: e,
    });
  }
  if (title) {
    kit.text(`${key}:title`, title, {
      x: x + pad, y: y + dy + h * (tag ? 0.38 : 0.28), size: Math.max(30, h * 0.13), role: 'title', align: 'left', z, weight: 700,
      color: kit.tokens.ink, maxWidth: w - pad * 2, alpha: e,
    });
  }
  if (body) {
    kit.text(`${key}:body`, body, {
      x: x + pad, y: y + dy + h * 0.66, size: Math.max(24, h * 0.088), role: 'label', align: 'left', z,
      color: kit.tokens.ink2, maxWidth: w - pad * 2, alpha: e,
    });
  }
  return { x, y, w, h, cx: x + w / 2, cy: y + h / 2 };
}

export function pill(kit, o = {}) {
  const { key, text = '', x = kit.size.w / 2, y = kit.size.h * 0.72, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.pill needs a key');
  if (o.p !== undefined) kit.cue('tap', p, `${key}:pill`);
  const e = easeOut(p);
  const size = o.size ?? kit.size.h * 0.04;
  const padX = size * 1.05;
  const ph = size * 1.75;
  const pw = Math.max(size * 4.5, [...text].length * size * 0.62 + padX * 2);
  const fill = tint(kit.tokens, o.fill, kit.tokens.accent);
  const color = tint(kit.tokens, o.color, kit.tokens.black);
  kit.raw((ctx, haze) => {
    if (e <= 0) return;
    ctx.globalAlpha = (haze?.alpha ?? 1) * e;
    ctx.fillStyle = fill;
    const r = ph / 2;
    const x0 = x - pw / 2;
    const y0 = y - ph / 2;
    ctx.beginPath();
    ctx.roundRect(x0, y0, pw, ph, r);
    ctx.fill();
  }, { z });
  kit.text(`${key}:text`, text, { x, y, size, role: 'label', align: 'center', z, weight: 700, color, alpha: e });
}

export function bar(kit, o = {}) {
  const { key, x = kit.safe.x, y = kit.size.h * 0.5, w = kit.safe.w * 0.7, h = kit.size.h * 0.048, value = 0.8, label = '', p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.bar needs a key');
  if (o.p !== undefined) kit.cue('brush', p, `${key}:bar`);
  const e = easeOut(p);
  const fill = tint(kit.tokens, o.color, kit.tokens.accent);
  kit.raw((ctx, haze) => {
    ctx.globalAlpha = haze?.alpha ?? 1;
    ctx.fillStyle = kit.tokens.surface;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w * clamp01(value) * e, h);
  }, { z });
  if (label) {
    kit.text(`${key}:label`, label, { x, y: y - h * 0.75, size: Math.max(24, h * 0.65), role: 'label', align: 'left', z, color: kit.tokens.ink });
  }
}

export function rule(kit, o = {}) {
  const { key, x = kit.safe.x, y = kit.size.h / 2, w = kit.safe.w, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.rule needs a key');
  const e = easeOut(p);
  kit.raw((ctx, haze) => {
    ctx.globalAlpha = haze?.alpha ?? 1;
    ctx.fillStyle = tint(kit.tokens, o.color, kit.tokens.grid);
    ctx.fillRect(x, y, w * e, o.thickness ?? 2);
  }, { z });
}

export function cta(kit, o = {}) {
  const { key, title = '', action = '', url = '', x = kit.size.w / 2, y = kit.size.h * 0.44, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.cta needs a key');
  headline(kit, { key: `${key}:h`, text: title, x, y, size: o.size ?? kit.size.h * 0.095, accent: 'accent', p });
  if (action) pill(kit, { key: `${key}:p`, text: action, x, y: y + kit.size.h * 0.2, p: clamp01((p - 0.25) / 0.75), z });
  if (url) {
    kit.text(`${key}:url`, url, {
      x, y: y + kit.size.h * 0.31, size: Math.max(24, kit.size.h * 0.032), role: 'label', align: 'center', z,
      color: kit.tokens.ink2, alpha: clamp01((p - 0.45) / 0.55),
    });
  }
}

/**
 * Apple "Don't Blink" stomp-cut flash frame: full-bleed polarity background ('dark' | 'light' | 'accent')
 * with a giant center-anchored word slamming into place on a single percussive beat (`role: 'flash'`).
 */
export function stomp(kit, o = {}) {
  const { key, text = '', sub = '', theme = 'dark', kicker = '', x = kit.size.w / 2, y = kit.size.h * 0.5, p = 1, z = 1 } = o;
  if (!key) throw new Error('kit.stomp needs a key');
  const { w, h } = kit.size;
  const e = 1 - (1 - clamp01(p)) ** 4;
  const bg = theme === 'light' ? '#f5f2eb' : theme === 'accent' ? kit.tokens.accent : '#090a0d';
  const fg = theme === 'light' ? '#090a0d' : theme === 'accent' ? '#090a0d' : '#f5f7fa';
  const subCol = theme === 'light' ? '#3a3f4a' : theme === 'accent' ? '#1c1917' : '#a8b0be';
  const barCol = theme === 'accent' ? '#090a0d' : kit.tokens.accent;
  if (o.p !== undefined) kit.cue('tap', p, `${key}:hit`);
  kit.raw((ctx) => {
    if (theme === 'dark') {
      // Rich lit studio obsidian-graphite stage (reads as deep Apple dark while staying clear of dead-black frames)
      const g = ctx.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.65);
      g.addColorStop(0, '#232938');
      g.addColorStop(1, '#121620');
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = bg;
    }
    ctx.fillRect(-w * 0.15, -h * 0.15, w * 1.3, h * 1.3);
    if (o.accentBar) {
      const bw = w * 0.18 * e;
      ctx.fillStyle = barCol;
      ctx.fillRect(x - bw / 2, y + (o.size ?? h * 0.18) * 0.62, bw, Math.max(6, h * 0.01));
    }
  }, { z: z + 0.05 });
  const baseSize = o.size ?? Math.min(h * 0.22, (kit.safe.w * 0.92) / Math.max(3, [...text].length * 0.52));
  // Subtle punch-in snap scale: starts slightly oversized and locks dead-center
  const punchSize = baseSize * (1.12 - 0.12 * e);
  if (kicker) {
    kit.text(`${key}:k`, kicker.toUpperCase(), {
      x, y: y - baseSize * 0.72, size: Math.max(24, h * 0.03), role: o.role ?? 'flash', align: 'center', z, weight: 700, color: barCol, alpha: e,
    });
  }
  kit.text(`${key}:t`, text, {
    x, y, size: punchSize, role: o.role ?? 'flash', align: 'center', z, weight: 700, color: fg, maxWidth: kit.safe.w * 0.94,
  });
  if (sub) {
    kit.text(`${key}:s`, sub, {
      x, y: y + baseSize * 0.78, size: Math.max(26, h * 0.042), role: o.subRole ?? 'label', align: 'center', z, weight: 600, color: subCol, maxWidth: kit.safe.w * 0.82,
    });
  }
}
