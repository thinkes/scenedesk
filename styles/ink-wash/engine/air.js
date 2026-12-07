// The weather, painted: each particle from engine/runtime/atmosphere.js, in frame pixels, on the layer of its
// depth. Snow is the white of the paper, showing against washes and ink; rain is a pale dry streak; petals
// are a pale seal red and leaves ochre; mist and smoke are pale washes; dust is faint warm specks.

/**
 * @param {{ near: CanvasRenderingContext2D, far: CanvasRenderingContext2D, markFar: () => void }} layers
 * @param {object[]} particles
 * @param {object} tokens the palette
 * @param {object} spec the style's atmosphere section (colour names)
 */
export function paintAir(layers, particles, tokens, spec = {}) {
  if (!particles || particles.length === 0) return;
  const colour = (kind, fallback) => tokens[spec[kind]?.color] ?? tokens[fallback] ?? fallback;
  for (const ctxName of ['far', 'near']) {
    const ctx = layers[ctxName];
    let any = false;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (const q of particles) {
      if ((q.z > 1.05) !== (ctxName === 'far')) continue;
      if (q.alpha <= 0.003) continue;
      any = true;
      ctx.globalAlpha = Math.min(1, q.alpha);
      switch (q.kind) {
        case 'snow': {
          const g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, q.size);
          g.addColorStop(0, colour('snow', 'snow'));
          g.addColorStop(1, 'rgba(251,248,241,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(q.x, q.y, q.size, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'rain': {
          const len = q.len ?? q.size * 8;
          ctx.strokeStyle = colour('rain', 'ink3');
          ctx.lineWidth = Math.max(0.7, q.size * 0.35);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(q.x, q.y);
          ctx.lineTo(q.x + Math.sin(q.angle) * len, q.y + Math.cos(q.angle) * len);
          ctx.stroke();
          break;
        }
        case 'petals': {
          ctx.fillStyle = q.item === 'leaf' ? tokens[spec.petals?.leaf] ?? tokens.leaf ?? tokens.ochre : colour('petals', 'petal');
          ctx.save();
          ctx.translate(q.x, q.y);
          ctx.rotate(q.angle);
          ctx.beginPath();
          ctx.ellipse(0, 0, q.size, q.size * (q.item === 'leaf' ? 0.42 : 0.6), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          break;
        }
        case 'mist':
        case 'smoke': {
          // mist is a thin veil drawn as long soft bands, never a fog that hides the picture
          const mist = q.kind === 'mist';
          ctx.globalAlpha = Math.min(1, q.alpha) * (mist ? 0.45 : 0.5);
          const c = mist ? colour('mist', 'paper') : colour('smoke', 'ink4');
          ctx.save();
          ctx.translate(q.x, q.y);
          ctx.scale(1, mist ? 0.13 : 1);
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, q.size);
          g.addColorStop(0, c);
          g.addColorStop(1, `${c}00`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, q.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          break;
        }
        case 'dust':
        default: {
          ctx.fillStyle = colour('dust', 'ochre');
          ctx.beginPath();
          ctx.arc(q.x, q.y, Math.max(0.6, q.size), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
    if (any && ctxName === 'far') layers.markFar();
  }
}
