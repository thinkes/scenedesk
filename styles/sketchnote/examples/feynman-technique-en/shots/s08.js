// Shot 8 (l09–l10): Feynman's notebook & the full one-page sketchnote summary (camera pulls back via summary-pull).
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  k.banner({ key: 's8-ban', x: w / 2, y: s.y + s.h * 0.1, text: 'TEST WHAT YOU KNOW', size: h * 0.052, fill: 'accent', p: f.between(0.2, 1.1) });
  k.divider({ key: 's8-div', x: s.x + s.w * 0.06, y: s.y + s.h * 0.22, w: s.w * 0.88, kind: 'wave', p: f.between(0.6, 1.4) });

  // The planned 2x2 summary layout of the whole film on one notebook page
  const b1 = k.box({ key: 's8-b1', kind: 'round', x: s.x + s.w * 0.04, y: s.y + s.h * 0.28, w: s.w * 0.4, h: s.h * 0.26, title: '1. Plain Words', size: h * 0.06, weight: 700, p: f.between(1.0, 2.0) });
  const b2 = k.box({ key: 's8-b2', kind: 'round', x: s.x + s.w * 0.54, y: s.y + s.h * 0.28, w: s.w * 0.4, h: s.h * 0.26, title: '2. Spot Gaps', size: h * 0.06, weight: 700, tint: 'highlight', p: f.between(1.8, 2.8) });
  const b3 = k.box({ key: 's8-b3', kind: 'round', x: s.x + s.w * 0.04, y: s.y + s.h * 0.64, w: s.w * 0.4, h: s.h * 0.26, title: '3. Re-read Source', size: h * 0.06, weight: 700, p: f.between(2.6, 3.6) });
  const b4 = k.box({ key: 's8-b4', kind: 'round', x: s.x + s.w * 0.54, y: s.y + s.h * 0.64, w: s.w * 0.4, h: s.h * 0.26, title: '4. One Page', size: h * 0.06, weight: 700, tint: 'accent', p: f.between(3.4, 4.4) });

  k.connect({ key: 's8-c1', from: b1, to: b2, bend: -0.06, p: f.between(1.8, 2.5) });
  k.connect({ key: 's8-c2', from: b2, to: b3, bend: 0.08, p: f.between(2.6, 3.3) });
  k.connect({ key: 's8-c3', from: b3, to: b4, bend: -0.06, p: f.between(3.4, 4.1) });

  k.person({ key: 's8-p', x: s.x + s.w * 0.11, y: s.y + s.h * 0.19, h: s.h * 0.20, pose: 'cheer', mood: 'happy', tint: 'accent', p: f.between(5.0, 6.2) });
  k.mark('seal', { key: 's8-seal', x: s.x + s.w * 0.90, y: s.y + s.h * 0.09, size: h * 0.052, text: 'OWN IT', p: f.between(6.5, 7.6) });
}
