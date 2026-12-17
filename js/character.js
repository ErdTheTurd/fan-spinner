import { blitSprite, loadSprite } from "./spritemap.js";
import { SKIN_TONES, HAIR_COLORS, PAL } from "./palette.js";

const syncCache = new Map();

const CHAR_FILES = [
  "body_round", "body_tall", "body_wide",
  "hair_bob", "hair_spikes", "hair_curls", "hair_pony",
  "top_tee-rust", "top_windbreaker", "top_jersey", "top_overalls-top",
  "top_stripe-sky", "top_vest-teal",
  "bottom_shorts-teal", "bottom_jeans", "bottom_skirt-plaid", "bottom_skirt-dot", "bottom_overalls",
  "hat_backwards-cap", "hat_scrunchie", "hat_cap", "hat_beanie",
];

export async function warmCharacterCache() {
  await Promise.all(
    CHAR_FILES.map(async (f) => {
      try {
        syncCache.set(f, await loadSprite(`sprites/char/${f}.txt`));
      } catch (e) {
        console.warn("missing sprite", f, e);
      }
    })
  );
}

function skinRemap(id) {
  return (SKIN_TONES.find((s) => s.id === id) || SKIN_TONES[1]).map;
}

function hairRemap(id) {
  const ramps = {
    brown: { "1": "1", "2": "2", "3": "3", "4": "4" },
    black: { "1": "1", "2": "1", "3": "2", "4": "2" },
    auburn: { "1": "2", "2": "N", "3": "N", "4": "O" },
    blond: { "1": "4", "2": "5", "3": "6", "4": "9" },
  };
  return ramps[id] || ramps.brown;
}

function drawFace(ctx, eyes, mouth) {
  const px = (u, v, col, w = 1, h = 1) => {
    ctx.fillStyle = col;
    ctx.fillRect(u, v, w, h);
  };
  if (eyes === "dot") {
    px(12, 10, PAL["1"]);
    px(18, 10, PAL["1"]);
  } else if (eyes === "wide") {
    px(11, 9, PAL["9"], 3, 3);
    px(17, 9, PAL["9"], 3, 3);
    px(12, 10, PAL["1"]);
    px(18, 10, PAL["1"]);
    px(11, 9, PAL.J); // catchlight
  } else {
    px(11, 10, PAL["1"], 3, 1);
    px(17, 10, PAL["1"], 3, 1);
  }
  if (mouth === "smile") {
    px(13, 14, PAL["1"]);
    px(14, 15, PAL["1"], 2, 1);
    px(16, 14, PAL["1"]);
  } else if (mouth === "o") {
    px(14, 14, PAL["1"], 2, 2);
  } else {
    px(13, 14, PAL["1"], 4, 1);
  }
}

export function paintCharacter(ctx, ox, oy, character, outfit, _scale = 1, time = 0) {
  const bob = Math.round(Math.sin((time || 0) * 0.005) * 1);
  const skin = skinRemap(character.skin);
  const body = syncCache.get(`body_${character.body}`) || syncCache.get("body_round");
  blitSprite(ctx, body, ox, oy + bob, { remaps: [skin] });

  const bottom = syncCache.get(`bottom_${outfit.bottom}`);
  if (bottom) blitSprite(ctx, bottom, ox, oy + bob, { remaps: [skin] });

  const top = syncCache.get(`top_${outfit.top}`);
  if (top) blitSprite(ctx, top, ox, oy + bob, { remaps: [skin] });

  if (character.hairStyle && character.hairStyle !== "none") {
    const hair = syncCache.get(`hair_${character.hairStyle}`);
    if (hair) blitSprite(ctx, hair, ox, oy + bob, { remaps: [hairRemap(character.hairColor)] });
  }

  ctx.save();
  ctx.translate(ox, oy + bob);
  drawFace(ctx, character.eyes, character.mouth);
  ctx.restore();

  if (outfit.hat && outfit.hat !== "none") {
    const hat = syncCache.get(`hat_${outfit.hat}`);
    if (hat) blitSprite(ctx, hat, ox, oy + bob);
  }

  if (outfit.accessory === "sneakers") {
    ctx.fillStyle = PAL.N;
    ctx.fillRect(ox + 11, oy + 45 + bob, 5, 2);
    ctx.fillRect(ox + 16, oy + 45 + bob, 5, 2);
    ctx.fillStyle = PAL.J;
    ctx.fillRect(ox + 12, oy + 45 + bob, 2, 1);
    ctx.fillRect(ox + 17, oy + 45 + bob, 2, 1);
  }
}

export function mountPreview(el, character, outfit, time = 0) {
  const scale = 5;
  const w = 32 * scale + 28;
  const h = 48 * scale + 28;
  let c = el;
  if (el.tagName !== "CANVAS") {
    c = document.createElement("canvas");
    el.replaceChildren(c);
  }
  c.width = w;
  c.height = h;
  c.className = "preview";
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  // sunny corner: wall, carpet, window light, tiny plant
  ctx.fillStyle = PAL["8"];
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = PAL.A;
  ctx.fillRect(0, Math.floor(h * 0.7), w, h);
  ctx.fillStyle = PAL.B;
  for (let x = 0; x < w; x += 4) {
    if ((x / 4) % 2 === 0) ctx.fillRect(x, Math.floor(h * 0.7), 2, 2);
  }
  // window light (asymmetric)
  ctx.fillStyle = PAL["9"];
  ctx.fillRect(w - 34, 10, 20, 48);
  ctx.fillStyle = PAL.P;
  ctx.fillRect(w - 32, 12, 16, 44);
  ctx.fillStyle = PAL["9"];
  for (let i = 0; i < 5; i++) ctx.fillRect(w - 30, 16 + i * 8, 12, 2);
  // plant
  ctx.fillStyle = PAL.K;
  ctx.fillRect(6, Math.floor(h * 0.7) - 28, 14, 20);
  ctx.fillStyle = PAL.L;
  ctx.fillRect(8, Math.floor(h * 0.7) - 24, 10, 14);
  ctx.fillStyle = PAL["4"];
  ctx.fillRect(8, Math.floor(h * 0.7) - 8, 10, 8);

  const tmp = document.createElement("canvas");
  tmp.width = 32;
  tmp.height = 48;
  const tctx = tmp.getContext("2d");
  tctx.imageSmoothingEnabled = false;
  paintCharacter(tctx, 0, 0, character, outfit, 1, time);
  ctx.drawImage(tmp, 0, 0, 32, 48, 14, 10, 32 * scale, 48 * scale);
  return c;
}
