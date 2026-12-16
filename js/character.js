import { irregularRect, irregularEllipse, paperPiece } from "./paper.js";

function bodyMetrics(shape) {
  if (shape === "tall") return { w: 46, h: 68, headY: -28 };
  if (shape === "pear") return { w: 58, h: 56, headY: -24 };
  return { w: 50, h: 60, headY: -26 };
}

function drawLegs(ctx, skin, shape) {
  const footY = shape === "tall" ? 78 : 70;
  // left leg
  paperPiece(ctx, (c) => irregularRect(c, -22, 48, 16, 22, 2.1, 1.8), skin, {
    shadowDx: 2, shadowDy: 3, seed: 2, lineWidth: 1.8,
  });
  // right leg
  paperPiece(ctx, (c) => irregularRect(c, 6, 48, 16, 22, 2.4, 1.8), skin, {
    shadowDx: 2, shadowDy: 3, seed: 3, lineWidth: 1.8,
  });
  // feet (paper soles)
  paperPiece(ctx, (c) => irregularEllipse(c, -14, footY, 14, 7, 4, 1.5), skin, {
    shadowDx: 2, shadowDy: 3, seed: 4, lineWidth: 1.6,
  });
  paperPiece(ctx, (c) => irregularEllipse(c, 14, footY, 14, 7, 5, 1.5), skin, {
    shadowDx: 2, shadowDy: 3, seed: 5, lineWidth: 1.6,
  });
  // little shoe paper strips
  paperPiece(ctx, (c) => irregularRect(c, -26, footY - 2, 24, 8, 6, 1.2), "#5c534a", {
    shadowDx: 1, shadowDy: 2, seed: 6, lineWidth: 1.4,
  });
  paperPiece(ctx, (c) => irregularRect(c, 2, footY - 2, 24, 8, 7, 1.2), "#5c534a", {
    shadowDx: 1, shadowDy: 2, seed: 7, lineWidth: 1.4,
  });
}

function drawArms(ctx, skin, time, gripPose) {
  const flutter = Math.sin((time || 0) * 0.008) * 4;
  const raise = gripPose ? -18 : flutter;
  // left arm (back layer-ish)
  paperPiece(ctx, (c) => {
    c.beginPath();
    c.moveTo(-24, 8);
    c.quadraticCurveTo(-42, 18 + raise * 0.3, -38 + raise * 0.2, 36 + raise * 0.2);
    c.lineTo(-28, 38 + raise * 0.2);
    c.quadraticCurveTo(-30, 16, -18, 12);
    c.closePath();
  }, skin, { shadowDx: 2, shadowDy: 3, seed: 8, lineWidth: 1.6 });

  // right arm (reaching / gripping)
  paperPiece(ctx, (c) => {
    c.beginPath();
    c.moveTo(22, 6);
    c.quadraticCurveTo(40, 4 + raise * 0.5, 48, -6 + raise);
    c.lineTo(42, -12 + raise);
    c.quadraticCurveTo(34, 2, 18, 14);
    c.closePath();
  }, skin, { shadowDx: 2, shadowDy: 3, seed: 9, lineWidth: 1.6 });

  // hands
  paperPiece(ctx, (c) => irregularEllipse(c, -34, 38 + raise * 0.2, 9, 8, 10, 1.4), skin, {
    shadowDx: 2, shadowDy: 2, seed: 10, lineWidth: 1.4,
  });
  paperPiece(ctx, (c) => irregularEllipse(c, 46, -8 + raise, 10, 8, 11, 1.4), skin, {
    shadowDx: 2, shadowDy: 2, seed: 11, lineWidth: 1.4,
  });
}

function drawBody(ctx, shape, skin) {
  const { w, h } = bodyMetrics(shape);
  paperPiece(ctx, (c) => irregularRect(c, -w / 2, 0, w, h, 1.2, 2.8), skin, {
    shadowDx: 4, shadowDy: 5, seed: 1, lineWidth: 2.2,
  });
  return w;
}

