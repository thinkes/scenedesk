import { annotate, request, subjectAt, technique } from '/@scenedesk/library/gallery/parts.js';

const r = request(import.meta.url);
export const SUBJECT = { x: 0.5, y: 0.5 };

export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  const subject = subjectAt(k, r, SUBJECT);
  const panel = (ff, b, which) => k.window({ key: `cmp-${which}`, x: b.x + b.w * 0.06, y: b.y + b.h * 0.1, w: b.w * 0.88, h: b.h * 0.78, title: which === 'after' ? 'automated' : 'manual', rows: which === 'after' ? ['1-click publish', 'All checks pass'] : ['Manual timeline', 'Manual export'], activeRow: 0 });
  if (technique(f, k, r, panel)) return;
  if (r.scene === 'a') {
    k.window({ key: 'a-w', title: 'studio.app', rows: ['Import clips', 'Sync beats', 'Deliver'], activeRow: 0 });
    return;
  }
  if (r.scene === 'b') {
    k.window({ key: 'b-w', title: 'release.mp4', rows: ['1080p mastered', 'Subtitles aligned', 'Ready to publish'], activeRow: 2 });
    return;
  }
  k.steps({ key: 'g-st', items: ['Import', 'Direct', 'Deliver'], active: 1 });
  k.window({ key: 'g-w', title: 'scenedesk studio', rows: ['Multi-genre style engine', 'Deterministic clip layer', 'Automated film checks'], activeRow: 1 });
  k.cursor({ key: 'g-cur', from: [w * 0.25, h * 0.65], to: [w * 0.48, h * 0.48], p: Math.min(1, f.lt / 1.5) });
  annotate(f, k, r, subject, h * 0.16, { seal: 'NEW' });
}
