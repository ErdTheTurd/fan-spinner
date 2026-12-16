import { W, H, fillRect, ditherRect, drawPanel, drawText, present } from "./pixel.js";
import { C, OUTFITS } from "./palette.js";
import { drawFpvHands } from "./sprites.js";
import { loadSave, recordRun } from "./storage.js";

const TUTORIAL = 10;

export function createGame(displayCanvas, onGameOver) {
  const buffer = document.createElement("canvas");
  buffer.width = W;
  buffer.height = H;
  const ctx = buffer.getContext("2d", { alpha: false });
  ctx.imageSmoothingEnabled = false;

  let scale = 2;
  let dctx = displayCanvas.getContext("2d");
  dctx.imageSmoothingEnabled = false;

  let running = false;
  let raf = 0;
  let unbind = null;
  let save = loadSave();

  let angle = 0;
  let omega = 0.5;
  let grip = 1;
  let gripPos = 0.4;
  let holding = false;
  let time = 0;
  let rotations = 0;
  let surgeTimer = 14;
  let surgeWarn = 0;
  let fallAnim = null;
  let shake = 0;
  let hint = "";

  function layout() {
    const maxW = Math.min(window.innerWidth - 16, 960);
    const maxH = Math.min(window.innerHeight - 120, 540);
    scale = Math.max(1, Math.floor(Math.min(maxW / W, maxH / H)));
    displayCanvas.width = W * scale;
    displayCanvas.height = H * scale;
    displayCanvas.style.width = W * scale + "px";
    displayCanvas.style.height = H * scale + "px";
    dctx = displayCanvas.getContext("2d");
    dctx.imageSmoothingEnabled = false;
  }

  function reset() {
    save = loadSave();
    angle = 0;
    omega = 0.45;
    grip = 1;
    gripPos = 0.38;
    holding = false;
    time = 0;
    rotations = 0;
    surgeTimer = 14;
    surgeWarn = 0;
    fallAnim = null;
    shake = 0;
    updateHint();
  }

  function updateHint() {
    if (time < 3) hint = "HOLD TO GRIP THE BLADE";
    else if (time < 6.5) hint = "RELEASE TO REST - YOU SLIDE!";
    else if (time < TUTORIAL) hint = "A/D OR INWARD: SCOOT TO HUB";
    else hint = "HOLD / REST / WATCH FOR SURGE";
  }

  function shiftInward() {
    if (grip < 0.05 || fallAnim) return;
    gripPos = Math.max(0.22, gripPos - 0.055);
    grip -= 0.05;
  }

  function bindInput() {
    const down = (e) => {
      if (e.target && e.target.closest && e.target.closest(".pix-btn")) return;
      if (e.type === "keydown" && e.code !== "Space" && e.code !== "Enter") return;
      if (e.type === "keydown") e.preventDefault();
      holding = true;
    };
    const up = (e) => {
      if (e.type === "keyup" && e.code !== "Space" && e.code !== "Enter") return;
      holding = false;
    };
    const key = (e) => {
      if (["ArrowLeft", "ArrowRight", "KeyA", "KeyD"].includes(e.code)) {
        e.preventDefault();
        shiftInward();
      }
    };
    const btn = document.getElementById("btn-shift-in");
    const onIn = (e) => {
      e.preventDefault();
      e.stopPropagation();
      shiftInward();
    };
    displayCanvas.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("keydown", key);
    if (btn) btn.addEventListener("pointerdown", onIn);
    return () => {
      displayCanvas.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("keydown", key);
      if (btn) btn.removeEventListener("pointerdown", onIn);
    };
  }

  function drawRoom(a, speed) {
    const cx = W / 2;
    const cy = H / 2 - 10;
    fillRect(ctx, 0, 0, W, H, C.ink);

    const blades = 8;
    for (let i = 0; i < blades; i++) {
      const th = a + (i / blades) * Math.PI * 2;
      const cos = Math.cos(th);
      const sin = Math.sin(th);
      ctx.strokeStyle = i % 2 ? C.wood : C.woodDk;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + cos * 20, cy + sin * 12);
      ctx.lineTo(cx + cos * 220, cy + sin * 140);
      ctx.stroke();

      if (i % 2 === 0) {
        const wx = cx + cos * 90;
        const wy = cy + sin * 55;
        ditherRect(ctx, (wx - 10) | 0, (wy - 8) | 0, 20, 14, C.sky, C.skyDk);
        fillRect(ctx, (wx - 10) | 0, (wy - 8) | 0, 20, 1, C.cream);
      }
      if (i % 4 === 1) {
        const lx = cx + cos * 60;
        const ly = cy + sin * 40;
        fillRect(ctx, (lx - 1) | 0, (ly - 20) | 0, 2, 20, C.panelHi);
        fillRect(ctx, (lx - 4) | 0, (ly - 4) | 0, 8, 5, C.warn);
      }
    }

    for (let r = 40; r < 160; r += 8) {
      ctx.strokeStyle = r % 16 === 0 ? "#8b5e34" : "#5c3d2e";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 30, r * 1.4, r * 0.45, a * 0.15, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 5; i++) {
      const th = a * 1.2 + i * 1.3;
      const rr = 70 + i * 12;
      const x = cx + Math.cos(th) * rr * 1.3;
      const y = cy + 28 + Math.sin(th) * rr * 0.4;
      fillRect(ctx, (x - 6) | 0, (y - 4) | 0, 12, 8, i % 2 ? C.fan : C.wood);
      fillRect(ctx, (x - 6) | 0, (y - 4) | 0, 12, 1, C.cream);
    }

    if (speed > 2) {
      for (let i = 0; i < 10 + speed * 3; i++) {
        const th = a * 2 + i * 0.7;
        const x0 = cx + Math.cos(th) * 30;
        const y0 = cy + Math.sin(th) * 20;
        const x1 = cx + Math.cos(th) * (80 + speed * 10);
        const y1 = cy + Math.sin(th) * (50 + speed * 6);
        fillRect(ctx, ((x0 + x1) / 2) | 0, ((y0 + y1) / 2) | 0, 2, 1, C.textDim);
      }
    }
  }

  function drawFanBits(a, tip) {
    const cx = W / 2;
    const cy = H / 2 - 10;
    for (let b = 1; b < 4; b++) {
      const th = a + (b * Math.PI) / 2;
      ctx.fillStyle = b === 2 ? C.fanDk : C.fan;
      const x1 = cx + Math.cos(th) * 18;
      const y1 = cy + Math.sin(th) * 12;
      const x2 = cx + Math.cos(th) * 95;
      const y2 = cy + Math.sin(th) * 60;
      ctx.beginPath();
      ctx.moveTo(x1, y1 - 4);
      ctx.lineTo(x2, y2 - 6);
      ctx.lineTo(x2, y2 + 6);
      ctx.lineTo(x1, y1 + 4);
      ctx.closePath();
      ctx.fill();
    }
    fillRect(ctx, cx - 14, cy - 10, 28, 20, C.fanDk);
    fillRect(ctx, cx - 10, cy - 6, 20, 12, C.cream);
    fillRect(ctx, cx - 4, cy - 2, 8, 4, C.ink);

    const tipY = 130 + tip * 18;
    ctx.fillStyle = C.fan;
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + 8);
    ctx.lineTo(cx + 8, cy + 8);
    ctx.lineTo(W - 30, tipY + 20);
    ctx.lineTo(30, tipY + 20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = C.fanDk;
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + 8);
    ctx.lineTo(30, tipY + 20);
    ctx.lineTo(36, tipY + 8);
    ctx.lineTo(cx - 4, cy + 6);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const t = 0.25 + i * 0.12;
      const x = cx + (40 - cx) * t;
      const y = cy + 8 + (tipY - cy) * t;
      fillRect(ctx, x | 0, y | 0, 2, 2, C.cream);
    }
  }

  function drawHud() {
    drawPanel(ctx, 4, 4, 78, 28);
    drawText(ctx, "TIME", 8, 8, C.textDim, 1);
    drawText(ctx, time.toFixed(1), 8, 18, C.text, 1);

    drawPanel(ctx, 86, 4, 70, 28);
    drawText(ctx, "TURN", 90, 8, C.textDim, 1);
    drawText(ctx, String(Math.floor(rotations)), 90, 18, C.text, 1);

    drawPanel(ctx, 160, 4, 220, 28);
    drawText(ctx, "GRIP", 164, 8, C.textDim, 1);
    fillRect(ctx, 164, 18, 208, 8, C.ink);
    const gw = Math.floor(206 * grip);
    fillRect(ctx, 165, 19, gw, 6, grip < 0.25 ? C.gripLow : C.gripOk);
    if (grip < 0.25) ditherRect(ctx, 165, 19, gw, 6, C.gripLow, C.fanDk);

    drawPanel(ctx, 4, H - 22, W - 8, 18);
    drawText(ctx, hint.slice(0, 58), 8, H - 16, C.warn, 1);

    if (surgeWarn > 0) {
      drawPanel(ctx, W / 2 - 70, 40, 140, 24, { fill: C.warn, edge: C.ink });
      drawText(ctx, "!! SURGE !!", W / 2 - 50, 48, C.ink, 1);
    }

    if (time < TUTORIAL) {
      drawPanel(ctx, 4, 36, 90, 14);
      drawText(ctx, "TUT " + Math.ceil(TUTORIAL - time) + "S", 8, 40, C.accent, 1);
    }
  }

  function update(dt) {
    if (fallAnim !== null) {
      fallAnim += dt;
      angle += 8 * dt;
      shake = 4;
      if (fallAnim > 1.4) endRun();
      return;
    }

    time += dt;
    updateHint();
    const tutorial = time < TUTORIAL;
    const base = tutorial ? 0.4 + time * 0.025 : 0.85 + (time - TUTORIAL) * 0.05;
    omega = base + Math.min(time * 0.002, 2);

    surgeTimer -= dt;
    if (surgeTimer <= 2.2 && surgeTimer > 0) {
      surgeWarn = surgeTimer;
      shake = 1;
    } else if (surgeTimer <= 0) {
      omega += tutorial ? 0.85 : 1.9;
      surgeTimer = 11 + Math.random() * 7;
      surgeWarn = 0;
      shake = 3;
    } else {
      surgeWarn = 0;
    }

    const drainMul = tutorial ? 0.55 : 1;
    const drain = (0.17 + omega * omega * 0.01) * dt * drainMul;
    if (holding) {
      grip -= drain;
      gripPos += (0.01 + omega * 0.003) * dt * (omega > 3.2 ? 1 : 0.3);
    } else {
      grip = Math.min(1, grip + (tutorial ? 0.42 : 0.32) * dt);
      gripPos += (0.08 + omega * omega * 0.0065) * dt * (tutorial ? 0.5 : 1);
    }
    grip = Math.max(0, Math.min(1, grip));
    gripPos = Math.min(1.05, gripPos);
    if (grip <= 0) holding = false;
    if (gripPos >= 1) {
      fallAnim = 0.001;
      return;
    }

    const prev = angle;
    angle += omega * dt;
    rotations += Math.abs(angle - prev) / (Math.PI * 2);
    shake = Math.max(0, shake - dt * 4) + (omega > 3 ? 0.4 : 0);
  }

  function endRun() {
    stop();
    const score = Math.floor(time * 10) + Math.floor(rotations) * 5;
    const unlocks = [];
    for (const cat of Object.values(OUTFITS)) {
      for (const item of cat) {
        if (score >= item.unlock && item.unlock > 0) unlocks.push(item.id);
      }
    }
    recordRun(score, unlocks);
    const n = save.character?.name || "Pip";
    const flavors = [
      n.toUpperCase() + " IS A SMALL WEATHER SYSTEM.",
      "YOGURT CUP: ORBIT. " + n.toUpperCase() + ": NOPE.",
      "THERMOSTAT STILL WRONG.",
      n.toUpperCase() + " HIT A BOX LABELED FRAGILE EGO.",
    ];
    onGameOver({
      time,
      rotations: Math.floor(rotations),
      score,
      flavor: flavors[Math.floor(Math.random() * flavors.length)],
      unlocks,
    });
  }

  function render(ts) {
    const sx = (Math.random() - 0.5) * shake * 2;
    const sy = (Math.random() - 0.5) * shake * 2;
    ctx.save();
    ctx.translate(sx, sy);

    if (fallAnim !== null) {
      fillRect(ctx, 0, 0, W, H, C.ink);
      drawRoom(angle * 3, 8);
      drawText(ctx, "FALLING...", W / 2 - 40, H / 2, C.gripLow, 1);
      ctx.restore();
      present(dctx, buffer, scale);
      return;
    }

    drawRoom(angle, omega);
    drawFanBits(angle, gripPos);
    const strain = 1 - grip;
    drawFpvHands(ctx, grip, strain, save.outfit, save.character.skin, ts);
    ctx.restore();
    drawHud();
    present(dctx, buffer, scale);
  }

  function loop(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - (loop.last || ts)) / 1000);
    loop.last = ts;
    update(dt);
    render(ts);
    raf = requestAnimationFrame(loop);
  }

  function start() {
    reset();
    layout();
    running = true;
    loop.last = 0;
    if (unbind) unbind();
    unbind = bindInput();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
    if (unbind) {
      unbind();
      unbind = null;
    }
  }

  window.addEventListener("resize", () => {
    if (running) layout();
  });

  return { start, stop, layout, getState: () => ({ time, grip, gripPos, fallAnim }) };
}
