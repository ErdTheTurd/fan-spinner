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
/** Ceiling-height FPV: eye near blade plane, floor far below */
const EYE_Y = 64;
const CEIL_H = 50;
const HORIZON = 172;
/** Visible ~14° pitch as vertical shear across the blade span (clear parallelogram) */
const BLADE_PITCH = 18;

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
  let grip = 1;
  let gripPos = 0.38;
  let time = 0;
  let rotations = 0;
  let surgeTimer = 14;
  let surgeWarn = 0;
  let fallAnim = null;
  let shake = 0;
  let hint = "";
  let handTimer = 0;
  let particles = [];
  let tipLiftSmooth = 0;
  let gripBarSmooth = 1;
  let slipMeterSmooth = 0;
  let lastCreak = 0;
  let fell = false;
  let lastFingerCount = 0;

  // Left: pinky→index  Right: index→pinky
  const LEFT_KEYS = ["KeyA", "KeyS", "KeyD", "KeyF"];
  const RIGHT_KEYS = ["KeyJ", "KeyK", "KeyL", "Semicolon"];
  const FINGER_KEYS = [...LEFT_KEYS, ...RIGHT_KEYS];
  const fingers = Object.fromEntries(FINGER_KEYS.map((k) => [k, false]));

  function fingersDown() {
    return FINGER_KEYS.reduce((n, k) => n + (fingers[k] ? 1 : 0), 0);
  }

  function gripStrength() {
    return fingersDown() / 8;
  }

  function neededStrength() {
    // Rises with fan speed — low speed needs a couple fingers, high needs most
    return Math.max(0.12, Math.min(0.95, 0.1 + omega * 0.14));
  }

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
    Object.defineProperty(window, "__fanGripPos", {
      get: () => gripPos,
      set: (v) => {
        gripPos = Math.max(0, Math.min(1.05, +v));
        tipLiftSmooth = (gripPos - 0.3) * 20;
        slipMeterSmooth = Math.max(0, Math.min(1, (gripPos - 0.2) / 0.8));
      },
      configurable: true,
    });
    Object.defineProperty(window, "__fanFingers", {
      get: () => ({ ...fingers }),
      set: (v) => {
        for (const k of FINGER_KEYS) fingers[k] = !!(v && v[k]);
        grip = gripStrength();
        gripBarSmooth = grip;
      },
      configurable: true,
    });
  }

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
    // Integer nearest-neighbor fit with letterboxing (CSS fills the rest)
    const padX = 8;
    const padY = 8;
    const maxW = Math.max(W, window.innerWidth - padX * 2);
    const maxH = Math.max(H, window.innerHeight - padY * 2);
    scale = Math.max(1, Math.floor(Math.min(maxW / W, maxH / H)));
    displayCanvas.width = W * scale;
    displayCanvas.height = H * scale;
    displayCanvas.style.width = `${W * scale}px`;
    displayCanvas.style.height = `${H * scale}px`;
    dctx = displayCanvas.getContext("2d", { alpha: false });
    dctx.imageSmoothingEnabled = false;
    dctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  function spawnDust(n = 4) {
    for (let i = 0; i < n; i++) {
      particles.push({
        kind: "dust",
        x: 140 + Math.random() * 100,
        y: EYE_Y + 20 + Math.random() * 30,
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
    time = 0;
    rotations = 0;
    surgeTimer = 14;
    surgeWarn = 0;
    fallAnim = null;
    shake = 0;
    handTimer = 0;
    particles = [];
    tipLiftSmooth = 0;
    gripBarSmooth = 1;
    slipMeterSmooth = 0;
    lastCreak = 0;
    fell = false;
    lastFingerCount = 0;
    for (const k of FINGER_KEYS) fingers[k] = false;
    updateHint();
  }

  function updateHint() {
    if (time < 3) hint = "ASDF JKL; EACH KEY A FINGER";
    else if (time < 6) hint = "MORE SPEED NEEDS MORE FINGERS";
    else if (time < 9) hint = "SLIP? GRIP HARDER. IN TOWARD HUB";
    else hint = "";
  }

  function clearFingers() {
    for (const k of FINGER_KEYS) fingers[k] = false;
  }

  function shiftInward() {
    if (fallAnim) return;
    if (fingersDown() < 1) return;
    gripPos = Math.max(0.18, gripPos - 0.055);
    handTimer = 0.2;
    squeak();
    spawnDust(3);
    shake = Math.max(shake, 1.2);
  }

  function bindInput() {
    const onKeyDown = (e) => {
      if (e.target?.closest?.("input,textarea,.hud-btn")) return;
      if (FINGER_KEYS.includes(e.code)) {
        e.preventDefault();
        if (e.repeat) return;
        unlockAudio();
        fingers[e.code] = true;
        if (handTimer <= 0) {
          handTimer = 0.12;
          squeak();
        }
        return;
      }
      if (["ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
        e.preventDefault();
        if (e.code !== "Space") {
          unlockAudio();
          shiftInward();
        }
      }
    };
    const onKeyUp = (e) => {
      if (FINGER_KEYS.includes(e.code)) {
        e.preventDefault();
        fingers[e.code] = false;
      }
    };
    const onBlur = () => clearFingers();
    const onVis = () => {
      if (document.hidden) clearFingers();
    };
    const btn = document.getElementById("btn-shift-in");
    const onIn = (e) => {
      e.preventDefault();
      e.stopPropagation();
      unlockAudio();
      shiftInward();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    document.addEventListener("visibilitychange", onVis);
    btn?.addEventListener("pointerdown", onIn);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("visibilitychange", onVis);
      btn?.removeEventListener("pointerdown", onIn);
      clearFingers();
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
    // Floor is FAR below — small Mode-7 wedge at the bottom of the view
    const horizon = HORIZON;
    const bottom = H;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    // Tiny scale0 = distant floor from ceiling height
    const scale0 = 6 + gripPos * 5;
    const fh = bottom - horizon;
    const img = ctx.getImageData(0, horizon, W, fh);
    const data = img.data;
    for (let sy = 0; sy < fh; sy++) {
      const depth = (sy + 4) / (fh + 4);
      const rowScale = scale0 / (depth * depth * 10 + 0.55);
      const yWorld = rowScale;
      for (let sx = 0; sx < W; sx++) {
        const xOff = (sx - W / 2) / W;
        const xWorld = xOff * rowScale * 3.2;
        const rx = xWorld * cos - yWorld * sin;
        const ry = xWorld * sin + yWorld * cos;
        const [r, g, b] = sampleFloor(rx + 32, ry + 32);
        const i = (sy * W + sx) * 4;
        data[i] = r;
        data[i + 1] = g;
        data[i + 2] = b;
        data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, horizon);
    // Hard pixel smear streaks at high speed (not soft blur)
    if (speed > 3.2) {
      ctx.fillStyle = PAL["8"];
      for (let i = 0; i < 5; i++) {
        const x = (((a * 55 + i * 61) % (W + 24)) - 12) | 0;
        ctx.fillRect(x, horizon + 2 + i * 8, 10 + (i % 3) * 4, 1);
      }
    }
  }

  function drawPopcornCeiling() {
    ctx.fillStyle = PAL["7"];
    ctx.fillRect(0, 0, W, CEIL_H);
    // Dense popcorn stipple — hard pixels, readable as ceiling
    for (let y = 0; y < CEIL_H; y++) {
      for (let x = 0; x < W; x++) {
        const n = ((x * 17 + y * 31) ^ (x * 7 + y * 13)) & 7;
        if (n === 0) {
          ctx.fillStyle = PAL["9"];
          ctx.fillRect(x, y, 1, 1);
        } else if (n === 1) {
          ctx.fillStyle = PAL["8"];
          ctx.fillRect(x, y, 1, 1);
        } else if (n === 2) {
          ctx.fillStyle = PAL["6"];
          ctx.fillRect(x, y, 1, 1);
        } else if (n === 3) {
          ctx.fillStyle = PAL["5"];
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    // Ceiling/wall join
    ctx.fillStyle = PAL["2"];
    ctx.fillRect(0, CEIL_H - 2, W, 2);
  }

  function drawDownrodAndMotor(cx, eyeY) {
    // Canopy plate on ceiling
    ctx.fillStyle = PAL["1"];
    ctx.fillRect(cx - 18, 0, 36, 6);
    ctx.fillStyle = PAL.H;
    ctx.fillRect(cx - 16, 1, 32, 4);
    ctx.fillStyle = PAL.I;
    ctx.fillRect(cx - 12, 2, 24, 2);
    // Downrod
    ctx.fillStyle = PAL["1"];
    ctx.fillRect(cx - 3, 5, 6, eyeY - 28);
    ctx.fillStyle = PAL.H;
    ctx.fillRect(cx - 2, 5, 4, eyeY - 28);
    ctx.fillStyle = PAL.J;
    ctx.fillRect(cx - 1, 8, 1, eyeY - 34);
    // Motor housing above hub
    ctx.fillStyle = PAL["1"];
    ctx.fillRect(cx - 22, eyeY - 28, 44, 18);
    ctx.fillStyle = PAL["2"];
    ctx.fillRect(cx - 20, eyeY - 26, 40, 14);
    ctx.fillStyle = PAL.H;
    ctx.fillRect(cx - 16, eyeY - 24, 32, 10);
    ctx.fillStyle = PAL.I;
    ctx.fillRect(cx - 12, eyeY - 22, 24, 6);
    // Light kit under hub (small glass bowl)
    ctx.fillStyle = PAL["1"];
    ctx.fillRect(cx - 14, eyeY + 18, 28, 10);
    ctx.fillStyle = PAL["9"];
    ctx.fillRect(cx - 12, eyeY + 19, 24, 7);
    ctx.fillStyle = PAL.J;
    ctx.fillRect(cx - 8, eyeY + 21, 16, 3);
  }

  function drawRoom(a, speed) {
    // Ceiling height: popcorn above, tall walls running DOWN, floor far below
    drawPopcornCeiling();

    // Wall band from under ceiling to floor horizon
    ctx.fillStyle = PAL["8"];
    ctx.fillRect(0, CEIL_H, W, HORIZON - CEIL_H);
    // Soft sun wash as hard bands (no alpha)
    ctx.fillStyle = PAL["9"];
    ctx.fillRect(0, CEIL_H, W, 6);
    ctx.fillStyle = PAL["7"];
    ctx.fillRect(0, HORIZON - 10, W, 10);

    // Baseboard just above distant floor
    ctx.fillStyle = PAL["2"];
    ctx.fillRect(0, HORIZON - 4, W, 4);
    ctx.fillStyle = PAL["1"];
    ctx.fillRect(0, HORIZON - 1, W, 1);

    // Spinning room props — tiny and BELOW eye (TV/lamp tops well under blade plane)
    const spin = (th, radius, yBase, draw) => {
      const x = (W / 2 + Math.cos(th) * radius) | 0;
      const y = yBase | 0;
      draw(x, y);
    };

    // Window just under ceiling lip
    spin(a * 0.85, 168, CEIL_H + 4, (x, y) => {
      blitSprite(ctx, assets["sprites/world/wall_window.txt"], x - 40, y);
    });
    // Picture on wall — still below eye
    spin(a * 0.85 + 2.4, 148, EYE_Y + 36, (x, y) => {
      blitSprite(ctx, assets["sprites/world/picture.txt"], x - 14, y);
    });
    // Lamp — shade top far below eye, near distant floor
    spin(a * 1.05 + 1.1, 118, HORIZON - 36, (x, y) => {
      // Draw lamp smaller by clipping to a short stub
      ctx.fillStyle = PAL["1"];
      ctx.fillRect(x - 6, y, 12, 20);
      ctx.fillStyle = PAL["6"];
      ctx.fillRect(x - 5, y + 1, 10, 8);
      ctx.fillStyle = PAL["2"];
      ctx.fillRect(x - 1, y + 9, 2, 11);
    });
    // TV top well below eye — tiny near floor
    spin(a * 0.9 + 0.6, 132, HORIZON - 22, (x, y) => {
      ctx.fillStyle = PAL["1"];
      ctx.fillRect(x - 14, y, 28, 12);
      ctx.fillStyle = PAL["2"];
      ctx.fillRect(x - 12, y + 1, 24, 8);
      ctx.fillStyle = PAL.P;
      ctx.fillRect(x - 10, y + 2, 20, 5);
    });
    // Side table — tiny
    spin(a * 1.1 + 3.5, 100, HORIZON - 16, (x, y) => {
      ctx.fillStyle = PAL["3"];
      ctx.fillRect(x - 7, y, 14, 6);
      ctx.fillStyle = PAL["2"];
      ctx.fillRect(x - 5, y + 6, 2, 5);
      ctx.fillRect(x + 3, y + 6, 2, 5);
    });

    if (speed > 3.2) {
      ctx.fillStyle = PAL["7"];
      for (let i = 0; i < 5; i++) {
        const y = CEIL_H + 4 + (((a * 40 + i * 17) | 0) % (HORIZON - CEIL_H - 20));
        ctx.fillRect(0, y, 8 + (i % 3) * 6, 1);
      }
    }
  }

  /**
   * Pitched ceiling-fan blade (~14°): slanted parallelogram edge + face sliver.
   * yOfs(x) — absolute vertical offset so multi-segment blades stay continuous.
   * shearSign flips for left- vs right-pointing other blades.
   */
  function drawPitchedBlade(x0, x1, y, shearSign, opts = {}) {
    const {
      shadow = false,
      smear = false,
      brass = null,
      faceH = 8,
      edgeH = 3,
      // Absolute span for continuous pitch (player blade across hub gap)
      spanLeft = null,
      spanRight = null,
    } = opts;
    const left = Math.min(x0, x1) | 0;
    const right = Math.max(x0, x1) | 0;
    if (right - left < 2) return;
    const yy = y | 0;
    const sL = spanLeft != null ? spanLeft : left;
    const sR = spanRight != null ? spanRight : right;
    const span = Math.max(1, sR - sL);
    const pitch = BLADE_PITCH * (shearSign >= 0 ? 1 : -1);

    const yOffAt = (x) => Math.round(((x - sL) / span) * pitch);

    if (shadow) {
      for (let x = left; x < right; x++) {
        const yOff = yOffAt(x) + 2;
        ctx.fillStyle = PAL["1"];
        ctx.fillRect(x, yy + yOff, 1, edgeH + faceH + 1);
      }
      return;
    }

    for (let x = left; x < right; x++) {
      const yOff = yOffAt(x);
      // Dark leading edge (bottom of pitch)
      ctx.fillStyle = PAL["1"];
      ctx.fillRect(x, yy + yOff + faceH, 1, edgeH + 1);
      ctx.fillStyle = PAL["2"];
      ctx.fillRect(x, yy + yOff + faceH, 1, edgeH);
      // Pitched upper face — lighter wood parallelogram
      ctx.fillStyle = PAL["6"];
      ctx.fillRect(x, yy + yOff, 1, faceH);
      ctx.fillStyle = PAL["5"];
      ctx.fillRect(x, yy + yOff + 1, 1, Math.max(1, faceH - 2));
      ctx.fillStyle = PAL["4"];
      ctx.fillRect(x, yy + yOff + faceH - 2, 1, 2);
      // Bright diagonal top lip
      ctx.fillStyle = PAL["9"];
      ctx.fillRect(x, yy + yOff, 1, 1);
      ctx.fillStyle = PAL["1"];
      ctx.fillRect(x, yy + yOff - 1, 1, 1);
      ctx.fillRect(x, yy + yOff + faceH + edgeH, 1, 1);
      if (((x - left) % 10) === 0) {
        ctx.fillStyle = PAL["3"];
        ctx.fillRect(x, yy + yOff + 2, 1, faceH - 3);
      }
      if (smear && ((x - left) % 4) === 0) {
        ctx.fillStyle = PAL["8"];
        ctx.fillRect(x + 1, yy + yOff, 2, 1);
        ctx.fillRect(x + 3, yy + yOff + faceH + edgeH - 1, 2, 1);
      }
    }

    if (brass != null) {
      const by = yy + yOffAt(brass | 0) - 2;
      const bx = (brass | 0) - 6;
      ctx.fillStyle = PAL["1"];
      ctx.fillRect(bx, by, 13, edgeH + faceH + 6);
      ctx.fillStyle = PAL.H;
      ctx.fillRect(bx + 1, by + 1, 11, edgeH + faceH + 4);
      ctx.fillStyle = PAL.I;
      ctx.fillRect(bx + 2, by + 2, 9, edgeH + faceH + 2);
      ctx.fillStyle = PAL.J;
      ctx.fillRect(bx + 4, by + 3 + ((edgeH / 2) | 0), 5, 3);
    }
  }

  function drawFan() {
    const cx = W / 2;
    const eyeY = EYE_Y;
    const smear = omega > 3.8;
    const hubPad = 34;

    const others = [];
    for (let b = 1; b < 4; b++) {
      const th = angle + Math.PI / 2 + (b * Math.PI) / 2;
      others.push({ side: Math.cos(th), depth: Math.sin(th), th });
    }
    others.sort((a, b) => a.depth - b.depth);

    // Player blade under hands — ONE continuous pitch across both halves
    const slip = Math.max(0, gripPos - 0.22);
    const handL = 36 - Math.floor(slip * 40);
    const handR = W - 36 + Math.floor(slip * 40);
    const playerOpts = { spanLeft: handL, spanRight: handR, faceH: 9, edgeH: 3 };

    drawPitchedBlade(handL, cx - hubPad, eyeY, 1, { ...playerOpts, shadow: true });
    drawPitchedBlade(cx + hubPad, handR, eyeY, 1, { ...playerOpts, shadow: true });
    drawPitchedBlade(handL, cx - hubPad, eyeY, 1, {
      ...playerOpts,
      brass: cx - hubPad,
    });
    drawPitchedBlade(cx + hubPad, handR, eyeY, 1, {
      ...playerOpts,
      brass: cx + hubPad,
    });

    function drawOther(o, shadow) {
      if (o.depth > 0.92) return;
      const absSide = Math.abs(o.side);
      const shear = o.side >= 0 ? 1 : -1;
      if (o.depth < -0.55 && absSide < 0.45) {
        const tip = 14 + absSide * 18;
        drawPitchedBlade(cx - tip, cx + tip, eyeY, shear, {
          shadow,
          faceH: 4,
          edgeH: 2,
        });
        return;
      }
      if (absSide < 0.1) return;
      const dirX = o.side >= 0 ? 1 : -1;
      const length = 36 + absSide * 145;
      const x0 = cx + dirX * hubPad;
      const x1 = x0 + dirX * length;
      // Deliberate pixel smear: hard offsets, not blur
      if (!shadow && smear) {
        drawPitchedBlade(x0 + dirX * 3, x1 + dirX * 3, eyeY, shear, {
          shadow: true,
          faceH: 5,
          edgeH: 2,
        });
        drawPitchedBlade(x0 + dirX * 6, x1 + dirX * 6, eyeY, shear, {
          shadow: true,
          faceH: 4,
          edgeH: 2,
        });
      }
      drawPitchedBlade(x0, x1, eyeY, shear, {
        shadow,
        smear: !shadow && smear,
        brass: shadow ? null : x0,
        faceH: 6,
        edgeH: 3,
      });
    }

    for (const o of others) drawOther(o, true);
    for (const o of others) {
      if (o.depth > 0.05) continue;
      drawOther(o, false);
    }

    drawDownrodAndMotor(cx, eyeY);
    blitSprite(ctx, assets["sprites/fan/hub.txt"], cx - 40, eyeY - 22);

    for (const o of others) {
      if (o.depth <= 0.05) continue;
      drawOther(o, false);
    }
  }

  function handRemaps() {
    const top = OUTFITS.tops.find((t) => t.id === save.outfit.top) || OUTFITS.tops[0];
    const sleeve = SLEEVE_MAPS[top.sleeveKey] || SLEEVE_MAPS.tee;
    const glove = GLOVE_MAPS[save.outfit.gloves] || null;
    const skin = skinMap(save.character.skin);
    return [skin, sleeve, glove];
  }

  function resolveSkinCols() {
    const map = skinMap(save.character.skin);
    const midCh = map.F || "F";
    const darkCh = map.E || "E";
    const lightCh = map.G || "G";
    return {
      mid: PAL[midCh] || PAL.F,
      dark: PAL[darkCh] || PAL.E,
      light: PAL[lightCh] || PAL.G,
      ink: PAL["1"],
    };
  }

  /** Draw one finger: curled down over the blade when held, raised when open. */
  function drawFingerCurl(fx, fy, held, skin, mirror) {
    const w = 7;
    if (held) {
      // curl wrapping over the eye-line edge
      ctx.fillStyle = skin.ink;
      ctx.fillRect(fx - 1, fy + 2, w + 2, 16);
      ctx.fillStyle = skin.dark;
      ctx.fillRect(fx, fy + 3, w, 14);
      ctx.fillStyle = skin.mid;
      ctx.fillRect(fx + 1, fy + 4, w - 2, 10);
      ctx.fillStyle = skin.light;
      ctx.fillRect(fx + (mirror ? 1 : w - 3), fy + 5, 2, 6);
      // knuckle bump above blade
      ctx.fillStyle = skin.mid;
      ctx.fillRect(fx, fy - 2, w, 5);
      ctx.fillStyle = skin.light;
      ctx.fillRect(fx + 1, fy - 1, w - 2, 2);
    } else {
      // raised open finger
      ctx.fillStyle = skin.ink;
      ctx.fillRect(fx - 1, fy - 10, w + 2, 12);
      ctx.fillStyle = skin.mid;
      ctx.fillRect(fx, fy - 9, w, 10);
      ctx.fillStyle = skin.light;
      ctx.fillRect(fx + 1, fy - 8, w - 2, 3);
    }
  }

  /** Fully opaque hand — solid silhouette first, then sprite detail on top */
  function fillSolidHand(ox, oy, mirror) {
    const skin = resolveSkinCols();
    const top = OUTFITS.tops.find((t) => t.id === save.outfit.top) || OUTFITS.tops[0];
    const sleeve = SLEEVE_MAPS[top.sleeveKey] || SLEEVE_MAPS.tee;
    const sleeveMid = PAL[sleeve.S || "S"] || PAL.N;
    const sleeveDark = PAL[sleeve.U || "U"] || PAL["2"];
    // Opaque silhouette covering sleeve, palm, and finger zone (blocks blade behind)
    ctx.fillStyle = PAL["1"];
    ctx.fillRect(ox + 12, oy, 60, 56);
    ctx.fillStyle = sleeveDark;
    ctx.fillRect(ox + 13, oy + 1, 58, 16);
    ctx.fillStyle = sleeveMid;
    ctx.fillRect(ox + 15, oy + 3, 54, 12);
    ctx.fillStyle = skin.dark;
    ctx.fillRect(ox + 13, oy + 16, 58, 38);
    ctx.fillStyle = skin.mid;
    ctx.fillRect(ox + 15, oy + 18, 54, 34);
    ctx.fillStyle = skin.light;
    ctx.fillRect(ox + (mirror ? 16 : 50), oy + 20, 12, 22);
  }

  function drawHands(t) {
    const remaps = handRemaps();
    const skin = resolveSkinCols();
    const strength = gripStrength();
    const need = neededStrength();
    const slipping = strength + 0.02 < need;
    const n = fingersDown();

    const basePhase = fallAnim || n === 0 ? "letgo" : slipping || strength < 0.35 ? "strain" : "letgo";

    const slip = Math.max(0, gripPos - 0.22);
    const creep = Math.floor(slip * 40);
    const shakeX = slipping ? Math.round(Math.sin(t * 0.06) * 2) : 0;
    const leftX = -2 + shakeX - creep;
    const rightX = 302 - shakeX + creep;
    const handY = EYE_Y - 18;

    ctx.globalAlpha = 1;
    fillSolidHand(leftX, handY, false);
    fillSolidHand(rightX, handY, true);

    const left = assets[`sprites/hands/left_${basePhase}.txt`] || assets["sprites/hands/left_letgo.txt"];
    const right = assets[`sprites/hands/right_${basePhase}.txt`] || assets["sprites/hands/right_letgo.txt"];
    blitSprite(ctx, left, leftX, handY, { remaps, alpha: 1 });
    blitSprite(ctx, right, rightX, handY, { remaps, alpha: 1 });

    const leftSlots = [18, 30, 42, 54];
    const rightSlots = [18, 30, 42, 54];
    const curlY = handY + 16;
    for (let i = 0; i < 4; i++) {
      drawFingerCurl(leftX + leftSlots[i], curlY, fingers[LEFT_KEYS[i]], skin, false);
      drawFingerCurl(rightX + rightSlots[i], curlY, fingers[RIGHT_KEYS[i]], skin, true);
    }
    // Seal any remaining transparent sprite holes with opaque skin patches
    ctx.fillStyle = skin.mid;
    for (const ox of [leftX, rightX]) {
      ctx.fillRect(ox + 16, handY + 28, 48, 8);
    }
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.fillStyle = p.col;
      const s = p.kind === "sweat" ? 2 : 1;
      ctx.fillRect(p.x | 0, p.y | 0, s, s + (p.kind === "sweat" ? 1 : 0));
    }
  }

  function drawKeyCap(x, y, label, lit) {
    ctx.fillStyle = lit ? PAL.K : PAL["2"];
    ctx.fillRect(x, y, 11, 11);
    ctx.fillStyle = lit ? PAL["9"] : PAL["5"];
    ctx.fillRect(x + 1, y + 1, 9, 8);
    ctx.fillStyle = lit ? PAL.L : PAL["3"];
    ctx.fillRect(x + 1, y + 8, 9, 2);
    drawFont(ctx, label, x + 3, y + 2, lit ? PAL["1"] : PAL["8"], 1);
  }

  function drawHud() {
    blitSprite(ctx, assets["sprites/ui/plate_sm.txt"], 4, 2);
    drawFont(ctx, time.toFixed(1), 14, 12, C.text, 1);

    // Slip meter — fills as you slide toward the tip
    blitSprite(ctx, assets["sprites/ui/plate_sm.txt"], W - 68, 2);
    drawFont(ctx, "SLIP", W - 56, 8, C.textDim, 1);
    ctx.fillStyle = PAL["2"];
    ctx.fillRect(W - 58, 18, 44, 5);
    const slipFill = Math.max(0, Math.min(1, slipMeterSmooth));
    ctx.fillStyle = slipFill > 0.7 ? C.danger : slipFill > 0.4 ? PAL.O : C.chalk;
    ctx.fillRect(W - 57, 19, Math.floor(42 * slipFill), 3);

    // Key-cap HUD: A S D F / J K L ;
    const labelsL = ["A", "S", "D", "F"];
    const labelsR = ["J", "K", "L", ";"];
    const baseY = H - 28;
    let x = 48;
    for (let i = 0; i < 4; i++) {
      drawKeyCap(x + i * 13, baseY, labelsL[i], fingers[LEFT_KEYS[i]]);
    }
    x = W - 48 - 4 * 13;
    for (let i = 0; i < 4; i++) {
      drawKeyCap(x + i * 13, baseY, labelsR[i], fingers[RIGHT_KEYS[i]]);
    }

    if (hint) {
      drawFont(ctx, hint, 10, H - 42, C.textDim, 1);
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
      // Keep HUD meters reflecting live finger/slip state while frozen for captures
      const strength = gripStrength();
      grip = strength;
      gripBarSmooth += (strength - gripBarSmooth) * Math.min(1, dt * 14);
      slipMeterSmooth += (Math.max(0, Math.min(1, (gripPos - 0.2) / 0.8)) - slipMeterSmooth) * Math.min(1, dt * 10);
      updateParticles(dt);
      return;
    }
    if (fallAnim !== null) {
      fallAnim += dt;
      angle += 10 * dt;
      shake = 5;
      clearFingers();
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

    const n = fingersDown();
    if (n > lastFingerCount) squeak();
    lastFingerCount = n;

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

    const strength = gripStrength();
    const need = neededStrength();
    const deficit = need - strength;
    grip = strength;

    // Not enough fingers for this speed → gradual slide toward the tip
    if (deficit > 0.02) {
      const slipRate = (0.035 + deficit * 0.22 + omega * 0.008) * (tutorial ? 0.55 : 1);
      gripPos += slipRate * dt;
      if (Math.random() < dt * (1 + deficit * 3)) spawnSweat();
      shake = Math.max(shake, 0.6 + deficit * 2);
    } else if (strength >= need && n > 0) {
      // Recoverable: gripping harder slowly crawls back toward the hub
      gripPos -= (0.04 + strength * 0.05) * dt;
    } else if (n === 0) {
      // No fingers at all — still a slow slip, never an instant fall
      gripPos += (0.05 + omega * 0.01) * dt * (tutorial ? 0.45 : 1);
    }
    gripPos = Math.max(0.18, Math.min(1.05, gripPos));

    const tipTarget = (gripPos - 0.3) * 20;
    tipLiftSmooth += (tipTarget - tipLiftSmooth) * Math.min(1, dt * 10);
    gripBarSmooth += (strength - gripBarSmooth) * Math.min(1, easeOutCubic(Math.min(1, dt * 12)));
    const slipTarget = Math.max(0, Math.min(1, (gripPos - 0.2) / 0.8));
    slipMeterSmooth += (slipTarget - slipMeterSmooth) * Math.min(1, dt * 10);

    if (omega > 2 && time - lastCreak > 1.4) {
      creak();
      lastCreak = time;
      if (Math.random() > 0.4) spawnDust(2);
    }

    setFanSpeed(omega);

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
    dctx.setTransform(1, 0, 0, 1, 0, 0);
    dctx.clearRect(0, 0, displayCanvas.width, displayCanvas.height);
    // Integer nearest-neighbor upscale only
    dctx.drawImage(buffer, 0, 0, W, H, 0, 0, W * scale, H * scale);
  }

  function render(ts) {
    // Integer-pixel camera shake only — no sub-pixel smear
    const sx = Math.round((Math.random() - 0.5) * shake * 2);
    const sy = Math.round((Math.random() - 0.5) * shake * 2);
    ctx.setTransform(1, 0, 0, 1, sx, sy);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.fillStyle = PAL["7"];
    ctx.fillRect(-4, -4, W + 8, H + 8);

    if (fallAnim !== null) {
      drawRoom(angle * 3, 8);
      drawMode7Floor(angle * 3, 8);
      drawParticles();
      drawFont(ctx, "FALLING", W / 2 - 30, H / 2, C.danger, 1);
      drawHands(ts);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      present();
      return;
    }

    drawRoom(angle, omega);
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

  return {
    start,
    stop,
    layout,
    getState: () => ({
      time,
      grip,
      gripPos,
      fallAnim,
      omega,
      fingers: { ...fingers },
      fingersDown: fingersDown(),
      need: neededStrength(),
    }),
  };
}
