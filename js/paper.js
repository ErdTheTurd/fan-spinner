/** Seeded-ish wobble for hand-cut edges */
export function wobble(n, amp = 2, seed = 0) {
  return n + Math.sin(n * 0.7 + seed) * amp * 0.15;
}

export function irregularRect(ctx, x, y, w, h, seed = 0) {
  ctx.beginPath();
  const pts = [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ];
  for (let i = 0; i < pts.length; i++) {
    const [px, py] = pts[i];
    const [nx, ny] = pts[(i + 1) % pts.length];
    const mx = (px + nx) / 2 + Math.sin(seed + i) * 1.5;
    const my = (py + ny) / 2 + Math.cos(seed + i * 1.3) * 1.5;
    if (i === 0) ctx.moveTo(wobble(px, 2, seed), wobble(py, 2, seed + 1));
    ctx.quadraticCurveTo(mx, my, wobble(nx, 2, seed + i), wobble(ny, 2, seed + i + 2));
  }
  ctx.closePath();
}

export function paperLayer(ctx, draw, { x = 0, y = 0, shadow = true, seed = 0 } = {}) {
  ctx.save();
  ctx.translate(x, y);
  if (shadow) {
    ctx.save();
    ctx.translate(3, 4);
    ctx.globalAlpha = 0.22;
    draw(ctx, true);
    ctx.restore();
  }
  draw(ctx, false);
  ctx.restore();
}

export const SKIN_TONES = [
  { id: "peach", hex: "#f5d4c1" },
  { id: "warm", hex: "#e8b796" },
  { id: "tan", hex: "#c68642" },
  { id: "brown", hex: "#8d5524" },
  { id: "deep", hex: "#5c3d2e" },
  { id: "olive", hex: "#b8956a" },
];

export const HAIR_STYLES = ["none", "spikes", "bob", "curls", "pony"];
export const EYE_STYLES = ["dot", "wide", "sleepy"];
export const MOUTH_STYLES = ["smile", "o", "line"];
export const BODY_SHAPES = ["round", "tall", "pear"];

export const OUTFITS = {
  tops: [
    { id: "tee-rust", label: "Rust tee", unlock: 0 },
    { id: "stripe-sky", label: "Sky stripes", unlock: 150 },
    { id: "vest-paper", label: "Paper vest", unlock: 400 },
  ],
  bottoms: [
    { id: "shorts-teal", label: "Teal shorts", unlock: 0 },
    { id: "overalls", label: "Overalls", unlock: 250 },
    { id: "skirt-dot", label: "Dot skirt", unlock: 500 },
  ],
  hats: [
    { id: "none", label: "Bare", unlock: 0 },
    { id: "cap-yellow", label: "Sun cap", unlock: 200 },
    { id: "beret", label: "Beret", unlock: 450 },
  ],
  accessories: [
    { id: "none", label: "None", unlock: 0 },
    { id: "scarf", label: "Scarf", unlock: 300 },
    { id: "badge", label: "Brave badge", unlock: 600 },
  ],
};