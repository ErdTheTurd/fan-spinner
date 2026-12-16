import { PAL, topMeta } from "./palette.js";

/** Full-body preview ~32x48 composed from parts */
export function drawPortrait(ctx, x, y, character, outfit, scale = 2) {
  const skin = PAL[character.skin] || PAL.B;
  const hair = PAL[character.hairColor] || PAL.G;
  const top = topMeta(outfit.top);
  const sleeve = PAL[top.sleeve] || PAL.Q;

  // shadow dither under feet
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = i % 2 ? "#1a1c2c" : "#0d0d12";
    ctx.fillRect(x + (9 + i) * scale, y + 46 * scale, scale, scale);
  }

  const bodyW = character.body === "wide" ? 14 : character.body === "tall" ? 10 : 12;
  const bodyH = character.body === "tall" ? 18 : character.body === "wide" ? 14 : 16;
  const headY = character.body === "tall" ? 6 : 8;

  // legs
  rect(ctx, x, y, 10, 34, 4, 10, skin, scale);
  rect(ctx, x, y, 18, 34, 4, 10, skin, scale);
  // shoes
  rect(ctx, x, y, 8, 42, 6, 3, PAL["2"], scale);
  rect(ctx, x, y, 18, 42, 6, 3, PAL["2"], scale);

  // body
  rect(ctx, x, y, 16 - bodyW / 2, headY + 12, bodyW, bodyH, skin, scale);

  // bottom outfit
  drawBottom(ctx, x, y, outfit.bottom, bodyW, headY + 12 + Math.floor(bodyH * 0.55), scale);

  // top
  rect(ctx, x, y, 16 - bodyW / 2 - 1, headY + 12, bodyW + 2, Math.floor(bodyH * 0.65), sleeve, scale);
  if (outfit.top === "stripe-sky") {
    for (let i = 0; i < 3; i++) {
      rect(ctx, x, y, 16 - bodyW / 2, headY + 14 + i * 3, bodyW, 1, PAL["6"], scale);
    }
  }
  if (outfit.top === "vest-teal") {
    rect(ctx, x, y, 14, headY + 12, 4, Math.floor(bodyH * 0.65), PAL.M, scale);
  }

  // arms
  rect(ctx, x, y, 16 - bodyW / 2 - 4, headY + 14, 3, 10, sleeve, scale);
  rect(ctx, x, y, 16 + bodyW / 2 + 1, headY + 14, 3, 10, sleeve, scale);
  // hands / gloves
  const hand = gloveColor(outfit.gloves, skin);
  rect(ctx, x, y, 16 - bodyW / 2 - 4, headY + 22, 3, 3, hand, scale);
  rect(ctx, x, y, 16 + bodyW / 2 + 1, headY + 22, 3, 3, hand, scale);

  // neck + head
  rect(ctx, x, y, 14, headY + 10, 4, 3, skin, scale);
  rect(ctx, x, y, 11, headY, 10, 11, skin, scale);

  drawHair(ctx, x, y, character.hairStyle, hair, headY, scale);
  drawFace(ctx, x, y, character.eyes, character.mouth, headY, scale);
  drawHat(ctx, x, y, outfit.hat, headY, scale);

  if (outfit.accessory === "scarf") {
    rect(ctx, x, y, 12, headY + 12, 8, 2, PAL.I, scale);
    rect(ctx, x, y, 18, headY + 14, 3, 6, PAL.I, scale);
  }
  if (outfit.accessory === "badge") {
    rect(ctx, x, y, 20, headY + 16, 3, 3, PAL.K, scale);
  }
}

function rect(ctx, ox, oy, x, y, w, h, color, s) {
  ctx.fillStyle = color;
  ctx.fillRect(ox + x * s, oy + y * s, w * s, h * s);
}

function gloveColor(id, skin) {
  if (id === "work") return PAL["8"];
  if (id === "racing") return PAL.I;
  return skin;
}

function drawBottom(ctx, x, y, id, bodyW, by, s) {
  if (id === "shorts-teal") {
    rect(ctx, x, y, 16 - bodyW / 2 - 1, by, bodyW + 2, 6, PAL.L, s);
  } else if (id === "overalls") {
    rect(ctx, x, y, 16 - bodyW / 2 - 1, by - 4, bodyW + 2, 10, PAL["3"], s);
    rect(ctx, x, y, 13, by - 10, 2, 8, PAL["5"], s);
    rect(ctx, x, y, 17, by - 10, 2, 8, PAL["5"], s);
  } else if (id === "skirt-dot") {
    rect(ctx, x, y, 16 - bodyW / 2 - 2, by, bodyW + 4, 8, PAL.K, s);
    rect(ctx, x, y, 14, by + 3, 1, 1, PAL.Q, s);
    rect(ctx, x, y, 17, by + 4, 1, 1, PAL.Q, s);
    rect(ctx, x, y, 20, by + 3, 1, 1, PAL.Q, s);
  }
}

