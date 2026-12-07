import { sideBySide } from '/@scenedesk/techniques/side-by-side/index.js';

const word = (text) => (f, b) => f.kit.text(`w:${b.side}`, text, { x: b.x + b.w / 2, y: b.y + b.h / 2, size: 40, role: 'label', reveal: 'write', p: b.p });

export function draw(f) {
  sideBySide(f.kit, f, { reveal: 'left-first', p: f.between('l01', 'l01.end'), left: { title: 'They said', draw: word('Bad luck') }, right: { title: 'He said', draw: word('Maybe') } });
}
