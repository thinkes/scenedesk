// What the film-language checks read from a film's page, gathered once: the texts on screen at 10 Hz, and the
// shot, camera, transition and asset boxes at every frame (inspect), with the shots and the sound events.
export async function collectFacts(page, { textHz = 10 } = {}) {
  return page.evaluate(({ hz }) => {
    const f = window.film;
    const duration = f.duration;
    const texts = [];
    for (let k = 0; k * (1 / hz) < duration; k++) {
      const t = Math.round((k / hz) * 1000) / 1000;
      texts.push({ t, items: f.texts(t).map(({ id, text, box, role, size, progress, alpha }) => ({ id, text, box, role, size, progress: progress ?? 1, alpha: alpha ?? 1 })) });
    }
    const frames = [];
    const n = Math.round(duration * f.fps);
    for (let k = 0; k <= n; k++) {
      const t = Math.min(k / f.fps, duration);
      const s = f.inspect(t);
      frames.push({
        t, shot: s.shot, scene: s.scene, size: s.size, angle: s.angle, camera: s.camera, transition: s.transition,
        // a picture drawn raw (kit.image) is logged without a box: on screen, but not measured
        assets: s.assets.map((a) => (a.box ? { name: a.name, x: a.box.x, y: a.box.y, h: a.box.h, w: a.box.w, z: a.z } : { name: a.name, z: a.z })),
      });
    }
    return { fps: f.fps, duration, size: f.size, shots: f.shots, events: f.events(), texts, frames, textHz: hz };
  }, { hz: textHz });
}

/**
 * Each text's visible spans: [{ id, text, role, from, to, visible, box, whole }], gaps of one sample bridged.
 * `whole` is { from, to }, the part of the span in which the text was written in full (null if it never was).
 */
export function textSpans(facts, { roles } = {}) {
  const step = 1 / facts.textHz;
  const open = new Map();
  const spans = [];
  const close = (key) => {
    const s = open.get(key);
    spans.push({ ...s, visible: Math.round((s.to - s.from + step) * 1000) / 1000 });
    open.delete(key);
  };
  for (const { t, items } of facts.texts) {
    const seen = new Set();
    for (const it of items) {
      if (roles && !roles.includes(it.role)) continue;
      const key = `${it.id}\0${it.text}`;
      seen.add(key);
      let s = open.get(key);
      if (s && t - s.to <= step * 2 + 1e-6) s.to = t;
      else {
        if (s) close(key);
        s = { id: it.id, text: it.text, role: it.role, from: t, to: t, box: it.box, size: it.size, whole: null };
        open.set(key, s);
      }
      if ((it.progress ?? 1) >= 0.999) {
        if (s.whole) s.whole.to = t;
        else s.whole = { from: t, to: t };
      }
    }
    for (const key of [...open.keys()]) if (!seen.has(key) && t - open.get(key).to > step * 2 + 1e-6) close(key);
  }
  for (const key of [...open.keys()]) close(key);
  return spans.sort((a, b) => a.from - b.from);
}
