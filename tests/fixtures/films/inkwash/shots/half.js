const tone = Number(new URL(import.meta.url).searchParams.get('tone') ?? 0.5);
export function draw(f) {
  f.kit.wash({ key: 'all', x: -20, y: -20, w: f.size.w + 40, h: f.size.h + 40, tone, soft: 0 });
}
