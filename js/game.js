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
    // Floor starts just below eye-level hub plane (in-plane FPV, not top-down)
    const horizon = 108;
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
    const ceilH = 108;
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

  /**
   * Perfectly perpendicular: pure edge-on walnut band on the eye line.
   * No top/bottom face, no tilt, no trapezoid — thickness only.
   */
  function drawEdgeBand(x0, x1, y, thick, opts = {}) {
    const { shadow = false, smear = false, brass = null } = opts;
    const left = Math.min(x0, x1) | 0;
    const right = Math.max(x0, x1) | 0;
    const w = right - left;
    if (w < 2) return;
    const yy = y | 0;
    if (shadow) {
      ctx.fillStyle = PAL["1"];
      ctx.fillRect(left, yy + 2, w, thick);
      return;
    }
    // outline
    ctx.fillStyle = PAL["1"];
    ctx.fillRect(left, yy - 1, w, thick + 2);
    // solid walnut edge (no light top face)
    ctx.fillStyle = PAL["1"];
    ctx.fillRect(left, yy, w, thick);
    ctx.fillStyle = PAL["2"];
    ctx.fillRect(left, yy + 1, w, Math.max(1, thick - 2));
    // sparse edge grain
    ctx.fillStyle = PAL["1"];
    for (let x = left + 8; x < right - 4; x += 11) {
      ctx.fillRect(x, yy, 1, thick);
    }
    if (smear) {
      ctx.fillStyle = PAL["8"];
      for (let x = left + 10; x < right - 6; x += 7) {
        ctx.fillRect(x, yy, 2, 1);
        ctx.fillRect(x + 2, yy + thick - 1, 2, 1);
      }
    }
    if (brass != null) {
      const bx = (brass | 0) - 7;
      ctx.fillStyle = PAL["1"];
      ctx.fillRect(bx, yy - 3, 14, thick + 6);
      ctx.fillStyle = PAL.H;
      ctx.fillRect(bx + 1, yy - 2, 12, thick + 4);
      ctx.fillStyle = PAL.I;
      ctx.fillRect(bx + 2, yy - 1, 10, thick + 2);
      ctx.fillStyle = PAL.J;
      ctx.fillRect(bx + 4, yy + ((thick / 2) | 0) - 1, 6, 3);
    }
  }

  function drawFan() {
    // Camera EXACTLY in the plane of rotation. All blades = flat horizontal edge bands.
    const cx = W / 2;
    const eyeY = 108; // same as floor horizon — perfect eye line
    const thick = 8;
    const smear = omega > 3.8;

    const others = [];
    for (let b = 1; b < 4; b++) {
      const th = angle + Math.PI / 2 + (b * Math.PI) / 2;
      others.push({ side: Math.cos(th), depth: Math.sin(th) });
    }
    others.sort((a, b) => a.depth - b.depth);

    // Player blade: pure edge band under the hands, on the eye line, into the hub.
    // Slip creeps hands outward along the edge toward the tip (no trapezoid).
    const slip = Math.max(0, gripPos - 0.22);
    const handL = 36 - Math.floor(slip * 40);
    const handR = W - 36 + Math.floor(slip * 40);
    const hubPad = 36;
    drawEdgeBand(handL, cx - hubPad, eyeY, thick + 1, {
      shadow: true,
    });
    drawEdgeBand(cx + hubPad, handR, eyeY, thick + 1, {
      shadow: true,
    });
    drawEdgeBand(handL, cx - hubPad, eyeY, thick + 1, {
      brass: cx - hubPad,
    });
    drawEdgeBand(cx + hubPad, handR, eyeY, thick + 1, {
      brass: cx + hubPad,
    });

    // Other blades: same eyeY, flat horizontal only — length grows/shrinks with |side|
    function drawOther(o, shadow) {
      if (o.depth > 0.9) return; // behind / under you
      const absSide = Math.abs(o.side);
      // Far blade: short stub on the SAME horizontal line beyond hub
      if (o.depth < -0.5 && absSide < 0.45) {
        const tip = 16 + absSide * 20;
        drawEdgeBand(cx - tip, cx + tip, eyeY, thick - 1, { shadow, smear: false });
        return;
      }
      if (absSide < 0.12) return;
      const dirX = o.side >= 0 ? 1 : -1;
      const length = 40 + absSide * 140; // foreshorten with distance from sideways
      const x0 = cx + dirX * hubPad;
      const x1 = x0 + dirX * length;
      drawEdgeBand(x0, x1, eyeY, thick, {
        shadow,
        smear: !shadow && smear,
        brass: shadow ? null : x0,
      });
    }

    for (const o of others) drawOther(o, true);
    for (const o of others) {
      if (o.depth > 0.05) continue;
      drawOther(o, false);
    }
    // Hub centered on the eye line
    blitSprite(ctx, assets["sprites/fan/hub.txt"], cx - 40, eyeY - 30);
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

  function drawHands(t) {
    const remaps = handRemaps();
    const skin = resolveSkinCols();
    const strength = gripStrength();
    const need = neededStrength();
    const slipping = strength + 0.02 < need;
    const n = fingersDown();

    // Open palms as base; held keys curl individual fingers over the edge
    const basePhase = fallAnim || n === 0 ? "letgo" : slipping || strength < 0.35 ? "strain" : "letgo";

    const slip = Math.max(0, gripPos - 0.22);
    const creep = Math.floor(slip * 40);
    const shakeX = slipping ? Math.round(Math.sin(t * 0.06) * 2) : 0;
    const leftX = -2 + shakeX - creep;
    const rightX = 302 - shakeX + creep;
    const handY = 88;

    const left = assets[`sprites/hands/left_${basePhase}.txt`] || assets["sprites/hands/left_letgo.txt"];
    const right = assets[`sprites/hands/right_${basePhase}.txt`] || assets["sprites/hands/right_letgo.txt"];
    blitSprite(ctx, left, leftX, handY, { remaps });
    blitSprite(ctx, right, rightX, handY, { remaps });

    // Per-finger curls over the open palm (pinky→index left, index→pinky right)
    // Slots sit over the palm knuckles so curls wrap the eye-line edge (~y 108)
    const leftSlots = [18, 30, 42, 54];
    const rightSlots = [18, 30, 42, 54];
    const curlY = handY + 18;
    for (let i = 0; i < 4; i++) {
      drawFingerCurl(leftX + leftSlots[i], curlY, fingers[LEFT_KEYS[i]], skin, false);
      drawFingerCurl(rightX + rightSlots[i], curlY, fingers[RIGHT_KEYS[i]], skin, true);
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
