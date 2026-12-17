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
  let __freeze = false;
  if (typeof window !== "undefined") {
    Object.defineProperty(window, "__fanFreeze", {
      get: () => __freeze,
      set: (v) => { __freeze = !!v; },
      configurable: true,
    });
    Object.defineProperty(window, "__fanAngle", {
      get: () => angle,
      set: (v) => { angle = +v; },
      configurable: true,
    });
    Object.defineProperty(window, "__fanOmega", {
      get: () => omega,
      set: (v) => { omega = +v; },
      configurable: true,
    });
  }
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
    // Floor starts just below eye-level hub plane (in-plane FPV, not top-down)
    const horizon = 102;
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
    // Ceiling band above the eye-level blade plane
    const ceilH = 102;
    ctx.fillStyle = PAL["8"];
    ctx.fillRect(0, 0, W, ceilH);
    ctx.fillStyle = PAL["9"];
    ctx.fillRect(0, 0, W, 14);
    const beamX = 48 + ((Math.cos(a * 0.6) * 50) | 0);
    ctx.fillStyle = PAL["9"];
    ctx.fillRect(beamX, 0, 22, ceilH - 8);
    ctx.fillStyle = PAL["7"];
    ctx.fillRect(beamX + 22, 0, 8, ceilH - 8);
    blitSprite(ctx, assets["sprites/world/skylight.txt"], beamX - 10, 8);
    {
      const th = a * 0.85;
      const x = (W / 2 + Math.cos(th) * 150 - 40) | 0;
      const y = (20 + Math.sin(th) * 14) | 0;
      blitSprite(ctx, assets["sprites/world/wall_window.txt"], x, y);
    }
    {
      const th = a * 0.85 + 2.4;
      const x = (W / 2 + Math.cos(th) * 130 - 20) | 0;
      const y = (28 + Math.sin(th) * 12) | 0;
      blitSprite(ctx, assets["sprites/world/picture.txt"], x, y);
    }
    {
      const th = a * 1.05 + 1.1;
      const x = (W / 2 + Math.cos(th) * 95 - 14) | 0;
      const y = (34 + Math.sin(th) * 10) | 0;
      blitSprite(ctx, assets["sprites/world/lamp.txt"], x, y);
    }
    if (speed > 3.2) {
      ctx.fillStyle = PAL["7"];
      for (let i = 0; i < 4; i++) {
        const y = 6 + ((a * 31 + i * 13) % 52);
        ctx.fillRect(0, y, 12 + (i % 3) * 8, 1);
      }
    }
  }

  /** Edge-on walnut blade: horizontal eye-level slab (thickness), not paddle top. */
  function drawEdgeSlab(x0, y0, dirX, length, thick, opts = {}) {
    const { shadow = false, smear = false } = opts;
    const steps = Math.max(10, length | 0);
    if (!shadow) {
      // chunky brass bracket where edge meets hub
      const bx = dirX > 0 ? x0 - 4 : x0 - 16;
      ctx.fillStyle = PAL["1"];
      ctx.fillRect(bx, y0 - 4, 16, thick + 8);
      ctx.fillStyle = PAL.H;
      ctx.fillRect(bx + 1, y0 - 3, 14, thick + 6);
      ctx.fillStyle = PAL.I;
      ctx.fillRect(bx + 2, y0 - 2, 12, thick + 4);
      ctx.fillStyle = PAL.J;
      ctx.fillRect(bx + 4, y0, 8, thick);
      ctx.fillStyle = PAL["1"];
      ctx.fillRect(bx + 6, y0 + ((thick / 2) | 0) - 1, 3, 3);
    }
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const x = (x0 + dirX * i) | 0;
      const y = y0 | 0;
      if (x < -2 || x >= W + 2) continue;
      const tw = Math.max(5, (thick * (1 - t * 0.18)) | 0);
      if (shadow) {
        ctx.fillStyle = PAL["1"];
        ctx.fillRect(x, y + 2, 1, tw);
        continue;
      }
      if (smear && t > 0.62 && i % 3 === 0) continue;
      // Dark walnut EDGE only (no light top-face strip — that reads as looking down)
      ctx.fillStyle = PAL["1"];
      ctx.fillRect(x, y - 1, 1, tw + 2);
      ctx.fillStyle = PAL["1"];
      ctx.fillRect(x, y, 1, tw);
      ctx.fillStyle = PAL["2"];
      ctx.fillRect(x, y + 1, 1, Math.max(1, tw - 2));
      if (smear && t > 0.8 && i % 2 === 0) {
        ctx.fillStyle = PAL["2"];
        ctx.fillRect(x + dirX * 2, y, 2, tw);
      }
    }
  }

  function drawFarTipBehindHub(cx, cy, shadow) {
    // Peek of far blade tucked behind hub — short, no upward spoke
    const w = 18;
    const h = 6;
    const x = (cx - w / 2) | 0;
    const y = (cy - 8) | 0;
    if (shadow) {
      ctx.fillStyle = PAL["1"];
      ctx.fillRect(x, y + 1, w, h);
      return;
    }
    ctx.fillStyle = PAL["1"];
    ctx.fillRect(x, y - 1, w, h + 2);
    ctx.fillStyle = PAL["2"];
    ctx.fillRect(x + 1, y, w - 2, h);
  }

  function drawFan() {
    // Eye in the plane of rotation: hub at eye level; left/right edge slabs sweep past.
    const cx = W / 2;
    const cy = 98;
    const smear = omega > 3.8;

    const others = [];
    for (let b = 1; b < 4; b++) {
      const th = angle + Math.PI / 2 + (b * Math.PI) / 2;
      others.push({ side: Math.cos(th), depth: Math.sin(th) });
    }
    others.sort((a, b) => a.depth - b.depth);

    const tipLift = tipLiftSmooth;
    blitSprite(ctx, assets["sprites/fan/blade.txt"], 92, 100 + tipLift * 0.3);

    // Far tip first (behind hub)
    for (const o of others) {
      if (o.depth < -0.55 && Math.abs(o.side) < 0.5) {
        drawFarTipBehindHub(cx, cy, true);
        drawFarTipBehindHub(cx, cy, false);
        break;
      }
    }

    function drawSide(o, shadow) {
      if (o.depth > 0.88) return;
      // Far hemisphere with little lateral extent = tip only (already drawn)
      if (o.depth < -0.55 && Math.abs(o.side) < 0.5) return;
      const absSide = Math.abs(o.side);
      if (absSide < 0.15) return;
      const dirX = o.side >= 0 ? 1 : -1;
      const length = 55 + absSide * 125;
      // Thin edge-on slab (blade thickness), high-contrast walnut
      const thick = 6 + absSide * 3 + Math.max(0, o.depth) * 1;
      const y = (cy - 1 + Math.max(0, o.depth) * 5) | 0;
      drawEdgeSlab(cx + dirX * 10, y, dirX, length, thick, {
        shadow,
        smear: !shadow && smear,
      });
    }

    for (const o of others) drawSide(o, true);
    for (const o of others) {
      if (o.depth > 0.05) continue;
      drawSide(o, false);
    }
    blitSprite(ctx, assets["sprites/fan/hub.txt"], cx - 40, cy - 30);
    for (const o of others) {
      if (o.depth <= 0.05) continue;
      drawSide(o, false);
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
    if (__freeze) {
      updateParticles(dt);
      return;
    }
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
