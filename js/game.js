import { blitSprite, loadSprite, spriteToCanvas } from "./spritemap.js";
import { C, PAL, OUTFITS, SLEEVE_MAPS, GLOVE_MAPS, SKIN_TONES } from "./palette.js";
import { drawFont } from "./font.js";
import { loadSave, recordRun } from "./storage.js";

export const W = 384;
export const H = 216;
const TUTORIAL = 10;

function skinMap(id) {
  return (SKIN_TONES.find((s) => s.id === id) || SKIN_TONES[1]).map;
}

export function createGame(displayCanvas, onGameOver) {
  const buffer = document.createElement("canvas");
  buffer.width = W;
  buffer.height = H;
  const ctx = buffer.getContext("2d", { alpha: false });
  ctx.imageSmoothingEnabled = false;

  let scale = 2;
  let dctx = displayCanvas.getContext("2d");
  let running = false;
  let raf = 0;
  let unbind = null;
  let save = loadSave();
  let assets = null;
  let floorData = null;
  let floorW = 64;
  let floorH = 64;

  let angle = 0;
  let omega = 0.45;
  let grip = 1;
  let gripPos = 0.38;
  let holding = false;
  let time = 0;
  let rotations = 0;
  let surgeTimer = 14;
  let surgeWarn = 0;
  let fallAnim = null;
  let shake = 0;
  let hint = "";
  let handPhase = "grip"; // grip | strain | regrip | letgo
  let handTimer = 0;

  async function loadAssets() {
    const paths = [
      "sprites/hands/left_grip.txt",
      "sprites/hands/right_grip.txt",
      "sprites/hands/left_strain.txt",
      "sprites/hands/right_strain.txt",
      "sprites/hands/left_regrip.txt",
      "sprites/hands/right_regrip.txt",
      "sprites/hands/left_letgo.txt",
      "sprites/hands/right_letgo.txt",
      "sprites/fan/blade.txt",
      "sprites/fan/hub.txt",
      "sprites/fan/ghost_blade.txt",
      "sprites/world/floor_tile.txt",
      "sprites/world/truss.txt",
      "sprites/world/lamp.txt",
      "sprites/world/skylight.txt",
      "sprites/ui/plate_sm.txt",
      "sprites/ui/plate_wide.txt",
      "sprites/ui/plate_gauge.txt",
      "sprites/ui/gauge.txt",
    ];
    const map = {};
    for (const p of paths) map[p] = await loadSprite(p);
    const floorCanvas = spriteToCanvas(map["sprites/world/floor_tile.txt"]);
    const fctx = floorCanvas.getContext("2d");
    floorData = fctx.getImageData(0, 0, floorCanvas.width, floorCanvas.height);
    floorW = floorCanvas.width;
    floorH = floorCanvas.height;
    assets = map;
  }

  function layout() {
    const maxW = Math.min(window.innerWidth - 8, 1152);
    const maxH = Math.min(window.innerHeight - 40, 648);
    scale = Math.max(1, Math.floor(Math.min(maxW / W, maxH / H)));
    displayCanvas.width = W * scale;
    displayCanvas.height = H * scale;
    displayCanvas.style.width = `${W * scale}px`;
    displayCanvas.style.height = `${H * scale}px`;
    dctx = displayCanvas.getContext("2d");
    dctx.imageSmoothingEnabled = false;
  }

  function reset() {
    save = loadSave();
    angle = 0;
    omega = 0.45;
    grip = 1;
    gripPos = 0.35;
    holding = false;
    time = 0;
    rotations = 0;
    surgeTimer = 14;
    surgeWarn = 0;
    fallAnim = null;
    shake = 0;
    handPhase = "grip";
    handTimer = 0;
    updateHint();
  }

  function updateHint() {
    if (time < 3) hint = "HOLD TO GRIP";
    else if (time < 6.5) hint = "RELEASE TO REST - YOU SLIDE";
    else if (time < TUTORIAL) hint = "INWARD / A D - SCOOT TO HUB";
    else hint = "HOLD  REST  SURGE";
  }

  function shiftInward() {
    if (grip < 0.05 || fallAnim) return;
    gripPos = Math.max(0.2, gripPos - 0.055);
    grip -= 0.05;
    handPhase = "regrip";
    handTimer = 0.25;
  }

  function bindInput() {
    const down = (e) => {
      if (e.target?.closest?.(".hud-btn")) return;
      if (e.type === "keydown" && e.code !== "Space" && e.code !== "Enter") return;
      if (e.type === "keydown") e.preventDefault();
      holding = true;
      if (handPhase === "letgo") {
        handPhase = "regrip";
        handTimer = 0.2;
      }
    };
    const up = () => {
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
    btn?.addEventListener("pointerdown", onIn);
    return () => {
      displayCanvas.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("keydown", key);
      btn?.removeEventListener("pointerdown", onIn);
    };
  }

  function sampleFloor(u, v) {
    let x = ((Math.floor(u) % floorW) + floorW) % floorW;
    let y = ((Math.floor(v) % floorH) + floorH) % floorH;
    const i = (y * floorW + x) * 4;
    const d = floorData.data;
    return [d[i], d[i + 1], d[i + 2]];
  }

  /** Mode-7-ish rotating floor plane (ImageData, 2px steps for perf) */
  function drawMode7Floor(a, speed) {
    const horizon = 70;
    const bottom = H - 52;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const scale0 = 42 + gripPos * 28;
    const img = ctx.getImageData(0, horizon, W, bottom - horizon);
    const data = img.data;
    const fh = bottom - horizon;
    for (let sy = 0; sy < fh; sy += 2) {
      const depth = (sy + 8) / (H - horizon);
      const rowScale = scale0 / (depth * depth * 12 + 0.8);
      const yWorld = rowScale;
      for (let sx = 0; sx < W; sx += 2) {
        const xOff = (sx - W / 2) / W;
        const xWorld = xOff * rowScale * 2.8;
        const rx = xWorld * cos - yWorld * sin;
        const ry = xWorld * sin + yWorld * cos;
        const [r, g, b] = sampleFloor(rx + 32, ry + 32);
        for (let dy = 0; dy < 2 && sy + dy < fh; dy++) {
          for (let dx = 0; dx < 2 && sx + dx < W; dx++) {
            const i = ((sy + dy) * W + (sx + dx)) * 4;
            data[i] = r; data[i+1] = g; data[i+2] = b; data[i+3] = 255;
          }
        }
      }
    }
    ctx.putImageData(img, 0, horizon);
    if (speed > 3) {
      ctx.globalAlpha = 0.12;
      ctx.drawImage(buffer, 3, horizon, W - 6, fh, 0, horizon, W, fh);
      ctx.globalAlpha = 1;
    }
  }

  function drawCeiling(a, speed) {
    // void
    ctx.fillStyle = PAL["1"];
    ctx.fillRect(0, 0, W, 72);
    // sweeping skylight
    const skyX = ((Math.cos(a) * 0.5 + 0.5) * (W - 60)) | 0;
    blitSprite(ctx, assets["sprites/world/skylight.txt"], skyX, 4, { alpha: 0.95 });
    // truss pieces rotating in parallax
    for (let i = 0; i < 5; i++) {
      const th = a + i * 1.1;
      const x = (W / 2 + Math.cos(th) * 140 - 48) | 0;
      const y = (8 + Math.sin(th) * 10) | 0;
      blitSprite(ctx, assets["sprites/world/truss.txt"], x, y, { alpha: 0.85 });
    }
    // lamps
    for (let i = 0; i < 4; i++) {
      const th = a * 1.3 + i * 1.6;
      const x = (W / 2 + Math.cos(th) * 110 - 8) | 0;
      const y = (20 + Math.sin(th) * 16) | 0;
      blitSprite(ctx, assets["sprites/world/lamp.txt"], x, y);
    }
    // horizontal smear bands
    if (speed > 2.5) {
      ctx.fillStyle = "rgba(232,208,154,0.08)";
      for (let i = 0; i < 6; i++) {
        const y = 10 + ((a * 40 + i * 9) % 60);
        ctx.fillRect(0, y, W, 2);
      }
    }
  }

  function drawFan(a) {
    const cx = W / 2;
    const cy = 78;
    // ghost other blades
    for (let b = 1; b < 4; b++) {
      const th = a + (b * Math.PI) / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(th);
      blitSprite(ctx, assets["sprites/fan/ghost_blade.txt"], 12, -8, { alpha: 0.45 });
      ctx.restore();
    }
    blitSprite(ctx, assets["sprites/fan/hub.txt"], cx - 28, cy - 24);

    // perspective blade sprite under hands — shift with tip position
    const tipLift = (gripPos - 0.3) * 20;
    blitSprite(ctx, assets["sprites/fan/blade.txt"], 92, 88 + tipLift * 0.3);
  }

  function handRemaps() {
    const top = OUTFITS.tops.find((t) => t.id === save.outfit.top) || OUTFITS.tops[0];
    const sleeve = SLEEVE_MAPS[top.sleeveKey] || SLEEVE_MAPS.rust;
    const glove = GLOVE_MAPS[save.outfit.gloves] || null;
    const skin = skinMap(save.character.skin);
    return [skin, sleeve, glove];
  }

  function drawHands(t) {
    const remaps = handRemaps();
    let phase = handPhase;
    if (fallAnim) phase = "letgo";
    else if (handTimer > 0) phase = handPhase;
    else if (!holding) phase = "letgo";
    else if (grip < 0.35) phase = "strain";
    else phase = "grip";

    const shakeX = phase === "strain" ? Math.round(Math.sin(t * 0.05) * 2) : 0;
    const left = assets[`sprites/hands/left_${phase}.txt`] || assets["sprites/hands/left_grip.txt"];
    const right = assets[`sprites/hands/right_${phase}.txt`] || assets["sprites/hands/right_grip.txt"];
    blitSprite(ctx, left, 18 + shakeX, 145, { remaps });
    blitSprite(ctx, right, 294 - shakeX, 145, { remaps });
  }

  function drawHud() {
    // scratched metal plates
    blitSprite(ctx, assets["sprites/ui/plate_sm.txt"], 4, 4);
    drawFont(ctx, "TIME", 10, 8, C.textDim, 1);
    drawFont(ctx, time.toFixed(1), 10, 16, C.gold, 1);

    blitSprite(ctx, assets["sprites/ui/plate_sm.txt"], 80, 4);
    drawFont(ctx, "TURN", 88, 8, C.textDim, 1);
    drawFont(ctx, String(Math.floor(rotations) | 0), 88, 16, C.text, 1);

    // chalk/sweat grip gauge
    blitSprite(ctx, assets["sprites/ui/plate_gauge.txt"], 156, 2);
    blitSprite(ctx, assets["sprites/ui/gauge.txt"], 162, -2);
    // needle
    const ang = -2.2 + (1 - grip) * 2.6;
    const nx = 186 + Math.cos(ang) * 12;
    const ny = 22 + Math.sin(ang) * 12;
    ctx.fillStyle = C.gold;
    ctx.fillRect(185, 21, 2, 2);
    ctx.fillStyle = grip < 0.25 ? C.danger : C.gold;
    for (let i = 0; i < 12; i++) {
      const px = 186 + Math.cos(ang) * i;
      const py = 22 + Math.sin(ang) * i;
      ctx.fillRect(px | 0, py | 0, 1, 1);
    }
    drawFont(ctx, "GRIP", 220, 10, C.textDim, 1);
    // chalk bar
    ctx.fillStyle = PAL["2"];
    ctx.fillRect(220, 20, 48, 6);
    ctx.fillStyle = grip < 0.25 ? C.danger : C.chalk;
    ctx.fillRect(221, 21, Math.floor(46 * grip), 4);

    // hint on wood scrap
    ctx.fillStyle = PAL["6"];
    ctx.fillRect(4, H - 18, W - 8, 14);
    ctx.fillStyle = PAL["8"];
    ctx.fillRect(5, H - 17, W - 10, 1);
    drawFont(ctx, hint, 10, H - 13, C.warn, 1);

    if (surgeWarn > 0) {
      ctx.fillStyle = PAL.w;
      ctx.fillRect(W / 2 - 60, 42, 120, 16);
      ctx.fillStyle = PAL["1"];
      ctx.fillRect(W / 2 - 58, 44, 116, 12);
      drawFont(ctx, "SURGE!", W / 2 - 28, 47, C.warn, 1);
    }
    if (time < TUTORIAL) {
      drawFont(ctx, `TUT ${Math.ceil(TUTORIAL - time)}`, 8, 40, C.chalk, 1);
    }
  }

  function update(dt) {
    if (fallAnim !== null) {
      fallAnim += dt;
      angle += 10 * dt;
      shake = 5;
      handPhase = "letgo";
      if (fallAnim > 1.5) endRun();
      return;
    }
    time += dt;
    updateHint();
    if (handTimer > 0) handTimer -= dt;

    const tutorial = time < TUTORIAL;
    const base = tutorial ? 0.4 + time * 0.025 : 0.9 + (time - TUTORIAL) * 0.055;
    omega = base + Math.min(time * 0.002, 2.2);

    surgeTimer -= dt;
    if (surgeTimer <= 2.2 && surgeTimer > 0) {
      surgeWarn = surgeTimer;
      shake = 1.5;
    } else if (surgeTimer <= 0) {
      omega += tutorial ? 0.9 : 2.0;
      surgeTimer = 11 + Math.random() * 7;
      surgeWarn = 0;
      shake = 4;
    } else surgeWarn = 0;

    const drainMul = tutorial ? 0.55 : 1;
    const drain = (0.17 + omega * omega * 0.01) * dt * drainMul;
    if (holding) {
      grip -= drain;
      gripPos += (0.01 + omega * 0.003) * dt * (omega > 3.2 ? 1 : 0.3);
    } else {
      grip = Math.min(1, grip + (tutorial ? 0.42 : 0.32) * dt);
      gripPos += (0.085 + omega * omega * 0.007) * dt * (tutorial ? 0.5 : 1);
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
    shake = Math.max(0, shake - dt * 5) + (omega > 3.5 ? 0.5 : 0);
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
    const n = (save.character?.name || "Pip").toUpperCase();
    const flavors = [
      `${n} IS A SMALL WEATHER SYSTEM.`,
      `YOGURT CUP: ORBIT. ${n}: NOPE.`,
      "THERMOSTAT STILL WRONG.",
      `${n} HIT A BOX LABELED FRAGILE EGO.`,
    ];
    onGameOver({
      time,
      rotations: Math.floor(rotations),
      score,
      flavor: flavors[(Math.random() * flavors.length) | 0],
      unlocks,
    });
  }

  function present() {
    dctx.imageSmoothingEnabled = false;
    dctx.clearRect(0, 0, displayCanvas.width, displayCanvas.height);
    dctx.drawImage(buffer, 0, 0, W, H, 0, 0, W * scale, H * scale);
  }

  function render(ts) {
    const sx = (Math.random() - 0.5) * shake * 2;
    const sy = (Math.random() - 0.5) * shake * 2;
    ctx.setTransform(1, 0, 0, 1, sx, sy);
    ctx.fillStyle = PAL["1"];
    ctx.fillRect(-4, -4, W + 8, H + 8);

    if (fallAnim !== null) {
      drawCeiling(angle * 3, 8);
      drawMode7Floor(angle * 3, 8);
      drawFont(ctx, "FALLING", W / 2 - 30, H / 2, C.danger, 1);
      drawHands(ts);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      present();
      return;
    }

    drawCeiling(angle, omega);
    drawMode7Floor(angle, omega);
    drawFan(angle);
    drawHands(ts);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawHud();
    present();
  }

  function loop(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - (loop.last || ts)) / 1000);
    loop.last = ts;
    update(dt);
    render(ts);
    raf = requestAnimationFrame(loop);
  }

  async function start() {
    if (!assets) await loadAssets();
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

  return { start, stop, layout, getState: () => ({ time, grip, gripPos, fallAnim, handPhase }) };
}
