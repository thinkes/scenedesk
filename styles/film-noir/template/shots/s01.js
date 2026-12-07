export function draw(f) {
  const k = f.kit;
  const p = Math.min(1, f.lt / 0.8);
  k.shadowRoom({ windowSide: 'left' });
  k.silhouette({ key: 's1-d', kind: 'detective', x: k.size.w * 0.34, y: k.size.h * 0.86, h: k.size.h * 0.48, p });
  k.dossier({
    key: 's1-ds',
    header: 'CASE #409 · 02:14 AM',
    lines: ['LOCATION: HARBOR PIER 7', 'WEATHER: HEAVY RAIN', 'LEAD: UNMARKED KEY'],
    stamp: 'OPEN',
    p: Math.max(0, Math.min(1, (f.lt - 0.15) / 0.8)),
  });
  k.rainWindow({ alpha: 0.55, t: f.lt });
}
