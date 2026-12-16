import { PAL } from "./palette.js";

const cache = new Map();
const loading = new Map();

export function parseGrid(text) {
  const rows = text.replace(/\r/g, "").trimEnd().split("\n").filter((l) => l.length);
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const pixels = new Array(w * h).fill(null);
  for (let y = 0; y < h; y++) {
    const row = rows[y].padEnd(w, ".");
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === "." || ch === " " || ch === "0") continue;
      pixels[y * w + x] = ch;
    }
  }
  return { w, h, pixels };
}

export async function loadSprite(path) {
  if (cache.has(path)) return cache.get(path);
  if (loading.has(path)) return loading.get(path);
  const p = fetch(`${path}?v=handmade2`)
    .then((r) => {
      if (!r.ok) throw new Error("missing " + path);
      return r.text();
    })
    .then((t) => {
      const s = parseGrid(t);
      cache.set(path, s);
      loading.delete(path);
      return s;
    });
  loading.set(path, p);
  return p;
}

export async function loadMany(paths) {
  const out = {};
  await Promise.all(
    paths.map(async (p) => {
      out[p] = await loadSprite(p);
    })
  );
  return out;
}

/** Resolve palette char through optional remap tables (skin, sleeve, glove) */
function resolveColor(ch, remaps) {
  let c = ch;
  if (remaps) {
    for (const m of remaps) {
      if (m && m[c] !== undefined) c = m[c];
    }
  }
  return PAL[c] || null;
}

export function blitSprite(ctx, sprite, dx, dy, { flipX = false, remaps = null, alpha = 1 } = {}) {
  if (!sprite) return;
  const { w, h, pixels } = sprite;
  const prev = ctx.globalAlpha;
  if (alpha !== 1) ctx.globalAlpha = alpha;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = pixels[y * w + x];
      if (!ch) continue;
      const col = resolveColor(ch, remaps);
      if (!col) continue;
      const sx = flipX ? w - 1 - x : x;
      ctx.fillStyle = col;
      ctx.fillRect((dx + sx) | 0, (dy + y) | 0, 1, 1);
    }
  }
  ctx.globalAlpha = prev;
}

/** Bake sprite to ImageData canvas for fast Mode-7 sampling */
export function spriteToCanvas(sprite, remaps = null) {
  const c = document.createElement("canvas");
  c.width = sprite.w;
  c.height = sprite.h;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  blitSprite(ctx, sprite, 0, 0, { remaps });
  return c;
}

export function sampleCanvas(imgData, w, h, u, v) {
  // wrap
  let x = ((u % w) + w) % w;
  let y = ((v % h) + h) % h;
  x |= 0;
  y |= 0;
  const i = (y * w + x) * 4;
  if (imgData.data[i + 3] < 10) return null;
  return `rgba(${imgData.data[i]},${imgData.data[i + 1]},${imgData.data[i + 2]},1)`;
}