function drawBottom(ctx, id, shape) {
  const y = 34;
  if (id === "shorts-teal") {
    paperPiece(ctx, (c) => irregularRect(c, -26, y, 52, 22, 12, 2), "#4a8f7a", {
      shadowDx: 3, shadowDy: 4, seed: 12, lineWidth: 1.8,
    });
    // cuff papers
    paperPiece(ctx, (c) => irregularRect(c, -26, y + 16, 24, 8, 13, 1.2), "#3a7462", {
      shadowDx: 1, shadowDy: 2, seed: 13, lineWidth: 1.2,
    });
    paperPiece(ctx, (c) => irregularRect(c, 2, y + 16, 24, 8, 14, 1.2), "#3a7462", {
      shadowDx: 1, shadowDy: 2, seed: 14, lineWidth: 1.2,
    });
  } else if (id === "overalls") {
    paperPiece(ctx, (c) => irregularRect(c, -28, y - 4, 56, 30, 12, 2), "#5c534a", {
      shadowDx: 3, shadowDy: 4, seed: 12, lineWidth: 1.8,
    });
    paperPiece(ctx, (c) => irregularRect(c, -10, 4, 8, 30, 15, 1), "#e8d9c4", {
      shadowDx: 1, shadowDy: 2, seed: 15, lineWidth: 1.2,
    });
    paperPiece(ctx, (c) => irregularRect(c, 4, 4, 8, 30, 16, 1), "#e8d9c4", {
      shadowDx: 1, shadowDy: 2, seed: 16, lineWidth: 1.2,
    });
  } else if (id === "skirt-dot") {
    paperPiece(ctx, (c) => {
      c.beginPath();
      c.moveTo(-30, y);
      c.lineTo(30, y);
      c.lineTo(38, y + 28);
      c.lineTo(-38, y + 28);
      c.closePath();
    }, "#f0c14b", { shadowDx: 3, shadowDy: 4, seed: 12, lineWidth: 1.8 });
    for (let i = 0; i < 5; i++) {
      paperPiece(ctx, (c) => irregularEllipse(c, -16 + i * 8, y + 14, 3, 3, 20 + i, 0.5), "#c45c3e", {
        shadowDx: 1, shadowDy: 1, seed: 20 + i, lineWidth: 1, grain: false,
      });
    }
  }
}

function drawTop(ctx, id) {
  if (id === "tee-rust") {
    paperPiece(ctx, (c) => irregularRect(c, -28, 2, 56, 36, 17, 2.2), "#c45c3e", {
      shadowDx: 3, shadowDy: 4, seed: 17, lineWidth: 1.8,
    });
    // collar scrap
    paperPiece(ctx, (c) => irregularEllipse(c, 0, 4, 12, 5, 18, 1), "#f4ede0", {
      shadowDx: 1, shadowDy: 2, seed: 18, lineWidth: 1.2,
    });
  } else if (id === "stripe-sky") {
    paperPiece(ctx, (c) => irregularRect(c, -28, 2, 56, 36, 17, 2.2), "#9ec9e0", {
      shadowDx: 3, shadowDy: 4, seed: 17, lineWidth: 1.8,
    });
    for (let i = 0; i < 4; i++) {
      paperPiece(ctx, (c) => irregularRect(c, -26, 8 + i * 7, 52, 4, 30 + i, 0.8), "#f4ede0", {
        shadowDx: 0, shadowDy: 1, shadowAlpha: 0.1, seed: 30 + i, lineWidth: 0.8, grain: false,
      });
    }
  } else if (id === "vest-paper") {
    paperPiece(ctx, (c) => irregularRect(c, -28, 2, 56, 36, 17, 2.2), "#e8d9c4", {
      shadowDx: 3, shadowDy: 4, seed: 17, lineWidth: 1.8,
    });
    paperPiece(ctx, (c) => irregularRect(c, -10, 4, 20, 34, 19, 1.5), "#4a8f7a", {
      shadowDx: 2, shadowDy: 3, seed: 19, lineWidth: 1.5,
    });
  }
}

function drawHead(ctx, character) {
  const { headY } = bodyMetrics(character.body);
  // neck scrap
  paperPiece(ctx, (c) => irregularRect(c, -8, headY + 18, 16, 12, 40, 1.2), character.skin, {
    shadowDx: 2, shadowDy: 2, seed: 40, lineWidth: 1.4,
  });
  // head
  paperPiece(ctx, (c) => irregularEllipse(c, 0, headY, 28, 32, 41, 2.2), character.skin, {
    shadowDx: 4, shadowDy: 5, seed: 41, lineWidth: 2.2,
  });

  // ears
  paperPiece(ctx, (c) => irregularEllipse(c, -28, headY + 2, 7, 9, 42, 1), character.skin, {
    shadowDx: 1, shadowDy: 2, seed: 42, lineWidth: 1.3,
  });
  paperPiece(ctx, (c) => irregularEllipse(c, 28, headY + 2, 7, 9, 43, 1), character.skin, {
    shadowDx: 1, shadowDy: 2, seed: 43, lineWidth: 1.3,
  });

  drawHair(ctx, character.hairStyle, character.hairColor, headY);
  drawFace(ctx, character.eyes, character.mouth, headY);
}