function drawHair(ctx, x, y, style, color, headY, s) {
  if (style === "none") return;
  if (style === "spikes") {
    for (let i = 0; i < 5; i++) {
      rect(ctx, x, y, 11 + i * 2, headY - 3 - (i % 2), 2, 4 + (i % 2), color, s);
    }
  } else if (style === "bob") {
    rect(ctx, x, y, 10, headY - 2, 12, 5, color, s);
    rect(ctx, x, y, 9, headY + 3, 3, 6, color, s);
    rect(ctx, x, y, 20, headY + 3, 3, 6, color, s);
  } else if (style === "curls") {
    for (let i = 0; i < 4; i++) rect(ctx, x, y, 10 + i * 3, headY - 2, 3, 3, color, s);
  } else if (style === "pony") {
    rect(ctx, x, y, 10, headY - 2, 12, 4, color, s);
    rect(ctx, x, y, 21, headY + 2, 3, 8, color, s);
  }
}

function drawFace(ctx, x, y, eyes, mouth, headY, s) {
  if (eyes === "dot") {
    rect(ctx, x, y, 13, headY + 4, 1, 1, PAL["1"], s);
    rect(ctx, x, y, 18, headY + 4, 1, 1, PAL["1"], s);
  } else if (eyes === "wide") {
    rect(ctx, x, y, 12, headY + 3, 3, 3, PAL["6"], s);
    rect(ctx, x, y, 17, headY + 3, 3, 3, PAL["6"], s);
    rect(ctx, x, y, 13, headY + 4, 1, 1, PAL["1"], s);
    rect(ctx, x, y, 18, headY + 4, 1, 1, PAL["1"], s);
  } else {
    rect(ctx, x, y, 12, headY + 4, 3, 1, PAL["1"], s);
    rect(ctx, x, y, 17, headY + 4, 3, 1, PAL["1"], s);
  }
  if (mouth === "smile") {
    rect(ctx, x, y, 14, headY + 8, 1, 1, PAL["1"], s);
    rect(ctx, x, y, 15, headY + 9, 2, 1, PAL["1"], s);
    rect(ctx, x, y, 17, headY + 8, 1, 1, PAL["1"], s);
  } else if (mouth === "o") {
    rect(ctx, x, y, 15, headY + 8, 2, 2, PAL["1"], s);
  } else {
    rect(ctx, x, y, 14, headY + 8, 4, 1, PAL["1"], s);
  }
}

function drawHat(ctx, x, y, id, headY, s) {
  if (id === "cap") {
    rect(ctx, x, y, 10, headY - 3, 12, 3, PAL.K, s);
    rect(ctx, x, y, 18, headY - 1, 6, 2, PAL.K, s);
  } else if (id === "beanie") {
    rect(ctx, x, y, 10, headY - 4, 12, 5, PAL.I, s);
    rect(ctx, x, y, 14, headY - 6, 4, 2, PAL.I, s);
  }
}

/** FPV hands gripping a blade — outfit sleeves + gloves */
export function drawFpvHands(ctx, grip, strain, outfit, skinCh, t) {
  const skin = PAL[skinCh] || PAL.B;
  const top = topMeta(outfit.top);
  const sleeve = PAL[top.sleeve] || PAL.Q;
  const cuff = PAL[top.cuff] || PAL.R;
  const glove = gloveColor(outfit.gloves, skin);
  const shake = strain > 0.6 ? Math.sin(t * 0.04) * (1 + strain * 2) | 0 : 0;
  const yOff = 150 + shake;

  // blade under hands (local grip bar)
  ctx.fillStyle = PAL.Q;
  ctx.fillRect(40, yOff + 28, 304, 14);
  ctx.fillStyle = PAL.R;
  ctx.fillRect(40, yOff + 28, 304, 3);
  ctx.fillStyle = PAL["8"];
  for (let i = 0; i < 12; i++) ctx.fillRect(50 + i * 26, yOff + 32, 2, 6);

  // left arm/sleeve
  ctx.fillStyle = sleeve;
  ctx.fillRect(48 + shake, yOff + 8, 70, 22);
  ctx.fillStyle = cuff;
  ctx.fillRect(108 + shake, yOff + 10, 14, 18);
  // left hand
  ctx.fillStyle = glove;
  ctx.fillRect(118 + shake, yOff + 18, 28, 18);
  ctx.fillRect(140 + shake, yOff + 14, 8, 10); // thumb
  // knuckles
  ctx.fillStyle = PAL["2"];
  ctx.fillRect(124 + shake, yOff + 22, 2, 2);
  ctx.fillRect(130 + shake, yOff + 22, 2, 2);
  ctx.fillRect(136 + shake, yOff + 22, 2, 2);

  // right arm
  ctx.fillStyle = sleeve;
  ctx.fillRect(266 - shake, yOff + 8, 70, 22);
  ctx.fillStyle = cuff;
  ctx.fillRect(262 - shake, yOff + 10, 14, 18);
  ctx.fillStyle = glove;
  ctx.fillRect(238 - shake, yOff + 18, 28, 18);
  ctx.fillRect(236 - shake, yOff + 14, 8, 10);
  ctx.fillStyle = PAL["2"];
  ctx.fillRect(246 - shake, yOff + 22, 2, 2);
  ctx.fillRect(252 - shake, yOff + 22, 2, 2);
  ctx.fillRect(258 - shake, yOff + 22, 2, 2);

  // strain white knuckles
  if (strain > 0.5) {
    ctx.fillStyle = PAL["6"];
    ctx.fillRect(122 + shake, yOff + 20, 2, 2);
    ctx.fillStyle = PAL.I;
    ctx.fillRect(128 + shake, yOff + 26, 4, 1);
  }
}

export { gloveColor };