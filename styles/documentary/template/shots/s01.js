export function draw(f) {
  const k = f.kit;
  k.footage({ key: 's1-ft', t: f.lt });
  k.citation({ key: 's1-cit', source: 'Field Recording', year: '2026', p: f.between(0.2, 0.8) });
  k.slate({ key: 's1-sl', number: 'PART I', title: 'On the Record', p: f.between(0.1, 1.0) });
  k.lowerThird({ key: 's1-lt', name: 'Lead Researcher', role: 'Field Study', p: f.between(0.8, 1.8) });
}