function drawHair(ctx, style, color, headY) {
  if (style === "none") return;
  if (style === "spikes") {
    for (let i = 0; i < 5; i++) {
      const ax = -24 + i * 12;
      paperPiece(ctx, (c) => {
        c.beginPath();
        c.moveTo(ax, headY - 18);
        c.lineTo(ax + 6, headY - 42 - (i % 2) * 6);
        c.lineTo(ax + 14, headY - 16);
        c.closePath();
      }, color, { shadowDx: 2, shadowDy: 3, seed: 50 + i, lineWidth: 1.4 });
    }
  } else if (style === "bob") {
    paperPiece(ctx, (c) => irregularRect(c, -34, headY - 30, 68, 36, 50, 2.5), color, {
      shadowDx: 3, shadowDy: 4, seed: 50, lineWidth: 1.8,
    });
    paperPiece(ctx, (c) => irregularEllipse(c, -26, headY + 6, 12, 16, 51, 1.5), color, {
      shadowDx: 2, shadowDy: 3, seed: 51, lineWidth: 1.4,
    });
    paperPiece(ctx, (c) => irregularEllipse(c, 26, headY + 6, 12, 16, 52, 1.5), color, {
      shadowDx: 2, shadowDy: 3, seed: 52, lineWidth: 1.4,
    });
  } else if (style === "curls") {
    for (let i = 0; i < 5; i++) {
      paperPiece(ctx, (c) => irregularEllipse(c, -24 + i * 12, headY - 26, 12, 12, 53 + i, 1.2), color, {
        shadowDx: 2, shadowDy: 3, seed: 53 + i, lineWidth: 1.3,
      });
    }
  } else if (style === "pony") {
    paperPiece(ctx, (c) => irregularRect(c, -30, headY - 28, 60, 28, 50, 2), color, {
      shadowDx: 3, shadowDy: 4, seed: 50, lineWidth: 1.8,
    });
    paperPiece(ctx, (c) => irregularEllipse(c, 34, headY - 8, 10, 22, 54, 1.5), color, {
      shadowDx: 2, shadowDy: 3, seed: 54, lineWidth: 1.4,
    });
  }
}

function drawFace(ctx, eyes, mouth, headY) {
  const ey = headY - 4;
  ctx.save();
  ctx.strokeStyle = "#2d2926";
  ctx.fillStyle = "#2d2926";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";

  if (eyes === "dot") {
    paperPiece(ctx, (c) => irregularEllipse(c, -10, ey, 4, 4, 60, 0.6), "#2d2926", {
      shadowDx: 1, shadowDy: 1, seed: 60, lineWidth: 0, grain: false, stroke: null,
    });
    paperPiece(ctx, (c) => irregularEllipse(c, 10, ey, 4, 4, 61, 0.6), "#2d2926", {
      shadowDx: 1, shadowDy: 1, seed: 61, lineWidth: 0, grain: false, stroke: null,
    });
  } else if (eyes === "wide") {
    paperPiece(ctx, (c) => irregularEllipse(c, -11, ey, 8, 10, 60, 1), "#f4ede0", {
      shadowDx: 1, shadowDy: 2, seed: 60, lineWidth: 1.8,
    });
    paperPiece(ctx, (c) => irregularEllipse(c, 11, ey, 8, 10, 61, 1), "#f4ede0", {
      shadowDx: 1, shadowDy: 2, seed: 61, lineWidth: 1.8,
    });
    paperPiece(ctx, (c) => irregularEllipse(c, -11, ey + 1, 3.5, 4, 62, 0.4), "#2d2926", {
      shadowDx: 0, shadowDy: 0, shadowAlpha: 0, seed: 62, lineWidth: 0, grain: false, stroke: null,
    });
    paperPiece(ctx, (c) => irregularEllipse(c, 11, ey + 1, 3.5, 4, 63, 0.4), "#2d2926", {
      shadowDx: 0, shadowDy: 0, shadowAlpha: 0, seed: 63, lineWidth: 0, grain: false, stroke: null,
    });
  } else {
    ctx.beginPath();
    ctx.moveTo(-16, ey);
    ctx.quadraticCurveTo(-10, ey + 3, -4, ey);
    ctx.moveTo(4, ey);
    ctx.quadraticCurveTo(10, ey + 3, 16, ey);
    ctx.stroke();
  }

  const my = headY + 12;
  ctx.beginPath();
  if (mouth === "smile") {
    ctx.arc(0, my - 2, 10, 0.15, Math.PI - 0.15);
  } else if (mouth === "o") {
    irregularEllipse(ctx, 0, my, 6, 7, 70, 1);
  } else {
    ctx.moveTo(-8, my);
    ctx.lineTo(8, my);
  }
  ctx.stroke();
  ctx.restore();
}

