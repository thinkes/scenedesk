// Bars 11–12 (18.10–22.86 s): clean decisive hero lockup after the impact hit. The proof line is a third of the
// headline's size, the style's rule for a sub-line, so it still reads on a phone.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const p = Math.max(0.35, f.between(0, 0.55));
  k.headline({ key: 's6-h', text: 'SCENEDESK', x: w / 2, y: h * 0.42, size: h * 0.135, accent: 'accent', p });
  k.pill({ key: 's6-p', text: 'DIRECT IN CODE', x: w / 2, y: h * 0.62, fill: '#ff6b4a', color: '#090a0d', p: Math.max(0.35, f.between(0.15, 0.7)) });
  k.text('s6-url', '10 FILM STYLES · ONE CLI', { x: w / 2, y: h * 0.74, size: Math.max(28, h * 0.045), role: 'label', align: 'center', color: k.tokens.ink2, alpha: Math.max(0.35, f.between(0.25, 0.8)) });
  k.rule({ key: 's6-r', x: w * 0.36, y: h * 0.84, w: w * 0.28, color: 'accent', thickness: 3, p: f.between(0.4, 1.1) });
}
