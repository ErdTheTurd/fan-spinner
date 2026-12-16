import { blitSprite, loadSprite, spriteToCanvas } from "./spritemap.js";
import { C, PAL, OUTFITS, SLEEVE_MAPS, GLOVE_MAPS, SKIN_TONES } from "./palette.js";
import { drawFont } from "./font.js";
import { loadSave, recordRun } from "./storage.js";
import {
  unlockAudio,
  setFanSpeed,
  stopFan,
  creak,
  squeak,
  whoosh,
  thump,
} from "./audio.js";

export const W = 384;
export const H = 216;
const TUTORIAL = 10;

function skinMap(id) {
  return (SKIN_TONES.find((s) => s.id === id) || SKIN_TONES[1]).map;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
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
  let wasHolding = false;
  let time = 0;
  let rotations = 0;
  let surgeTimer = 14;
  let surgeWarn = 0;
  let fallAnim = null;
  let shake = 0;
  let hint = "";
  let handPhase = "grip";
  let handTimer = 0;
  let particles = [];
  let tipLiftSmooth = 0;
  let gripBarSmooth = 1;
  let lastCreak = 0;
  let fell = false;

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
      "sprites/fan/blade_side.txt",
      "sprites/fan/blade_away.txt",
      "sprites/fan/blade_smear0.txt",
      "sprites/fan/blade_smear1.txt",
      "sprites/fan/blade_smear2.txt",
      "sprites/world/floor_tile.txt",
      "sprites/world/truss.txt",
      "sprites/world/lamp.txt",
      "sprites/world/skylight.txt",
      "sprites/world/wall_window.txt",
      "sprites/world/picture.txt",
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

  function spawnDust(n = 4) {
    for (let i = 0; i < n; i++) {
      particles.push({
        kind: "dust",
        x: 140 + Math.random() * 100,
        y: 100 + Math.random() * 30,
        vx: (Math.random() - 0.5) * 40,
        vy: 10 + Math.random() * 30,
        life: 0.4 + Math.random() * 0.5,
        age: 0,
        col: Math.random() > 0.5 ? PAL["6"] : PAL["5"],
      });
    }
  }

  function spawnSweat() {
    particles.push({
      kind: "sweat",
      x: 40 + Math.random() * 40,
      y: 160 + Math.random() * 20,
      vx: (Math.random() - 0.5) * 10,
      vy: 20 + Math.random() * 25,
      life: 0.5,
      age: 0,
      col: PAL.z,
    });
    particles.push({
      kind: "sweat",
      x: 300 + Math.random() * 40,
      y: 160 + Math.random() * 20,
      vx: (Math.random() - 0.5) * 10,
      vy: 20 + Math.random() * 25,
      life: 0.5,
      age: 0,
      col: PAL.z,
    });
  }

  function reset() {
    save = loadSave();
    angle = 0;
    omega = 0.45;
    grip = 1;
    gripPos = 0.35;
    holding = false;
    wasHolding = false;
    time = 0;
    rotations = 0;
    surgeTimer = 14;
    surgeWarn = 0;
    fallAnim = null;
    shake = 0;
    handPhase = "grip";
    handTimer = 0;
    particles = [];
    tipLiftSmooth = 0;
    gripBarSmooth = 1;
    lastCreak = 0;
    fell = false;
    updateHint();
  }

  function updateHint() {
    if (time < 2.5) hint = "HOLD TO GRIP";
    else if (time < 5.5) hint = "RELEASE TO REST";
    else if (time < 8.5) hint = "IN TOWARD HUB";
    else hint = "";
  }

  function shiftInward() {
    if (grip < 0.05 || fallAnim) return;
    gripPos = Math.max(0.2, gripPos - 0.055);
    grip -= 0.05;
    handPhase = "regrip";
    handTimer = 0.25;
    squeak();
    spawnDust(3);
    shake = Math.max(shake, 1.2);
  }

  function bindInput() {
    const down = (e) => {
      if (e.target?.closest?.(".hud-btn")) return;
      if (e.type === "keydown" && e.code !== "Space" && e.code !== "Enter") return;
      if (e.type === "keydown") e.preventDefault();
      unlockAudio();
      holding = true;
      if (handPhase === "letgo") {
        handPhase = "regrip";
        handTimer = 0.2;
        squeak();
      }
    };
    const up = () => {
      holding = false;
    };
    const key = (e) => {
      if (["ArrowLeft", "ArrowRight", "KeyA", "KeyD"].includes(e.code)) {
        e.preventDefault();
        unlockAudio();
        shiftInward();
      }
    };
    const btn = document.getElementById("btn-shift-in");
    const onIn = (e) => {
      e.preventDefault();
      e.stopPropagation();
      unlockAudio();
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
            data[i] = r;
            data[i + 1] = g;
            data[i + 2] = b;
            data[i + 3] = 255;
          }
        }
      }
    }
    ctx.putImageData(img, 0, horizon);
    // high-speed smear: flat cream strips, not glow
    if (speed > 3) {
      ctx.fillStyle = PAL["8"];
      for (let i = 0; i < 4; i++) {
        const x = ((a * 40 + i * 47) % (W + 20)) - 10;
        ctx.fillRect(x | 0, horizon + 4 + i * 12, 18, 2);
      }
    }
  }

  function drawCeiling(a, speed) {
    ctx.fillStyle = PAL["8"];
    ctx.fillRect(0, 0, W, 78);
    ctx.fillStyle = PAL["9"];
    ctx.fillRect(0, 0, W, 16);
    // warm sunbeam (flat band + dust)
    const beamX = 48 + ((Math.cos(a * 0.6) * 50) | 0);
    ctx.fillStyle = PAL["9"];
    ctx.fillRect(beamX, 0, 22, 72);
    ctx.fillStyle = PAL["7"];
    ctx.fillRect(beamX + 22, 0, 8, 72);
    blitSprite(ctx, assets["sprites/world/skylight.txt"], beamX - 10, 8);
    // window + picture + lamp sweeping (uneven spacing)
    {
      const th = a * 0.85;
      const x = (W / 2 + Math.cos(th) * 150 - 40) | 0;
      const y = (18 + Math.sin(th) * 12) | 0;
      blitSprite(ctx, assets["sprites/world/wall_window.txt"], x, y);
    }
    {
      const th = a * 0.85 + 2.4;
      const x = (W / 2 + Math.cos(th) * 130 - 20) | 0;
      const y = (24 + Math.sin(th) * 10) | 0;
      blitSprite(ctx, assets["sprites/world/picture.txt"], x, y);
    }
    {
      const th = a * 1.05 + 1.1;
      const x = (W / 2 + Math.cos(th) * 95 - 14) | 0;
      const y = (28 + Math.sin(th) * 9) | 0;
      blitSprite(ctx, assets["sprites/world/lamp.txt"], x, y);
    }
    if (speed > 3.2) {
      // hand-drawn speed ticks, not blur
      ctx.fillStyle = PAL["7"];
      for (let i = 0; i < 4; i++) {
        const y = 6 + ((a * 31 + i * 13) % 52);
        ctx.fillRect(0, y, 12 + (i % 3) * 8, 1);
      }
    }
  }

  // Fast solid walnut paddle via rotated rects — always reads wide on screen.
  function drawWalnutPaddle(cx, cy, th, length, width, opts = {}) {
    const { shadow = false, smear = false } = opts;
    ctx.save();
    ctx.translate(cx + (shadow ? 2 : 0), cy + (shadow ? 3 : 0));
    ctx.rotate(th);
    const y0 = -width / 2;
    if (shadow) {
      ctx.fillStyle = PAL["1"];
      ctx.fillRect(4, y0 + 2, length - 4, width - 2);
      ctx.restore();
      return;
    }
    // dark outline
    ctx.fillStyle = PAL["1"];
    ctx.fillRect(0, y0, length, width);
    // walnut body (lighter band + dark shade)
    ctx.fillStyle = PAL["3"];
    ctx.fillRect(2, y0 + 2, length - 4, Math.max(4, (width / 3) | 0));
    ctx.fillStyle = PAL["2"];
    ctx.fillRect(2, y0 + 2 + ((width / 3) | 0), length - 4, Math.max(4, (width / 3) | 0));
    ctx.fillStyle = PAL["1"];
    ctx.fillRect(2, y0 + 2 + (((width * 2) / 3) | 0), length - 4, Math.max(4, (width / 3) | 0) - 2);
    // sparse wood grain (not wall-panel stripes)
    ctx.fillStyle = PAL["1"];
    for (let x = 28; x < length - 10; x += 22) {
      ctx.fillRect(x, y0 + 6, 1, Math.max(6, width - 14));
    }
    if (smear) {
      // hand-drawn streak frames — cut notches but keep paddle silhouette
      ctx.fillStyle = PAL["8"];
      for (let x = 24; x < length - 10; x += 7) {
        ctx.fillRect(x, y0 + 3, 3, 3);
        ctx.fillRect(x + 2, y0 + width - 7, 4, 2);
      }
      ctx.fillStyle = PAL["2"];
      ctx.fillRect(length - 18, y0 + 6, 14, width - 12);
      ctx.fillStyle = PAL["1"];
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(length - 8 + i * 3, y0 + 8 + (i % 2) * 4, 2, width - 16);
      }
    }
    // brass bracket at hub
    const bw = Math.min(18, width - 4);
    ctx.fillStyle = PAL["1"];
    ctx.fillRect(0, y0 + 2, 16, width - 4);
    ctx.fillStyle = PAL.H;
    ctx.fillRect(1, y0 + 3, 14, width - 6);
    ctx.fillStyle = PAL.I;
    ctx.fillRect(3, y0 + 5, 10, width - 10);
    ctx.fillStyle = PAL.J;
    ctx.fillRect(5, y0 + width / 2 - 3, 6, 6);
    ctx.fillStyle = PAL["1"];
    ctx.fillRect(7, y0 + width / 2 - 1, 2, 2);
    ctx.restore();
  }

  function bladeDims(depth) {
    // away = beyond hub (up); toward = near your blade (flash at edges)
    if (depth < -0.4) return { length: 100, width: 44 };
    if (depth > 0.85) return { length: 80, width: 48 };
    // side paddles — wide, sweep most of the screen half-width
    return { length: 180, width: 72 };
  }

  function drawOtherBlade(cx, cy, th, depth, speed) {
    const d = bladeDims(depth);
    const smear = speed > 3.8 && depth > -0.4;
    drawWalnutPaddle(cx, cy, th, d.length, d.width, { smear });
  }

  function drawFan() {
    // Camera slightly behind/above your blade, looking toward hub:
    // hub large near top-center; other 3 blades radiate at 90° steps.
    const cx = W / 2;
    const cy = 40;
    const speed = omega;
    const others = [];
    for (let b = 1; b < 4; b++) {
      // screen: 0=right, π/2=down, π=left, 3π/2=up(away)
      const th = angle + Math.PI / 2 + (b * Math.PI) / 2;
      const depth = Math.sin(th);
      others.push({ th, depth });
    }
    others.sort((a, b) => a.depth - b.depth);

    // Your blade under hub (kept lower so hub stays visible at top)
    const tipLift = tipLiftSmooth;
    blitSprite(ctx, assets["sprites/fan/blade.txt"], 92, 78 + tipLift * 0.3);

    // shadows under other blades
    for (const o of others) {
      const d = bladeDims(o.depth);
      drawWalnutPaddle(cx, cy, o.th, d.length, d.width, { shadow: true });
    }

    // back / away blades first
    for (const o of others) {
      if (o.depth > 0.2) continue;
      drawOtherBlade(cx, cy, o.th, o.depth, speed);
    }

    // hub large at top-center
    blitSprite(ctx, assets["sprites/fan/hub.txt"], cx - 40, cy - 32);

    // front blades sweeping over the room
    for (const o of others) {
      if (o.depth <= 0.2) continue;
      drawOtherBlade(cx, cy, o.th, o.depth, speed);
    }
  }

  function handRemaps() {
    const top = OUTFITS.tops.find((t) => t.id === save.outfit.top) || OUTFITS.tops[0];
    const sleeve = SLEEVE_MAPS[top.sleeveKey] || SLEEVE_MAPS.tee;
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
    blitSprite(ctx, left, -2 + shakeX, 144, { remaps });
    blitSprite(ctx, right, 302 - shakeX, 144, { remaps });
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.fillStyle = p.col;
      const s = p.kind === "sweat" ? 2 : 1;
      ctx.fillRect(p.x | 0, p.y | 0, s, s + (p.kind === "sweat" ? 1 : 0));
    }
  }

  function drawHud() {
    // wood scrap plates — time + grip only
    blitSprite(ctx, assets["sprites/ui/plate_sm.txt"], 4, 2);
    drawFont(ctx, time.toFixed(1), 14, 12, C.text, 1);

    blitSprite(ctx, assets["sprites/ui/plate_sm.txt"], W - 68, 2);
    drawFont(ctx, "GRIP", W - 56, 8, C.textDim, 1);
    ctx.fillStyle = PAL["2"];
    ctx.fillRect(W - 58, 18, 44, 5);
    ctx.fillStyle = gripBarSmooth < 0.25 ? C.danger : C.chalk;
    ctx.fillRect(W - 57, 19, Math.floor(42 * gripBarSmooth), 3);

    if (hint) {
      drawFont(ctx, hint, 10, H - 14, C.textDim, 1);
    }
    if (surgeWarn > 0) {
      drawFont(ctx, "SURGE", W / 2 - 20, 36, C.danger, 1);
    }
  }

  function updateParticles(dt) {
    for (const p of particles) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === "dust") p.vx *= 0.98;
      else p.vy += 60 * dt;
    }
    particles = particles.filter((p) => p.age < p.life);
  }

  function update(dt) {
    if (fallAnim !== null) {
      fallAnim += dt;
      angle += 10 * dt;
      shake = 5;
      handPhase = "letgo";
      tipLiftSmooth += (20 - tipLiftSmooth) * Math.min(1, dt * 8);
      updateParticles(dt);
      if (!fell) {
        fell = true;
        thump();
        stopFan();
        spawnDust(10);
      }
      if (fallAnim > 1.5) endRun();
      return;
    }
    time += dt;
    updateHint();
    if (handTimer > 0) handTimer -= dt;

    if (holding && !wasHolding) squeak();
    wasHolding = holding;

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
      whoosh();
      spawnDust(6);
    } else surgeWarn = 0;

    const drainMul = tutorial ? 0.55 : 1;
    const drain = (0.17 + omega * omega * 0.01) * dt * drainMul;
    if (holding) {
      grip -= drain;
      gripPos += (0.01 + omega * 0.003) * dt * (omega > 3.2 ? 1 : 0.3);
      if (grip < 0.35 && Math.random() < dt * 2) spawnSweat();
    } else {
      grip = Math.min(1, grip + (tutorial ? 0.42 : 0.32) * dt);
      gripPos += (0.085 + omega * omega * 0.007) * dt * (tutorial ? 0.5 : 1);
    }
    grip = Math.max(0, Math.min(1, grip));
    gripPos = Math.min(1.05, gripPos);

    // eased visual follow
    const tipTarget = (gripPos - 0.3) * 20;
    tipLiftSmooth += (tipTarget - tipLiftSmooth) * Math.min(1, dt * 10);
    gripBarSmooth += (grip - gripBarSmooth) * Math.min(1, easeOutCubic(Math.min(1, dt * 12)));

    if (omega > 2 && time - lastCreak > 1.4) {
      creak();
      lastCreak = time;
      if (Math.random() > 0.4) spawnDust(2);
    }

    setFanSpeed(omega);

    if (grip <= 0) holding = false;
    if (gripPos >= 1) {
      fallAnim = 0.001;
      return;
    }
    const prev = angle;
    angle += omega * dt;
    rotations += Math.abs(angle - prev) / (Math.PI * 2);
    shake = Math.max(0, shake - dt * 5) + (omega > 3.5 ? 0.5 : 0);
    updateParticles(dt);
  }

  function endRun() {
    stop();
    stopFan();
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
    ctx.fillStyle = PAL["7"];
    ctx.fillRect(-4, -4, W + 8, H + 8);

    if (fallAnim !== null) {
      drawCeiling(angle * 3, 8);
      drawMode7Floor(angle * 3, 8);
      drawParticles();
      drawFont(ctx, "FALLING", W / 2 - 30, H / 2, C.danger, 1);
      drawHands(ts);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      present();
      return;
    }

    drawCeiling(angle, omega);
    drawMode7Floor(angle, omega);
    drawFan();
    drawParticles();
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
    unlockAudio();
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
    stopFan();
    if (unbind) {
      unbind();
      unbind = null;
    }
  }

  window.addEventListener("resize", () => {
    if (running) layout();
  });

  return { start, stop, layout, getState: () => ({ time, grip, gripPos, fallAnim, handPhase, omega }) };
}
