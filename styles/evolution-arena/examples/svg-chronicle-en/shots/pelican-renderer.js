// Original 100% procedural live 30fps Canvas2D renderer for the 3-Lab x 6-Era SVG Pelican Benchmark.
// Every era exhibits distinct generational geometry, physics, lighting, and lab artistic signatures,
// evolving from 2024 naive geometric quirks to three equally polished 2026 flagship aesthetics.

const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);

/** Solve 2-bone inverse kinematics for a smooth pedaling leg from hip (hx,hy) to pedal (px,py). */
function solveIK(hx, hy, px, py, l1, l2, bendDir = 1) {
  const dx = px - hx;
  const dy = py - hy;
  const dist = Math.min(l1 + l2 - 0.5, Math.max(Math.abs(l1 - l2) + 0.5, Math.hypot(dx, dy)));
  const base = Math.atan2(dy, dx);
  const cosA = Math.max(-1, Math.min(1, (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)));
  const ang = base + bendDir * Math.acos(cosA);
  return { kx: hx + Math.cos(ang) * l1, ky: hy + Math.sin(ang) * l1 };
}

/** Progressive glowing vector blueprint inside the right-hand 3D cold-open window. */
export function drawColdOpenBlueprint(ctx, box, p, t) {
  const { x, y, w, h } = box;
  const cx = x + w * 0.5;
  const cy = y + h * 0.58;
  const u = Math.min(w, h) * 0.0046;
  const drawP = clamp01(p * 1.45);
  const spin = t * 2.1;

  // Blueprint subtle axis guides
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.setLineDash([5, 6]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 24, cy + 44 * u);
  ctx.lineTo(x + w - 24, cy + 44 * u);
  ctx.moveTo(cx - 56 * u, y + 26);
  ctx.lineTo(cx - 56 * u, cy + 56 * u);
  ctx.moveTo(cx + 56 * u, y + 26);
  ctx.lineTo(cx + 56 * u, cy + 56 * u);
  ctx.stroke();
  ctx.setLineDash([]);

  // Wheels (sky blue glow)
  const rW = 38 * u;
  const rx = cx - 56 * u;
  const fx = cx + 56 * u;
  const wy = cy + 6 * u;
  const wheelP = clamp01(drawP / 0.45);
  ctx.strokeStyle = '#60a5fa';
  ctx.lineWidth = 3.2;
  for (const wx of [rx, fx]) {
    ctx.beginPath();
    ctx.arc(wx, wy, rW, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * wheelP);
    ctx.stroke();
    ctx.save();
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(wx, wy, rW * 0.84, spin, spin + Math.PI * 2 * wheelP);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let s = 0; s < 8; s++) {
      const a = spin + (s * Math.PI) / 4;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + Math.cos(a) * rW * 0.9, wy + Math.sin(a) * rW * 0.9);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Diamond bicycle frame (amber neon)
  if (drawP > 0.22) {
    const fp = clamp01((drawP - 0.22) / 0.4);
    const bbX = cx - 8 * u;
    const bbY = wy + 3 * u;
    const seatX = cx - 22 * u;
    const seatY = wy - 44 * u;
    const headX = cx + 38 * u;
    const headY = wy - 44 * u;
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = fp;
    ctx.beginPath();
    ctx.moveTo(rx, wy);
    ctx.lineTo(bbX, bbY);
    ctx.lineTo(headX, headY);
    ctx.lineTo(seatX, seatY);
    ctx.closePath();
    ctx.moveTo(seatX, seatY);
    ctx.lineTo(bbX, bbY);
    ctx.moveTo(headX, headY);
    ctx.lineTo(fx, wy);
    ctx.stroke();
    // Drop handlebars
    ctx.beginPath();
    ctx.moveTo(headX, headY);
    ctx.lineTo(headX + 12 * u, headY - 6 * u);
    ctx.arc(headX + 12 * u, headY + 4 * u, 10 * u, -Math.PI / 2, Math.PI * 0.55);
    ctx.stroke();
    // Chainring
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(bbX, bbY, 11 * u, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Stylized glowing blueprint pelican silhouette
  if (drawP > 0.45) {
    const bp = clamp01((drawP - 0.45) / 0.5);
    ctx.globalAlpha = bp;
    // Body & neck (crisp white vector path)
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - 56 * u, wy - 56 * u);
    ctx.bezierCurveTo(cx - 48 * u, wy - 86 * u, cx + 6 * u, wy - 84 * u, cx + 22 * u, wy - 76 * u);
    ctx.bezierCurveTo(cx + 30 * u, wy - 96 * u, cx + 34 * u, wy - 114 * u, cx + 44 * u, wy - 114 * u);
    ctx.bezierCurveTo(cx + 52 * u, wy - 114 * u, cx + 52 * u, wy - 94 * u, cx + 38 * u, wy - 68 * u);
    ctx.bezierCurveTo(cx + 20 * u, wy - 44 * u, cx - 34 * u, wy - 42 * u, cx - 56 * u, wy - 56 * u);
    ctx.stroke();

    // Glowing amber gular pouch & beak
    ctx.fillStyle = 'rgba(251, 146, 60, 0.22)';
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(cx + 50 * u, wy - 109 * u);
    ctx.lineTo(cx + 92 * u, wy - 102 * u);
    ctx.bezierCurveTo(cx + 84 * u, wy - 84 * u, cx + 56 * u, wy - 84 * u, cx + 46 * u, wy - 98 * u);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Translucent cyan wing reaching to drop bars
    ctx.fillStyle = 'rgba(96, 165, 250, 0.16)';
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx - 24 * u, wy - 64 * u);
    ctx.quadraticCurveTo(cx + 18 * u, wy - 72 * u, cx + 50 * u, wy - 48 * u);
    ctx.quadraticCurveTo(cx + 14 * u, wy - 46 * u, cx - 24 * u, wy - 54 * u);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cyan eye dot
    ctx.fillStyle = '#2dd4bf';
    ctx.beginPath();
    ctx.arc(cx + 44 * u, wy - 106 * u, 3 * u, 0, Math.PI * 2);
    ctx.fill();

    // Crisp schematic labels
    ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.font = `500 ${Math.round(13 * (u / 2.2))}px "Courier Prime", monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('r=44 · rear', rx, wy + rW + 20);
    ctx.fillText('r=44 · front', fx, wy + rW + 20);
    ctx.fillText('gular-pouch', cx + 76 * u, wy - 118 * u);
  }
  ctx.restore();
}

/** Paint distinct atmospheric background per lab & era (continuous parallax from tier >= 2). */
function paintBackdrop(ctx, box, labId, tier, t) {
  const { x, y, w, h } = box;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  const groundY = y + h * 0.74;

  // Era 0–1: clean bright studio paper / early SVG white canvas
  if (tier <= 1) {
    const tints = {
      openai: ['#f6f8fb', '#e6ecf5'],
      anthropic: ['#fbf6ec', '#efe4d0'],
      google: ['#f4f8fc', '#e2ecf7'],
    };
    const [top, bot] = tints[labId] ?? tints.openai;
    g.addColorStop(0, top);
    g.addColorStop(1, bot);
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);

    // Subtle ground line
    ctx.fillStyle = labId === 'anthropic' ? '#dfd2ba' : '#d5dfec';
    ctx.fillRect(x, groundY, w, y + h - groundY);
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, groundY);
    ctx.lineTo(x + w, groundY);
    ctx.stroke();
    return groundY;
  }

  // Era 2–5: distinct signature artistic worlds per lab!
  if (labId === 'openai') {
    if (tier === 2) {
      // Precision dark CAD blueprint world
      g.addColorStop(0, '#091426');
      g.addColorStop(1, '#10243d');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.1)';
      ctx.lineWidth = 1;
      for (let gx = x + 28; gx < x + w; gx += 28) { ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke(); }
      for (let gy = y + 28; gy < y + h; gy += 28) { ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + w, gy); ctx.stroke(); }
    } else if (tier === 3) {
      // Bright crisp modern coastal daylight
      g.addColorStop(0, '#38bdf8');
      g.addColorStop(0.55, '#bae6fd');
      g.addColorStop(1, '#e0f2fe');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
    } else {
      // Tier 4 & 5: Deep twilight bay bridge & glowing teal horizon
      g.addColorStop(0, '#071426');
      g.addColorStop(0.48, tier === 5 ? '#103456' : '#0f2b47');
      g.addColorStop(0.74, tier === 5 ? '#1d5e7a' : '#184b66');
      g.addColorStop(1, '#0b1522');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);

      // Drifting parallax clouds
      ctx.fillStyle = 'rgba(203, 238, 255, 0.16)';
      for (let i = 0; i < 3; i++) {
        const cxCloud = x + (((w + 180) - ((t * (22 + i * 9) + i * 210) % (w + 180))) - 90);
        const cyCloud = y + h * (0.18 + i * 0.1);
        ctx.beginPath();
        ctx.ellipse(cxCloud, cyCloud, 56 + i * 16, 13 + i * 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Tier 5: Iconic Golden Gate suspension bridge parallax silhouette in distance
      if (tier === 5) {
        const shift = (t * 28) % w;
        ctx.save();
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.42)';
        ctx.lineWidth = 3.5;
        for (let rep = -1; rep <= 1; rep++) {
          const bx = x + rep * w - shift;
          const deckY = groundY - h * 0.12;
          const t1 = bx + w * 0.28;
          const t2 = bx + w * 0.78;
          // Deck
          ctx.beginPath();
          ctx.moveTo(bx, deckY);
          ctx.lineTo(bx + w, deckY);
          ctx.stroke();
          // Twin towers
          ctx.lineWidth = 5;
          for (const tx of [t1, t2]) {
            ctx.beginPath();
            ctx.moveTo(tx, groundY);
            ctx.lineTo(tx, deckY - h * 0.22);
            ctx.moveTo(tx + 14, groundY);
            ctx.lineTo(tx + 14, deckY - h * 0.22);
            ctx.stroke();
          }
          // Suspension catenary cable
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(bx, deckY);
          ctx.quadraticCurveTo((bx + t1) / 2, deckY - h * 0.04, t1 + 7, deckY - h * 0.21);
          ctx.quadraticCurveTo((t1 + t2) / 2, deckY - h * 0.02, t2 + 7, deckY - h * 0.21);
          ctx.quadraticCurveTo((t2 + bx + w) / 2, deckY - h * 0.04, bx + w, deckY);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
    // Asphalt road + moving dashes
    ctx.fillStyle = tier === 3 ? '#334155' : '#0f172a';
    ctx.fillRect(x, groundY, w, y + h - groundY);
    ctx.strokeStyle = tier === 5 ? '#2dd4bf' : 'rgba(226, 232, 240, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, groundY);
    ctx.lineTo(x + w, groundY);
    ctx.stroke();
  } else if (labId === 'anthropic') {
    // Warm editorial copper / sunlit pastoral countryside progression
    g.addColorStop(0, tier <= 3 ? '#f5c784' : '#c8813c');
    g.addColorStop(0.55, tier <= 3 ? '#fbe3b5' : '#e8b36b');
    g.addColorStop(1, '#5a3b22');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);

    // Warm sun disc
    const sunX = x + w * 0.24;
    const sunY = y + h * (tier >= 4 ? 0.34 : 0.28);
    const sg = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 130);
    sg.addColorStop(0, 'rgba(255, 249, 232, 0.92)');
    sg.addColorStop(0.35, 'rgba(255, 224, 155, 0.38)');
    sg.addColorStop(1, 'rgba(255, 224, 155, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(x, y, w, h);

    // Parallax rolling pastoral hills (tier >= 4)
    if (tier >= 4) {
      const hillShift = (t * 36) % w;
      ctx.fillStyle = tier === 5 ? 'rgba(116, 78, 43, 0.52)' : 'rgba(148, 102, 56, 0.42)';
      ctx.beginPath();
      ctx.moveTo(x, groundY);
      for (let px = 0; px <= w + 24; px += 24) {
        const hy = groundY - 38 - Math.sin((px + hillShift) * 0.012) * 26 - Math.cos((px + hillShift) * 0.006) * 18;
        ctx.lineTo(x + px, hy);
      }
      ctx.lineTo(x + w, groundY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = tier >= 4 ? '#3d2a1b' : '#6c4d33';
    ctx.fillRect(x, groundY, w, y + h - groundY);
    ctx.strokeStyle = 'rgba(255, 232, 188, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, groundY);
    ctx.lineTo(x + w, groundY);
    ctx.stroke();
  } else {
    // Google / Gemini: vibrant azure coast -> crimson dusk -> warm bronze museum boulevard
    if (tier === 2) {
      g.addColorStop(0, '#0284c7');
      g.addColorStop(0.55, '#7dd3fc');
      g.addColorStop(1, '#0369a1');
    } else if (tier === 3) {
      g.addColorStop(0, '#1e1b4b');
      g.addColorStop(0.5, '#ea580c');
      g.addColorStop(0.76, '#fbbf24');
      g.addColorStop(1, '#1e293b');
    } else {
      // Tier 4–5: Warm museum bronze-gold twilight boulevard
      g.addColorStop(0, '#1c150e');
      g.addColorStop(0.5, tier === 5 ? '#4c351c' : '#3a2a19');
      g.addColorStop(0.75, tier === 5 ? '#7a572c' : '#5e4424');
      g.addColorStop(1, '#1b140d');
    }
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);

    // Tier 5: Parallax glowing streetlamps & misty horizon
    if (tier === 5) {
      const lampGap = 240;
      const lShift = (t * 68) % lampGap;
      for (let lx = x + w + lampGap - lShift; lx > x - lampGap; lx -= lampGap) {
        ctx.strokeStyle = 'rgba(216, 176, 104, 0.35)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(lx, groundY);
        ctx.lineTo(lx, groundY - h * 0.34);
        ctx.stroke();
        const lg = ctx.createRadialGradient(lx, groundY - h * 0.34, 2, lx, groundY - h * 0.34, 48);
        lg.addColorStop(0, 'rgba(255, 232, 166, 0.72)');
        lg.addColorStop(1, 'rgba(255, 232, 166, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, groundY - h * 0.34, 48, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = tier <= 3 ? '#1e293b' : '#211911';
    ctx.fillRect(x, groundY, w, y + h - groundY);
    ctx.strokeStyle = tier >= 4 ? 'rgba(240, 200, 120, 0.58)' : 'rgba(226, 232, 240, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, groundY);
    ctx.lineTo(x + w, groundY);
    ctx.stroke();
  }

  // Scrolling road dashes showing real forward motion at 30fps
  const speed = 75 + tier * 24;
  const dashStep = 72;
  const offset = (t * speed) % dashStep;
  ctx.fillStyle = tier <= 1 ? 'rgba(30, 41, 59, 0.16)' : 'rgba(255, 245, 224, 0.32)';
  for (let dx = x + w + dashStep - offset; dx > x - dashStep; dx -= dashStep) {
    ctx.fillRect(dx, groundY + (y + h - groundY) * 0.38, 30, 4);
  }
  return groundY;
}

/**
 * Render one lab at one generational era inside its clean clipped lane box.
 * All 3 labs evolve through genuinely distinct flaws -> precision -> flagship artistry with zero bias.
 */
export function drawEvolutionPelican(ctx, box, { lane, genIndex, t }) {
  const labId = lane.id;
  const tier = genIndex;
  const groundY = paintBackdrop(ctx, box, labId, tier, t);

  const cx = box.x + box.w * 0.5;
  const s = Math.min(box.w, box.h) * 0.00285; // consistent responsive unit (~1.65 px at 1080p)
  const spin = t * (3.2 + tier * 0.62);
  const bob = tier === 0 ? Math.sin(t * 7.5) * 4.5 * s : Math.sin(spin * 2) * (1.8 - tier * 0.18) * s;

  // Wheel centers sitting cleanly on the road
  const rW = (tier === 0 && labId === 'google' ? 35 : 38) * s;
  const rx = cx - 58 * s;
  const fx = cx + 58 * s;
  const wy = groundY - rW;

  // Ground contact shadow (tier >= 2)
  if (tier >= 2) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.beginPath();
    ctx.ellipse(cx, groundY + 3 * s, 96 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 1. Wheels (evolving from wobbly / thick-donut 2024 circles -> spoked -> aero carbon / vintage copper)
  const spokeCount = tier === 0 ? 0 : tier === 1 ? 6 : tier === 2 ? 10 : tier === 3 ? 12 : 16;
  const wheelStyle =
    tier === 5 && labId === 'openai'
      ? { tire: '#0f172a', rim: '#2dd4bf', rimW: 6.5 * s, spoke: 'rgba(203, 245, 240, 0.55)' }
      : tier === 5 && labId === 'anthropic'
        ? { tire: '#2c1e14', rim: '#d99b52', rimW: 4.2 * s, spoke: 'rgba(253, 224, 171, 0.55)' }
        : tier === 5 && labId === 'google'
          ? { tire: '#1c150e', rim: '#e8c170', rimW: 4.5 * s, spoke: 'rgba(248, 228, 175, 0.55)' }
          : {
              tire: tier === 0 && labId === 'google' ? '#475569' : '#1e293b',
              rim: tier >= 3 ? lane.color : '#64748b',
              rimW: (tier === 0 && labId === 'google' ? 8.5 : 3.2) * s,
              spoke: tier <= 1 ? 'rgba(51, 65, 85, 0.35)' : 'rgba(226, 232, 240, 0.42)',
            };

  for (const wx of [rx, fx]) {
    ctx.save();
    // Tier 0 OpenAI quirk: slightly eccentric wobbling circle
    const scaleX = tier === 0 && labId === 'openai' ? 1 + Math.sin(spin) * 0.06 : 1;
    const scaleY = tier === 0 && labId === 'openai' ? 1 - Math.sin(spin) * 0.06 : 1;
    ctx.translate(wx, wy);
    ctx.scale(scaleX, scaleY);

    // Spokes
    if (spokeCount > 0) {
      ctx.strokeStyle = wheelStyle.spoke;
      ctx.lineWidth = 1.2 * s;
      for (let i = 0; i < spokeCount; i++) {
        const a = spin + (i * Math.PI * 2) / spokeCount;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * (rW - wheelStyle.rimW * 0.5), Math.sin(a) * (rW - wheelStyle.rimW * 0.5));
        ctx.stroke();
      }
    }
    // Deep aero carbon inner rim (OpenAI tier 4–5)
    if (labId === 'openai' && tier >= 4) {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 8.5 * s;
      ctx.beginPath();
      ctx.arc(0, 0, rW - 5 * s, 0, Math.PI * 2);
      ctx.stroke();
      // Spinning specular glint
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.85)';
      ctx.lineWidth = 2.6 * s;
      ctx.beginPath();
      ctx.arc(0, 0, rW - 5 * s, spin, spin + 0.9);
      ctx.stroke();
    }
    // Outer tire
    ctx.strokeStyle = wheelStyle.tire;
    ctx.lineWidth = wheelStyle.rimW;
    ctx.beginPath();
    ctx.arc(0, 0, rW, 0, Math.PI * 2);
    ctx.stroke();
    // Metallic rim accent (tier >= 3)
    if (tier >= 3) {
      ctx.strokeStyle = wheelStyle.rim;
      ctx.lineWidth = 1.8 * s;
      ctx.beginPath();
      ctx.arc(0, 0, rW - wheelStyle.rimW * 0.55, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Hub & brake disc
    ctx.fillStyle = tier >= 4 ? wheelStyle.rim : '#475569';
    ctx.beginPath();
    ctx.arc(0, 0, (tier >= 4 ? 5.5 : 3.5) * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 2. Bicycle Frame & Drivetrain
  const bbX = cx - 8 * s;
  const bbY = wy + 4 * s;
  const seatX = cx - 26 * s;
  const seatY = wy - 44 * s;
  const headX = cx + 38 * s;
  const headY = wy - 44 * s;

  const frameColor =
    labId === 'openai'
      ? tier === 5 ? '#f1f5f9' : tier >= 2 ? '#2dd4bf' : '#2563eb'
      : labId === 'anthropic'
        ? tier >= 4 ? '#c46b3b' : '#dc4c3a'
        : tier >= 4 ? '#d4a359' : '#3b82f6';

  ctx.save();
  ctx.strokeStyle = frameColor;
  ctx.lineWidth = (tier >= 4 ? 5.4 : 4.2) * s;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (tier === 0 && labId === 'openai') {
    // 2024 GPT-4o quirk: crude V-frame without closed seat-tube triangle
    ctx.beginPath();
    ctx.moveTo(rx, wy);
    ctx.lineTo(bbX, wy - 8 * s);
    ctx.lineTo(headX, headY + 8 * s);
    ctx.lineTo(fx, wy);
    ctx.stroke();
  } else if (tier === 0 && labId === 'google') {
    // 2024 Gemini 1.5 quirk: collapsed triangle + detached floating handlebar out front!
    ctx.beginPath();
    ctx.moveTo(rx, wy);
    ctx.lineTo(cx - 12 * s, wy - 32 * s);
    ctx.lineTo(cx + 22 * s, wy - 30 * s);
    ctx.lineTo(bbX, wy);
    ctx.closePath();
    ctx.stroke();
    // Floating detached handlebar arc
    ctx.strokeStyle = '#475569';
    ctx.beginPath();
    ctx.arc(fx + 20 * s, wy - 48 * s, 9 * s, -Math.PI * 0.4, Math.PI * 0.45);
    ctx.stroke();
  } else {
    // Clean diamond truss frame (improving precision & detailing from tier 1 -> 5)
    ctx.beginPath();
    ctx.moveTo(rx, wy);
    ctx.lineTo(bbX, bbY);
    ctx.lineTo(headX, headY);
    ctx.lineTo(seatX, seatY);
    ctx.closePath();
    ctx.moveTo(seatX, seatY);
    ctx.lineTo(bbX, bbY);
    ctx.moveTo(headX, headY);
    ctx.lineTo(fx, wy);
    ctx.stroke();

    // OpenAI tier 5 electric-teal frame stripe
    if (labId === 'openai' && tier === 5) {
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 2.1 * s;
      ctx.beginPath();
      ctx.moveTo(seatX + 4 * s, seatY + 2 * s);
      ctx.lineTo(headX - 3 * s, headY + 2 * s);
      ctx.stroke();
    }

    // Anthropic tier 5 vintage curved fenders & front wicker basket
    if (labId === 'anthropic' && tier === 5) {
      ctx.strokeStyle = '#8b4a26';
      ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.arc(rx, wy, rW + 4.5 * s, Math.PI * 1.05, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(fx, wy, rW + 4.5 * s, Math.PI * 1.15, Math.PI * 1.92);
      ctx.stroke();
      // Small vintage handlebar basket
      ctx.fillStyle = '#c58946';
      ctx.strokeStyle = '#5c3618';
      ctx.lineWidth = 1.8 * s;
      ctx.fillRect(headX + 8 * s, headY - 6 * s, 20 * s, 16 * s);
      ctx.strokeRect(headX + 8 * s, headY - 6 * s, 20 * s, 16 * s);
    }

    // Handlebars (drop bars for tier >= 2)
    ctx.strokeStyle = tier >= 4 ? '#e2e8f0' : '#334155';
    ctx.lineWidth = 3.5 * s;
    ctx.beginPath();
    ctx.moveTo(headX, headY);
    ctx.lineTo(headX + 9 * s, headY - 9 * s);
    if (tier >= 2) {
      ctx.lineTo(headX + 20 * s, headY - 9 * s);
      ctx.arc(headX + 20 * s, headY + 1 * s, 10 * s, -Math.PI / 2, Math.PI * 0.55);
    } else {
      ctx.lineTo(headX + 16 * s, headY - 12 * s);
    }
    ctx.stroke();

    // Saddle
    ctx.fillStyle = labId === 'anthropic' || labId === 'google' ? '#5c3419' : '#0f172a';
    ctx.beginPath();
    ctx.ellipse(seatX - 2 * s, seatY - 6 * s, 14 * s, 4.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Chain & Chainring (tier >= 2)
  const crankR = 16 * s;
  const pedalX = bbX + Math.cos(spin) * crankR;
  const pedalY = bbY + Math.sin(spin) * crankR;
  const farPedalX = bbX + Math.cos(spin + Math.PI) * crankR;
  const farPedalY = bbY + Math.sin(spin + Math.PI) * crankR;

  if (tier >= 2) {
    ctx.strokeStyle = tier >= 4 ? 'rgba(241, 245, 249, 0.72)' : 'rgba(100, 116, 139, 0.75)';
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    ctx.moveTo(rx, wy - 5 * s);
    ctx.lineTo(bbX, bbY - 10 * s);
    ctx.moveTo(rx, wy + 5 * s);
    ctx.lineTo(bbX, bbY + 10 * s);
    ctx.stroke();

    ctx.fillStyle = tier >= 4 ? '#94a3b8' : '#64748b';
    ctx.beginPath();
    ctx.arc(bbX, bbY, 10.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(bbX, bbY, 4.5 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 3. Articulated Pedaling Legs (tier 0: dangling/air-pedaling -> tier >= 2: 2-bone IK locked onto pedals!)
  const hipX = seatX + 4 * s;
  const hipY = seatY - 12 * s + bob;
  ctx.save();
  ctx.strokeStyle = '#ea8c2c';
  ctx.lineWidth = (tier >= 3 ? 4.4 : 3.5) * s;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (tier === 0) {
    // 2024 quirk: short legs dangling & kicking in mid-air above the frame
    const kick = Math.sin(spin) * 10 * s;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY + 4 * s);
    ctx.lineTo(hipX - 6 * s + kick, hipY + 24 * s);
    ctx.moveTo(hipX + 8 * s, hipY + 4 * s);
    ctx.lineTo(hipX + 12 * s - kick, hipY + 22 * s);
    ctx.stroke();
  } else {
    // Far leg then near leg locked to rotating pedals via 2-bone IK (bird ankle bend on tier >= 3)
    const bend = tier >= 3 ? -1 : 1;
    for (const [px, py, alpha] of [
      [farPedalX, farPedalY, 0.58],
      [pedalX, pedalY, 1.0],
    ]) {
      const { kx, ky } = solveIK(hipX, hipY, px, py, 32 * s, 32 * s, bend);
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(kx, ky);
      ctx.lineTo(px, py);
      ctx.stroke();
      // Webbed foot locked to pedal
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.ellipse(px + 3 * s, py + 1 * s, 8 * s, 3.2 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crank arm
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(bbX, bbY);
    ctx.lineTo(pedalX, pedalY);
    ctx.stroke();
  }
  ctx.restore();

  // 4. Pelican Body, Neck, Layered Plumage, Wing & Beak (distinct per era & lab!)
  ctx.save();
  ctx.translate(0, bob);

  if (tier === 0 && labId === 'openai') {
    // GPT-4o 2024 quirk: floating grey-white circle bird with simple orange cone beak
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2.6 * s;
    ctx.beginPath();
    ctx.arc(cx - 12 * s, seatY - 34 * s, 22 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 6 * s, seatY - 58 * s, 11 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(cx + 15 * s, seatY - 62 * s);
    ctx.lineTo(cx + 52 * s, seatY - 56 * s);
    ctx.lineTo(cx + 15 * s, seatY - 50 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(cx + 8 * s, seatY - 59 * s, 2.5 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (tier === 0 && labId === 'google') {
    // Gemini 1.5 2024 quirk: boxy rounded-rectangle bird torso + square beak block
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.roundRect(cx - 38 * s, seatY - 52 * s, 44 * s, 28 * s, 12 * s);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 6 * s, seatY - 62 * s, 11 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#eab308';
    ctx.fillRect(cx + 14 * s, seatY - 67 * s, 32 * s, 7 * s);
    ctx.strokeRect(cx + 14 * s, seatY - 67 * s, 32 * s, 7 * s);
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.arc(cx + 28 * s, seatY - 60 * s, 11 * s, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
  } else {
    // Organic curved pelican body & distinct per-lab posture (aero crouch vs upright touring vs museum arch)
    const bodyFill = labId === 'anthropic' ? '#fff7eb' : labId === 'google' && tier >= 4 ? '#f8f0df' : '#f8fafc';
    const outline = tier >= 4 ? '#1e293b' : '#334155';
    const lean = tier >= 3 ? (labId === 'openai' ? 14 * s : labId === 'anthropic' ? 3 * s : 9 * s) : 0;
    const headLift = tier >= 3 ? (labId === 'openai' ? 9 * s : labId === 'anthropic' ? -8 * s : -2 * s) : 0;

    // Graceful torso
    ctx.fillStyle = bodyFill;
    ctx.strokeStyle = outline;
    ctx.lineWidth = (tier >= 4 ? 2.4 : 2.2) * s;
    ctx.beginPath();
    ctx.moveTo(seatX - 24 * s, seatY - 14 * s);
    ctx.bezierCurveTo(seatX - 20 * s, seatY - 46 * s, cx + 12 * s + lean, seatY - 48 * s, cx + 24 * s + lean, seatY - 30 * s);
    ctx.bezierCurveTo(cx + 14 * s + lean, seatY - 4 * s, seatX - 8 * s, seatY - 4 * s, seatX - 24 * s, seatY - 14 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // S-curved neck & head
    const headCx = cx + 28 * s + lean;
    const headCy = seatY - 66 * s + headLift;
    ctx.beginPath();
    ctx.moveTo(cx + 6 * s + lean, seatY - 38 * s);
    ctx.bezierCurveTo(cx + 18 * s + lean, seatY - 50 * s, headCx - 12 * s, headCy + 6 * s, headCx - 6 * s, headCy - 10 * s);
    ctx.arc(headCx, headCy, 12 * s, Math.PI * 1.15, Math.PI * 0.25);
    ctx.bezierCurveTo(headCx + 4 * s, headCy + 16 * s, cx + 26 * s + lean, seatY - 42 * s, cx + 22 * s + lean, seatY - 26 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Flagship tier 5 billowing crimson scarf trailing cleanly behind the neck (Anthropic)
    if (tier === 5 && labId === 'anthropic') {
      const wave = Math.sin(t * 7.5) * 5.5 * s;
      ctx.fillStyle = '#d9483b';
      ctx.beginPath();
      ctx.moveTo(headCx - 8 * s, headCy + 13 * s);
      ctx.quadraticCurveTo(headCx - 30 * s, headCy + 7 * s + wave, headCx - 54 * s, headCy + 11 * s - wave * 0.5);
      ctx.lineTo(headCx - 51 * s, headCy + 19 * s - wave * 0.5);
      ctx.quadraticCurveTo(headCx - 28 * s, headCy + 16 * s + wave, headCx - 6 * s, headCy + 21 * s);
      ctx.closePath();
      ctx.fill();
    }

    // Iconic Pelican Beak + Gular Pouch (increasing richness & curve by tier)
    const bx = headCx + 10 * s;
    const by = headCy - 3 * s;
    const beakLen = (38 + tier * 2) * s;
    // Deep orange gular pouch
    ctx.fillStyle = tier >= 4 ? '#f59e0b' : '#f97316';
    ctx.beginPath();
    ctx.moveTo(bx, by + 2 * s);
    ctx.lineTo(bx + beakLen * 0.94, by + 6 * s);
    ctx.bezierCurveTo(bx + beakLen * 0.72, by + 26 * s, bx + 12 * s, by + 24 * s, bx - 4 * s, by + 11 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Upper mandible with hooked tip
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(bx - 1 * s, by - 4 * s);
    ctx.lineTo(bx + beakLen, by + 3 * s);
    ctx.quadraticCurveTo(bx + beakLen + 2 * s, by + 8 * s, bx + beakLen - 4 * s, by + 8 * s);
    ctx.lineTo(bx - 1 * s, by + 3 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Layered wing reaching cleanly onto handlebars (with scalloped primary feathers at tier >= 4)
    ctx.fillStyle = tier >= 4 ? (labId === 'openai' ? '#dbeafe' : '#ede4d3') : '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(seatX - 10 * s, seatY - 26 * s);
    ctx.quadraticCurveTo(cx + 14 * s, seatY - 36 * s, headX + 14 * s, headY - 8 * s);
    ctx.quadraticCurveTo(cx + 10 * s, seatY - 12 * s, seatX - 12 * s, seatY - 14 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (tier >= 4) {
      // Scalloped secondary plumage arcs + dark primary flight feather tips
      ctx.strokeStyle = labId === 'openai' ? '#0f172a' : '#475569';
      ctx.lineWidth = 1.6 * s;
      for (let f = 0; f < 3; f++) {
        ctx.beginPath();
        ctx.arc(seatX + (4 + f * 11) * s, seatY - 20 * s, 7 * s, 0.2, Math.PI * 0.85);
        ctx.stroke();
      }
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.ellipse(headX + 10 * s, headY - 9 * s, 8 * s, 3.8 * s, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Eye & OpenAI Tier 5 translucent cyan cycling visor
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(headCx + 4 * s, headCy - 3 * s, 2.5 * s, 0, Math.PI * 2);
    ctx.fill();
    if (tier === 5 && labId === 'openai') {
      ctx.fillStyle = 'rgba(45, 212, 191, 0.55)';
      ctx.strokeStyle = '#5eead4';
      ctx.lineWidth = 1.5 * s;
      ctx.beginPath();
      ctx.roundRect(headCx - 2 * s, headCy - 8 * s, 15 * s, 8 * s, 4 * s);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}
