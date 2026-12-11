// Shot 8 (l09–l10): the whole page. The four steps are drawn again as the camera pulls back; then, each as it is
// said, Feynman's notebook under the page, the seal that says you own it, and a blank page with a pencil for the
// viewer's turn. Nothing stands still for long before the last held breath.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  k.banner({ key: 's8-ban', x: w / 2, y: s.y + s.h * 0.1, text: 'TEST WHAT YOU KNOW', size: h * 0.052, fill: 'accent', p: f.between(0.2, 1.1) });
  k.divider({ key: 's8-div', x: s.x + s.w * 0.06, y: s.y + s.h * 0.22, w: s.w * 0.88, kind: 'wave', p: f.between(0.6, 1.4) });

  // the four steps, a quick recap while the camera pulls back: the voice has moved on to Feynman
  const b1 = k.box({ key: 's8-b1', kind: 'round', x: s.x + s.w * 0.04, y: s.y + s.h * 0.28, w: s.w * 0.4, h: s.h * 0.26, title: '1. Plain Words', size: h * 0.06, weight: 700, p: f.between(0.7, 1.3) });
  const b2 = k.box({ key: 's8-b2', kind: 'round', x: s.x + s.w * 0.54, y: s.y + s.h * 0.28, w: s.w * 0.4, h: s.h * 0.26, title: '2. Spot Gaps', size: h * 0.06, weight: 700, tint: 'highlight', p: f.between(1.0, 1.6) });
  const b3 = k.box({ key: 's8-b3', kind: 'round', x: s.x + s.w * 0.04, y: s.y + s.h * 0.64, w: s.w * 0.4, h: s.h * 0.26, title: '3. Re-read Source', size: h * 0.06, weight: 700, p: f.between(1.3, 1.9) });
  const b4 = k.box({ key: 's8-b4', kind: 'round', x: s.x + s.w * 0.54, y: s.y + s.h * 0.64, w: s.w * 0.4, h: s.h * 0.26, title: '4. One Page', size: h * 0.06, weight: 700, tint: 'accent', p: f.between(1.6, 2.2) });

  k.connect({ key: 's8-c1', from: b1, to: b2, bend: -0.06, p: f.between(1.2, 1.6) });
  k.connect({ key: 's8-c2', from: b2, to: b3, bend: 0.08, p: f.between(1.5, 1.9) });
  k.connect({ key: 's8-c3', from: b3, to: b4, bend: -0.06, p: f.between(1.8, 2.2) });

  // Feynman's notebook, under the third step, in the margin the pull has opened: its cover, then its title as it is
  // said, then a dashed arrow up to the step it feeds (every gap was a map of what to learn next)
  const nb = k.box({ key: 's8-nb', kind: 'box', x: s.x + s.w * 0.13, y: s.y + s.h * 1.08, w: s.w * 0.22, h: s.h * 0.25, tint: 'shade', p: f.between('l09@notebook', 'l09@Things') });
  const spineX = nb.x + nb.w * 0.1;
  // its spine, in the fineliner's width, drawn quietly: the cover is what is heard
  k.stroke([[spineX, nb.y + nb.h * 0.04], [spineX, nb.y + nb.h * 0.96]], { key: 's8-nb-spine', width: Math.max(3, (4.5 * h) / 1080), progress: f.between('l09@called', 'l09@Things'), sound: 'pen' });
  const titled = f.between('l09@called', 'l09@About.end', 'linear');
  k.text('s8-nb-title', "Notebook of Things I Don't Know About", { x: (spineX + nb.x + nb.w) / 2, y: nb.cy, size: h * 0.046, role: 'label', align: 'center', weight: 600, maxWidth: nb.w * 0.78, reveal: titled < 1 ? 'write' : undefined, p: titled < 1 ? titled : undefined });
  k.connect({ key: 's8-c4', from: nb, to: b3, bend: 0.25, dashed: true, p: f.between(f.at('l09@map') - 0.2, 'l09@next.end') });

  // "you do not own it yet": the seal lands on "own"
  k.mark('seal', { key: 's8-seal', x: s.x + s.w * 0.90, y: s.y + s.h * 0.09, size: h * 0.052, text: 'OWN IT', p: f.between(f.at('l10@own') - 0.15, f.at('l10@own') + 0.6) });
  // "pick one idea today": the person, arms up
  k.person({ key: 's8-p', x: s.x + s.w * 0.11, y: s.y + s.h * 0.19, h: s.h * 0.20, pose: 'cheer', mood: 'happy', tint: 'accent', p: f.between(f.at('l10@Pick'), f.at('l10@Pick') + 1.0) });
  // "test it on a blank page": a blank sheet under the fourth step, and a pencil laid on it
  const sheet = k.box({ key: 's8-sheet', kind: 'box', x: s.x + s.w * 0.65, y: s.y + s.h * 1.08, w: s.w * 0.18, h: s.h * 0.25, p: f.between('l10@test', 'l10@blank') });
  k.icon('pencil', { key: 's8-pencil', x: sheet.x + sheet.w * 0.82, y: sheet.y + sheet.h * 0.72, size: h * 0.12, p: f.between('l10@blank', f.at('l10@page.end') + 0.3) });
}
