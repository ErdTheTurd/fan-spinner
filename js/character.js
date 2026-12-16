import { irregularRect, paperLayer } from "./paper.js";

function drawHair(ctx, style, color, bodyW, seed) {
  if (style === "none") return;
  ctx.fillStyle = color;
  ctx.strokeStyle = "#2d2926";
  ctx.lineWidth = 1.5;
  if (style === "spikes") {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const ax = -bodyW * 0.4 + i * bodyW * 0.18;
      ctx.moveTo(ax, -38);
      ctx.lineTo(ax + 6, -55 - (i % 2) * 4);
      ctx.lineTo(ax + 14, -36);
    }
    ctx.fill();
    ctx.stroke();
  } else if (style === "bob") {
    irregularRect(ctx, -bodyW * 0.55, -52, bodyW * 1.1, 28, seed);
    ctx.fill();
    ctx.stroke();
  } else if (style === "curls") {
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(-20 + i * 14, -48, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === "pony") {
    irregularRect(ctx, -bodyW * 0.45, -50, bodyW * 0.9, 22, seed);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(28, -42, 8, 18, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawFace(ctx, eyes, mouth, skin) {
  ctx.fillStyle = skin;
  ctx.strokeStyle = "#2d2926";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, -18, 22, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#2d2926";
  if (eyes === "dot") {
    ctx.beginPath();
    ctx.arc(-8, -22, 3, 0, Math.PI * 2);
    ctx.arc(8, -22, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (eyes === "wide") {
    ctx.strokeStyle = "#2d2926";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-9, -22, 6, 8, 0, 0, Math.PI * 2);
    ctx.ellipse(9, -22, 6, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#2d2926";
    ctx.beginPath();
    ctx.arc(-9, -21, 2.5, 0, Math.PI * 2);
    ctx.arc(9, -21, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(-12, -20);
    ctx.quadraticCurveTo(-8, -18, -4, -20);
    ctx.moveTo(4, -20);
    ctx.quadraticCurveTo(8, -18, 12, -20);
    ctx.stroke();
  }

  ctx.strokeStyle = "#2d2926";
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (mouth === "smile") {
    ctx.arc(0, -12, 8, 0.2, Math.PI - 0.2);
  } else if (mouth === "o") {
    ctx.ellipse(0, -10, 5, 6, 0, 0, Math.PI * 2);
  } else {
    ctx.moveTo(-6, -10);
    ctx.lineTo(6, -10);
  }
  ctx.stroke();
}

function drawBody(ctx, shape, skin, seed) {
  const w = shape === "tall" ? 36 : shape === "pear" ? 44 : 40;
  const h = shape === "tall" ? 52 : shape === "pear" ? 44 : 48;
  ctx.fillStyle = skin;
  ctx.strokeStyle = "#2d2926";
  ctx.lineWidth = 2;
  irregularRect(ctx, -w / 2, 0, w, h, seed + 2);
  ctx.fill();
  ctx.stroke();
  return w;
}

function drawTop(ctx, id) {
  const colors = {
    "tee-rust": "#c45c3e",
    "stripe-sky": "#9ec9e0",
    "vest-paper": "#e8d9c4",
  };
  ctx.fillStyle = colors[id] || "#c45c3e";
  irregularRect(ctx, -22, 6, 44, 28, 3);
  ctx.fill();
  ctx.strokeStyle = "#2d2926";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (id === "stripe-sky") {
    ctx.strokeStyle = "#f4ede0";
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-20, 10 + i * 6);
      ctx.lineTo(22, 10 + i * 6);
      ctx.stroke();
    }
  }
  if (id === "vest-paper") {
    ctx.fillStyle = "#4a8f7a";
    irregularRect(ctx, -8, 6, 16, 28, 4);
    ctx.fill();
    ctx.stroke();
  }
}

function drawBottom(ctx, id) {
  if (id === "shorts-teal") {
    ctx.fillStyle = "#4a8f7a";
    irregularRect(ctx, -20, 32, 40, 18, 5);
    ctx.fill();
    ctx.stroke();
  } else if (id === "overalls") {
    ctx.fillStyle = "#5c534a";
    irregularRect(ctx, -22, 30, 44, 22, 5);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#f4ede0";
    ctx.beginPath();
    ctx.moveTo(-12, 6);
    ctx.lineTo(-12, 30);
    ctx.moveTo(12, 6);
    ctx.lineTo(12, 30);
    ctx.stroke();
  } else if (id === "skirt-dot") {
    ctx.fillStyle = "#f0c14b";
    ctx.beginPath();
    ctx.moveTo(-24, 32);
    ctx.lineTo(24, 32);
    ctx.lineTo(30, 52);
    ctx.lineTo(-30, 52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#c45c3e";
    for (let i = 0; i < 5; i++) ctx.beginPath().arc(-16 + i * 8, 42, 2, 0, Math.PI * 2).fill();
  }
}

function drawHat(ctx, id) {
  if (id === "cap-yellow") {
    ctx.fillStyle = "#f0c14b";
    ctx.beginPath();
    ctx.ellipse(0, -58, 28, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    irregularRect(ctx, -18, -72, 36, 18, 6);
    ctx.fill();
    ctx.stroke();
  } else if (id === "beret") {
    ctx.fillStyle = "#8f3d2a";
    ctx.beginPath();
    ctx.ellipse(0, -58, 26, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(8, -62, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAccessory(ctx, id, t) {
  if (id === "scarf") {
    const flutter = Math.sin(t * 0.01) * 3;
    ctx.fillStyle = "#d94f4f";
    ctx.beginPath();
    ctx.moveTo(-8, 8);
    ctx.lineTo(20, 12 + flutter);
    ctx.lineTo(18, 22 + flutter);
    ctx.lineTo(-10, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (id === "badge") {
    ctx.fillStyle = "#f0c14b";
    ctx.beginPath();
    ctx.arc(16, 18, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#2d2926";
    ctx.font = "10px sans-serif";
    ctx.fillText("!", 14, 22);
  }
}

/** Draw character centered at 0,0 standing upright (feet ~+50) */
export function drawCharacter(ctx, character, outfit, { scale = 1, time = 0, wobble = 0 } = {}) {
  ctx.save();
  ctx.scale(scale, scale);
  ctx.rotate(wobble);
  const seed = 1;
  const bodyW = drawBody(ctx, character.body, character.skin, seed);
  drawBottom(ctx, outfit.bottom);
  drawTop(ctx, outfit.top);
  drawFace(ctx, character.eyes, character.mouth, character.skin);
  drawHair(ctx, character.hairStyle, character.hairColor, bodyW, seed);
  drawHat(ctx, outfit.hat);
  drawAccessory(ctx, outfit.accessory, time);
  ctx.restore();
}

/** SVG string for DOM previews */
export function characterSVG(character, outfit, size = 160) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.translate(size / 2, size * 0.62);
  drawCharacter(ctx, character, outfit, { scale: 1.15, time: 0 });
  const url = canvas.toDataURL();
  return `<img src="${url}" width="${size}" height="${size}" alt="Your paper pal" class="char-thumb" />`;
}

export function mountPreview(el, character, outfit) {
  el.innerHTML = characterSVG(character, outfit, el.clientWidth > 100 ? 180 : 140);
}