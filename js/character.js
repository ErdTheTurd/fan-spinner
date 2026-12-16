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
    brown: { "1": "1", "2": "2", "3": "3", a: "2", b: "2", c: "3", d: "3", e: "4" },
    black: { "1": "1", "2": "1", "3": "2", a: "1", b: "1", c: "2", d: "2", e: "2" },
    auburn: { "1": "2", "2": "e", "3": "e", a: "e", b: "e", c: "e", d: "4", e: "4" },
    blond: { "1": "3", "2": "4", "3": "4", a: "4", b: "4", c: "4", d: "6", e: "6" },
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
    px(11, 9, PAL["6"], 3, 3);
    px(17, 9, PAL["6"], 3, 3);
    px(12, 10, PAL["1"]);
    px(18, 10, PAL["1"]);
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
    ctx.fillStyle = PAL.e;
    ctx.fillRect(ox + 11, oy + 45 + bob, 5, 2);
    ctx.fillRect(ox + 16, oy + 45 + bob, 5, 2);
  }
}

export function mountPreview(el, character, outfit, time = 0) {
  const scale = 5;
  const w = 32 * scale + 24;
  const h = 48 * scale + 24;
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
  // plain cream + floor band only
  ctx.fillStyle = PAL["5"];
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = PAL["7"];
  ctx.fillRect(0, Math.floor(h * 0.72), w, h);

  const tmp = document.createElement("canvas");
  tmp.width = 32;
  tmp.height = 48;
  const tctx = tmp.getContext("2d");
  tctx.imageSmoothingEnabled = false;
  paintCharacter(tctx, 0, 0, character, outfit, 1, time);
  ctx.drawImage(tmp, 0, 0, 32, 48, 12, 8, 32 * scale, 48 * scale);
  return c;
}