function drawHat(ctx, id, headY) {
  if (id === "cap-yellow") {
    paperPiece(ctx, (c) => irregularEllipse(c, 0, headY - 28, 34, 12, 80, 1.5), "#f0c14b", {
      shadowDx: 3, shadowDy: 4, seed: 80, lineWidth: 1.8,
    });
    paperPiece(ctx, (c) => irregularRect(c, -20, headY - 46, 40, 22, 81, 2), "#f0c14b", {
      shadowDx: 2, shadowDy: 3, seed: 81, lineWidth: 1.6,
    });
  } else if (id === "beret") {
    paperPiece(ctx, (c) => irregularEllipse(c, 0, headY - 30, 32, 14, 80, 1.8), "#8f3d2a", {
      shadowDx: 3, shadowDy: 4, seed: 80, lineWidth: 1.8,
    });
    paperPiece(ctx, (c) => irregularEllipse(c, 10, headY - 36, 5, 5, 81, 0.8), "#8f3d2a", {
      shadowDx: 1, shadowDy: 2, seed: 81, lineWidth: 1.2,
    });
  }
}

function drawAccessory(ctx, id, t) {
  if (id === "scarf") {
    const flutter = Math.sin((t || 0) * 0.01) * 5;
    paperPiece(ctx, (c) => {
      c.beginPath();
      c.moveTo(-12, 6);
      c.lineTo(26, 10 + flutter);
      c.lineTo(22, 24 + flutter);
      c.lineTo(-14, 18);
      c.closePath();
    }, "#d94f4f", { shadowDx: 2, shadowDy: 3, seed: 90, lineWidth: 1.5 });
  } else if (id === "badge") {
    paperPiece(ctx, (c) => irregularEllipse(c, 20, 20, 11, 11, 91, 1), "#f0c14b", {
      shadowDx: 2, shadowDy: 3, seed: 91, lineWidth: 1.5,
    });
    ctx.save();
    ctx.fillStyle = "#2d2926";
    ctx.font = "bold 14px Delicious Handrawn, cursive";
    ctx.fillText("!", 17, 25);
    ctx.restore();
  }
}

/**
 * Character origin at torso center; head above, feet below (~+78).
 * Draw order: legs → body → bottom → top → arms → head → hat → accessory
 */
export function drawCharacter(ctx, character, outfit, {
  scale = 1,
  time = 0,
  wobble = 0,
  gripPose = false,
} = {}) {
  ctx.save();
  ctx.scale(scale, scale);
  ctx.rotate(wobble);

  drawLegs(ctx, character.skin, character.body);
  drawBody(ctx, character.body, character.skin);
  drawBottom(ctx, outfit.bottom, character.body);
  drawTop(ctx, outfit.top);
  drawArms(ctx, character.skin, time, gripPose);
  drawHead(ctx, character);
  drawHat(ctx, outfit.hat, bodyMetrics(character.body).headY);
  drawAccessory(ctx, outfit.accessory, time);

  ctx.restore();
}

export function mountPreview(el, character, outfit) {
  const size = Math.max(280, Math.min(360, el.clientWidth > 40 ? el.clientWidth : 300));
  const canvas = document.createElement("canvas");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;
  canvas.className = "char-thumb";
  canvas.setAttribute("aria-label", "Your paper pal");
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  // soft paper stage
  ctx.fillStyle = "rgba(244,237,224,0.35)";
  irregularRect(ctx, 8, 8, size - 16, size - 16, 99, 3);
  ctx.fill();
  ctx.translate(size / 2, size * 0.58);
  drawCharacter(ctx, character, outfit, { scale: size / 112, time: 0 });
  el.replaceChildren(canvas);
}