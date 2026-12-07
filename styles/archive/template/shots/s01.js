// The starter's shot: a letter laid on the table, its date ringed in grease pencil, a reference tag pinned beside
// it. Every reference on screen must be real: replace the placeholder with the record's own catalogue number.
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const s = k.safe;
  const doc = k.document({ key: 'letter', kind: 'letter', x: w * 0.42, y: h * 0.5, w: s.w * 0.34, h: s.h * 0.82, rotate: -2, p: f.between(0, 1.2) });
  k.mark('circle', { key: 'date', x: doc.at(doc.w * 0.32, -doc.h * 0.33)[0], y: doc.at(doc.w * 0.32, -doc.h * 0.33)[1], r: s.w * 0.07, p: f.between(1.5, 2.5) });
  const p = k.pin({ key: 'pin', x: w * 0.75, y: h * 0.3, p: f.between(2.2, 2.6) });
  k.tag({ key: 'ref', x: w * 0.77, y: h * 0.42, text: 'REF. TO COME', tie: p, p: f.between(2.4, 3.4) });
}
