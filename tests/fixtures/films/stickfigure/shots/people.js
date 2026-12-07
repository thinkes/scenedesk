const POSES = ['stand', 'walk', 'wave', 'point', 'think', 'shrug', 'cheer', 'slump', 'sit'];
const MOODS = ['neutral', 'happy', 'sad', 'worried', 'angry', 'surprised', 'asleep'];
export function draw(f) {
  const k = f.kit;
  const { w, h } = k.size;
  k.ground({ key: 'ground', y: h * 0.9 });
  POSES.forEach((pose, i) => {
    k.figure({ key: `p${i}`, x: w * (0.07 + 0.1 * i), y: h * 0.9, h: h * 0.4, pose, mood: MOODS[i % MOODS.length], t: f.lt, p: f.between(0, 1.5), facing: i % 2 ? -1 : 1, accessory: ['hat', 'glasses', 'hair'][i % 3], label: i === 0 ? 'A' : undefined });
  });
}
