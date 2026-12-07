// Shot 2 (l03–l04): cross-section of the forest floor — four strata coloured layer by layer, roots wrapped in fungal threads.
export function draw(f) {
  const k = f.kit;
  const { h } = k.size;
  const s = k.safe;
  const sx = s.x + s.w * 0.04;
  const sy = s.y + s.h * 0.14;
  const sw = s.w * 0.66;
  const sh = s.h * 0.76;
  const bands = k.strata({
    key: 's2-st', x: sx, y: sy, w: sw, h: sh, p: f.between(0.4, 5.5),
    layers: [
      { h: 0.7, color: 'moss', label: 'leaf litter', texture: 'soil' },
      { h: 1.4, color: 'earth', label: 'topsoil', texture: 'soil' },
      { h: 1.3, color: 'sand', label: 'subsoil', texture: 'sand' },
      { h: 1.0, color: 'rock', label: 'bedrock', texture: 'rock' },
    ],
  });
  // roots descending from two trees above into the topsoil, joined by glowing golden-cream fungal hyphae
  const top = bands[0].top;
  const mid = bands[1].top + (bands[1].bottom - bands[1].top) * 0.55;
  k.plant({ key: 's2-r1', kind: 'tree', x: sx + sw * 0.28, y: top, h: s.h * 0.28, roots: 1.15, grow: f.between(1.8, 4.4) });
  k.plant({ key: 's2-r2', kind: 'sprout', x: sx + sw * 0.68, y: top, h: s.h * 0.22, roots: 1.4, grow: f.between(2.2, 4.8) });
  const fp = f.between(4.8, 8.0);
  if (fp > 0) {
    k.stroke([[sx + sw * 0.26, mid], [sx + sw * 0.42, mid + h * 0.04], [sx + sw * 0.56, mid - h * 0.02], [sx + sw * 0.69, mid + h * 0.02]], { key: 's2-hy1', color: 'sun', width: Math.max(3, h * 0.0045), progress: fp });
    k.stroke([[sx + sw * 0.30, mid + h * 0.06], [sx + sw * 0.48, mid + h * 0.09], [sx + sw * 0.66, mid + h * 0.06]], { key: 's2-hy2', color: 'sun', width: Math.max(2.5, h * 0.0035), progress: fp, sound: 'pen' });
    k.stipple({ key: 's2-sp', x: sx + sw * 0.24, y: mid - h * 0.05, w: sw * 0.48, h: h * 0.16, n: 26, r: 3.5, color: 'sun', p: fp });
  }
  k.note({ key: 's2-fn', x: sx + sw + s.w * 0.03, y: sy - s.h * 0.04, text: 'mycorrhizal fungi', to: { x: sx + sw * 0.52, y: mid }, p: f.between(6.2, 7.8) });
}
