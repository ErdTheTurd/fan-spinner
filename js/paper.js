/** Hand-cut paper helpers for canvas + shared outfit/skin catalogs */

export function wobble(n, amp = 2.2, seed = 0) {
  return n + Math.sin(n * 0.73 + seed * 1.7) * amp * 0.18 + Math.cos(n * 0.31 + seed) * amp * 0.08;
}

/** Soft irregular rectangle path (hand-snipped edges) */
export function irregularRect(ctx, x, y, w, h, seed = 0, amp = 2.4) {
  const corners = [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ];
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const [px, py] = corners[i];
    const [nx, ny] = corners[(i + 1) % 4];
    const ox = Math.sin(seed * 1.1 + i * 2.3) * amp;
    const oy = Math.cos(seed * 0.9 + i * 1.7) * amp;
    const mx = (px + nx) / 2 + Math.sin(seed + i * 1.9) * amp * 1.1;
    const my = (py + ny) / 2 + Math.cos(seed + i * 1.4) * amp * 1.1;
    if (i === 0) ctx.moveTo(wobble(px + ox, amp, seed), wobble(py + oy, amp, seed + 1));
    ctx.quadraticCurveTo(mx, my, wobble(nx + ox * 0.4, amp, seed + i + 2), wobble(ny + oy * 0.4, amp, seed + i + 3));
  }
  ctx.closePath();
}

export function irregularEllipse(ctx, cx, cy, rx, ry, seed = 0, amp = 2) {
  ctx.beginPath();
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const jiggle = 1 + Math.sin(seed + i * 1.7) * 0.04 * amp;
    const x = cx + Math.cos(t) * rx * jiggle;
    const y = cy + Math.sin(t) * ry * jiggle;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/** Soft drop-shadow layer then fill + stroke + subtle grain */
export function paperPiece(ctx, pathFn, fill, {
  shadowDx = 3,
  shadowDy = 4,
  shadowAlpha = 0.28,
  stroke = "#2d2926",
  lineWidth = 2,
  grain = true,
  seed = 0,
} = {}) {
  ctx.save();
  // shadow layer (offset duplicate)
  ctx.save();
  ctx.translate(shadowDx, shadowDy);
  ctx.globalAlpha = shadowAlpha;
  pathFn(ctx);
  ctx.fillStyle = "#2d2926";
  ctx.fill();
  ctx.restore();

  pathFn(ctx);
  ctx.fillStyle = fill;
  ctx.fill();
  if (grain) {
    ctx.save();
    ctx.clip();
    ctx.globalAlpha = 0.08;
    for (let i = 0; i < 18; i++) {
      const gx = (Math.sin(seed * 3 + i * 7.1) * 0.5 + 0.5) * 120 - 60;
      const gy = (Math.cos(seed * 2 + i * 5.3) * 0.5 + 0.5) * 140 - 70;
      ctx.fillStyle = i % 2 ? "#ffffff" : "#2d2926";
      ctx.fillRect(gx, gy, 1.2, 1.2);
    }
    ctx.restore();
    pathFn(ctx);
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = "round";
    ctx.stroke();
  }
  ctx.restore();
}

export function paperLayer(ctx, draw, { x = 0, y = 0, shadow = true } = {}) {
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