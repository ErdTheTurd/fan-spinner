import { PAL } from "./palette.js";

export const W = 384;
export const H = 216;

/** Parse a sprite: array of strings using palette keys. '.' or '0' = transparent */
export function parseSprite(rows) {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const pixels = new Array(w * h).fill(null);
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === "." || ch === " " || ch === "0") continue;
      pixels[y * w + x] = PAL[ch] || null;
    }
  }
  return { w, h, pixels };
}

const spriteCache = new Map();

export function getSprite(key, rows) {
  if (spriteCache.has(key)) return spriteCache.get(key);
  const s = parseSprite(rows);
  spriteCache.set(key, s);
  return s;
}

export function blit(ctx, sprite, dx, dy, { flipX = false, replace = null } = {}) {
  const { w, h, pixels } = sprite;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let c = pixels[y * w + x];
      if (!c) continue;
      if (replace && replace[c]) c = replace[c];
      const sx = flipX ? w - 1 - x : x;
      ctx.fillStyle = c;
      ctx.fillRect(dx + sx, dy + y, 1, 1);
    }
  }
}

export function fillRect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x | 0, y | 0, w | 0, h | 0);
}

export function ditherRect(ctx, x, y, w, h, c1, c2) {
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      ctx.fillStyle = (px + py) % 2 === 0 ? c1 : c2;
      ctx.fillRect(x + px, y + py, 1, 1);
    }
  }
}

/** 9-slice-ish pixel panel */
export function drawPanel(ctx, x, y, w, h, { fill = "#333c57", edge = "#94b0c2", shadow = "#0d0d12" } = {}) {
  fillRect(ctx, x + 1, y + 1, w, h, shadow);
  fillRect(ctx, x, y, w, h, edge);
  fillRect(ctx, x + 1, y + 1, w - 2, h - 2, fill);
  // highlight
  fillRect(ctx, x + 1, y + 1, w - 2, 1, "#566c86");
  fillRect(ctx, x + 1, y + 1, 1, h - 2, "#566c86");
}

/** Tiny 5x7 bitmap font (caps + digits + punctuation) — hand-made */
const GLYPHS = {
  " ": [],
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10001", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  ".": ["00000", "00000", "00000", "00000", "00000", "00100", "00100"],
  ",": ["00000", "00000", "00000", "00000", "00100", "00100", "01000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00010", "00100", "00000", "00100"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  '"': ["01010", "01010", "00000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  ":": ["00000", "00100", "00100", "00000", "00100", "00100", "00000"],
  "/": ["00001", "00010", "00100", "01000", "10000", "00000", "00000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
};

export function measureText(text, scale = 1) {
  return text.length * (6 * scale);
}

export function drawText(ctx, text, x, y, color = "#f4f4f4", scale = 1) {
  const s = String(text).toUpperCase();
  let cx = x | 0;
  const cy = y | 0;
  ctx.fillStyle = color;
  for (const ch of s) {
    const g = GLYPHS[ch] || GLYPHS["?"];
    for (let row = 0; row < g.length; row++) {
      const bits = g[row];
      for (let col = 0; col < bits.length; col++) {
        if (bits[col] === "1") {
          ctx.fillRect(cx + col * scale, cy + row * scale, scale, scale);
        }
      }
    }
    cx += 6 * scale;
  }
  return cx - x;
}

export function wrapText(text, maxChars) {
  const words = String(text).toUpperCase().split(/\s+/);
  const lines = [];
  let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length > maxChars) {
      if (line) lines.push(line);
      line = w;
    } else {
      line = (line + " " + w).trim();
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** Create display canvas that integer-scales internal buffer */
export function setupScaledCanvas(displayCanvas, buffer) {
  const dpr = 1; // we control scale ourselves
  function layout() {
    const parent = displayCanvas.parentElement || document.body;
    const maxW = parent.clientWidth || window.innerWidth;
    const maxH = Math.min(window.innerHeight * 0.72, parent.clientHeight || window.innerHeight);
    const scale = Math.max(1, Math.floor(Math.min(maxW / W, maxH / H)));
    displayCanvas.width = W * scale;
    displayCanvas.height = H * scale;
    displayCanvas.style.width = `${W * scale}px`;
    displayCanvas.style.height = `${H * scale}px`;
    const ctx = displayCanvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    return { scale, ctx };
  }
  return { layout, W, H };
}

export function present(displayCtx, buffer, scale) {
  displayCtx.imageSmoothingEnabled = false;
  displayCtx.clearRect(0, 0, displayCtx.canvas.width, displayCtx.canvas.height);
  displayCtx.drawImage(buffer, 0, 0, W, H, 0, 0, W * scale, H * scale);
}