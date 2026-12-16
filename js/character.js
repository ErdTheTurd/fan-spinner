import { blitSprite, loadSprite } from "./spritemap.js";
import { SKIN_TONES, HAIR_COLORS, PAL } from "./palette.js";

const syncCache = new Map();

export async function warmCharacterCache() {
  const files = [
    "body_round", "body_tall", "body_wide",
    "hair_bob", "hair_spikes", "hair_curls", "hair_pony",
    "top_tee-rust", "top_stripe-sky", "top_vest-teal",
    "bottom_shorts-teal", "bottom_overalls", "bottom_skirt-dot",
    "hat_cap", "hat_beanie",
  ];
  await Promise.all(
    files.map(async (f) => {
      syncCache.set(f, await loadSprite(`sprites/char/${f}.txt`));
    })
  );
}

function skinRemap(id) {
  return (SKIN_TONES.find((s) => s.id === id) || SKIN_TONES[1]).map;
}

function hairRemap(id) {
  const h = HAIR_COLORS.find((x) => x.id === id) || HAIR_COLORS[0];
  return { "5": h.ch, "6": h.ch, "7": h.ch, "8": h.ch };
}

function drawFace(ctx, eyes, mouth) {
  const px = (u, v, col, w = 1, h = 1) => {
    ctx.fillStyle = col;
    ctx.fillRect(u, v, w, h);
  };
  if (eyes === "dot") {
    px(12, 9, PAL["1"]);
    px(18, 9, PAL["1"]);
  } else if (eyes === "wide") {
    px(11, 8, PAL.c, 3, 3);
    px(17, 8, PAL.c, 3, 3);
    px(12, 9, PAL["1"]);
    px(18, 9, PAL["1"]);
    px(11, 8, PAL["9"]);
  } else {
    px(11, 9, PAL["1"], 3, 1);
    px(17, 9, PAL["1"], 3, 1);
  }
  if (mouth === "smile") {
    px(13, 13, PAL["1"]);
    px(14, 14, PAL["1"], 2, 1);
    px(16, 13, PAL["1"]);
  } else if (mouth === "o") {
    px(14, 13, PAL["1"], 2, 2);
  } else {
    px(13, 13, PAL["1"], 4, 1);
  }
}

/** Paint 32x48 character into ctx at ox,oy (1:1 pixels) */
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

  if (outfit.accessory === "scarf") {
    ctx.fillStyle = PAL.v;
    ctx.fillRect(ox + 11, oy + 20 + bob, 10, 2);
    ctx.fillRect(ox + 19, oy + 22 + bob, 3, 8);
  }
  if (outfit.accessory === "badge") {
    ctx.fillStyle = PAL.x;
    ctx.fillRect(ox + 20, oy + 24 + bob, 3, 3);
  }
}

export function mountPreview(el, character, outfit, time = 0) {
  const scale = 4;
  const w = 32 * scale + 8;
  const h = 48 * scale + 8;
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
  for (let y = 0; y < h; y += 4) {
    for (let x = 0; x < w; x += 4) {
      ctx.fillStyle = ((x + y) / 4) % 2 ? PAL["3"] : PAL["2"];
      ctx.fillRect(x, y, 4, 4);
    }
  }
  const tmp = document.createElement("canvas");
  tmp.width = 32;
  tmp.height = 48;
  const tctx = tmp.getContext("2d");
  tctx.imageSmoothingEnabled = false;
  paintCharacter(tctx, 0, 0, character, outfit, 1, time);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tmp, 0, 0, 32, 48, 4, 4, 32 * scale, 48 * scale);
  return c;
}
