// The relationship map: who and what are joined, and how (§6.7). Nodes (a figure, a place, a picture or a circle
// with a label) appear at their own moment; edges are drawn as brush strokes with arrowheads, with an optional
// label at their middle. Read it as a chain of causes, or as a family, or as a web of places.
//
//   relationMap(kit, f, { nodes: [{ id, x, y, label, asset?, at, r? }], edges: [{ from, to, label?, at }], p })
//   at: local seconds (the shot's clock) when the node or edge starts to appear; p (default 1) holds the whole
//   map back, so a shot can also reveal it with one number.
const clamp01 = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x);

export function relationMap(kit, f, { nodes = [], edges = [], p = 1, appear = 0.8, labelSize } = {}) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const progress = (at) => Math.min(p, clamp01(((f.lt ?? 0) - (at ?? 0)) / appear));
  const size = labelSize ?? Math.round(Math.min(44, kit.safe.h * 0.05));
  for (const e of edges) {
    const a = byId.get(e.from);
    const b = byId.get(e.to);
    if (!a || !b) throw new Error(`relationMap: the edge ${e.from} → ${e.to} names a node that is not there`);
    const ep = progress(e.at ?? Math.max(a.at ?? 0, b.at ?? 0));
    if (ep <= 0) continue;
    // stop short of each node, so the arrow points at it rather than into it
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1;
    const ra = (a.r ?? 56) * 1.15;
    const rb = (b.r ?? 56) * 1.25;
    kit.mark('arrow', { x: a.x + (dx / d) * ra, y: a.y + (dy / d) * ra, x2: b.x - (dx / d) * rb, y2: b.y - (dy / d) * rb, p: ep, key: `map:edge:${e.from}:${e.to}` });
    if (e.label) {
      kit.text(`map:edge:${e.from}:${e.to}`, e.label, { x: (a.x + b.x) / 2 + (dy / d) * size, y: (a.y + b.y) / 2 - (dx / d) * size, size: size * 0.8, role: 'label', align: 'center', reveal: 'write', sound: null, p: clamp01(ep * 1.5 - 0.5) });
    }
  }
  for (const n of nodes) {
    const np = progress(n.at);
    if (np <= 0) continue;
    if (n.asset) kit.asset(n.asset, { x: n.x, y: n.y, h: (n.r ?? 56) * 2.2, reveal: 'paper', p: np, key: `map:${n.id}` });
    else kit.mark('circle', { x: n.x, y: n.y, r: n.r ?? 56, p: np, key: `map:${n.id}` });
    // a small picture drawn by code inside the node (a horse, a figure), revealed with it
    if (!n.asset && typeof n.draw === 'function') n.draw(f, { x: n.x, y: n.y, r: n.r ?? 56, p: np });
    // the node and its name are one thing drawn, and sound once: the name is written in silently (so is an edge's word)
    if (n.label) kit.text(`map:${n.id}`, n.label, { x: n.x, y: n.y + (n.r ?? 56) + size * 1.1, size, role: 'label', align: 'center', reveal: 'write', sound: null, p: clamp01(np * 1.4 - 0.4) });
  }
}
