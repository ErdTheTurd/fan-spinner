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
  // Keep a 3–4 step ramp so bob/spikes read as hair, not a flat helmet.
  const ramps = {
    brown: { a: "1", b: "a", c: "b", d: "c", e: "d" },
    black: { a: "1", b: "1", c: "2", d: "a", e: "b" },
    auburn: { a: "a", b: "w", c: "w", d: "x", e: "f" },
    blond: { a: "c", b: "d", c: "e", d: "f", e: "9" },
    teal: { a: "1", b: "t", c: "t", d: "u", e: "v" },
  };
  return ramps[id] || ramps.brown;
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
    px(11, 8, PAL["8"], 3, 3);
    px(17, 8, PAL["8"], 3, 3);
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

export function paintCharacter(ctx, ox, oy, character, outfit, _scale = 1, time = 0) {
  const bob = Math.round(Math.sin((time || 0) * 0.005) * 1);
  const skin = skinRemap(character.skin);
  const body = syncCache.get(`body_${character.body}`) || syncCache.get("body_round");
  blitSprite(ctx, body, ox, oy + bob, { remaps: [skin] });

  const bottomKey = `bottom_${outfit.bottom}`;
  const bottom = syncCache.get(bottomKey);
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
    ctx.fillStyle = PAL.w;
    ctx.fillRect(ox + 10, oy + 45 + bob, 5, 2);
    ctx.fillRect(ox + 17, oy + 45 + bob, 5, 2);
  }
  if (outfit.accessory === "walkman") {
    ctx.fillStyle = PAL["2"];
    ctx.fillRect(ox + 20, oy + 26 + bob, 5, 4);
    ctx.fillStyle = PAL.w;
    ctx.fillRect(ox + 21, oy + 27 + bob, 2, 1);
  }
}

export function mountPreview(el, character, outfit, time = 0) {
  const scale = 4;
  const w = 32 * scale + 16;
  const h = 48 * scale + 16;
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
  // sunny bedroom corner: flat fills, lived-in props
  ctx.fillStyle = PAL["7"];
  ctx.fillRect(0, 0, w, Math.floor(h * 0.58));
  ctx.fillStyle = PAL.d;
  ctx.fillRect(0, Math.floor(h * 0.58), w, h);
  // carpet edge strip (uneven)
  ctx.fillStyle = PAL.s;
  ctx.fillRect(0, Math.floor(h * 0.58), w, 3);
  ctx.fillStyle = PAL.r;
  ctx.fillRect(12, Math.floor(h * 0.58) + 1, 18, 1);
  // window with blinds (flat yellow bars)
  ctx.fillStyle = PAL.y;
  ctx.fillRect(w - 42, 6, 34, 52);
  ctx.fillStyle = PAL["9"];
  for (let i = 0; i < 6; i++) ctx.fillRect(w - 40, 10 + i * 8, 30, 3);
  ctx.fillStyle = PAL["2"];
  ctx.fillRect(w - 42, 6, 34, 2);
  // crooked picture frame
  ctx.fillStyle = PAL.c;
  ctx.fillRect(10, 14, 22, 18);
  ctx.fillStyle = PAL["8"];
  ctx.fillRect(12, 16, 18, 14);
  ctx.fillStyle = PAL.t;
  ctx.fillRect(14, 18, 8, 8);
  ctx.fillStyle = PAL.w;
  ctx.fillRect(24, 20, 4, 6);
  // houseplant pot
  ctx.fillStyle = PAL.t;
  ctx.fillRect(4, Math.floor(h * 0.58) - 22, 10, 14);
  ctx.fillStyle = PAL.c;
  ctx.fillRect(5, Math.floor(h * 0.58) - 10, 8, 8);
  // dust mote dots (flat pixels)
  ctx.fillStyle = PAL["8"];
  ctx.fillRect(w - 50, 28, 1, 1);
  ctx.fillRect(w - 46, 40, 1, 1);
  ctx.fillRect(w - 54, 36, 1, 1);

  const tmp = document.createElement("canvas");
  tmp.width = 32;
  tmp.height = 48;
  const tctx = tmp.getContext("2d");
  tctx.imageSmoothingEnabled = false;
  paintCharacter(tctx, 0, 0, character, outfit, 1, time);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(tmp, 0, 0, 32, 48, 8, 8, 32 * scale, 48 * scale);
  return c;
}
