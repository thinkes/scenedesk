// Camera moves (§6.14): the subject plane pans at most a seventh of the frame width a second (× fps / 24), so
// the picture never judders or blurs. A breach inside a key marked `follow` (keeping pace with something that
// moves) is a warning. The result also lists every move with its reason, to be read at the animatic gate.
import { pageFactsFor } from './page.mjs';

export function cameraCheck(film, facts) {
  const maxPanShare = film?.settings?.checks?.camera?.maxPanShare ?? 1 / 7;
  const limit = facts.size.w * maxPanShare * (facts.fps / 24);
  const breaches = [];
  const moves = [];
  let run = null;
  for (let k = 1; k < facts.frames.length; k++) {
    const a = facts.frames[k - 1];
    const b = facts.frames[k];
    if (!a.camera || !b.camera) continue;
    if (b.camera.moving) {
      if (run && run.shot === b.shot && run.why === b.camera.why) run.to = b.t;
      else {
        run = { shot: b.shot, from: a.t, to: b.t, why: b.camera.why ?? '(no reason given)' };
        moves.push(run);
      }
    } else run = null;
    if (a.shot !== b.shot) continue;
    const sx = (c) => [c.x / (1 - c.push), c.y / (1 - c.push)];
    const [ax, ay] = sx(a.camera);
    const [bx, by] = sx(b.camera);
    const speed = Math.hypot(bx - ax, by - ay) * facts.fps;
    if (speed > limit + 1e-6) {
      const last = breaches.at(-1);
      if (last && last.shot === b.shot && b.t - last.to <= 1.5 / facts.fps) {
        last.to = b.t;
        last.speed = Math.max(last.speed, Math.round(speed));
        last.follow = last.follow && b.camera.follow;
      } else breaches.push({ shot: b.shot, from: a.t, to: b.t, speed: Math.round(speed), limit: Math.round(limit), follow: Boolean(b.camera.follow) });
    }
  }
  const hard = breaches.filter((x) => !x.follow);
  const soft = breaches.filter((x) => x.follow);
  const say = (x) => `${x.shot} at ${x.from.toFixed(2)}–${x.to.toFixed(2)} s pans ${x.speed} px/s (at most ${x.limit})`;
  return {
    name: 'camera',
    status: hard.length ? 'fail' : soft.length ? 'warn' : 'pass',
    summary: hard.length ? `too fast: ${hard.map(say).join('; ')}` : soft.length ? `fast, while following: ${soft.map(say).join('; ')}` : `${moves.length} move(s), all within ${Math.round(limit)} px/s`,
    items: [...breaches.map((x) => ({ kind: 'breach', ...x })), ...moves.map((m) => ({ kind: 'move', ...m, from: Math.round(m.from * 100) / 100, to: Math.round(m.to * 100) / 100 }))],
  };
}

export async function run(film, ctx = {}) {
  return cameraCheck(film, ctx.facts ?? (await pageFactsFor(film)));
}
