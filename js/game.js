import { blitSprite, loadSprite } from "./spritemap.js";
import { C, PAL, OUTFITS, SLEEVE_MAPS, GLOVE_MAPS, SKIN_TONES } from "./palette.js";
import { drawFont } from "./font.js";
import { loadSave, recordRun } from "./storage.js";
import { createFpv, makeLook, riderHeadPoint } from "./fpv3d.js";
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
  const ctx = buffer.getContext("2d", { alpha: false, willReadFrequently: true });
  const fpv = createFpv();
  ctx.imageSmoothingEnabled = false;

  let scale = 2;
  let dctx = displayCanvas.getContext("2d");
  let running = false;
  let raf = 0;
  let unbind = null;
  let save = loadSave();
  let assets = null;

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
  // online: null in solo. See online.js mpApi() for the shape.
  let mp = null;
  let mpView = null;
  let ridersNow = null;
  let spectating = false;
  let fallSpin = 0;
  let lastOmegaMp = 0;
  let surgeEdge = false;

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
    // Online rounds keep climbing past all 8 fingers so someone always flies
    if (mp) return Math.max(0.12, Math.min(1.6, 0.1 + omega * 0.14));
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
      "sprites/ui/plate_sm.txt",
      "sprites/ui/plate_wide.txt",
      "sprites/ui/plate_gauge.txt",
      "sprites/ui/gauge.txt",
    ];
    const map = {};
    for (const p of paths) map[p] = await loadSprite(p);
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
        y: 70 + Math.random() * 30,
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
      x: 150 + Math.random() * 16,
      y: 96 + Math.random() * 14,
      vx: (Math.random() - 0.5) * 10,
      vy: 20 + Math.random() * 25,
      life: 0.5,
      age: 0,
      col: PAL.z,
    });
    particles.push({
      kind: "sweat",
      x: 216 + Math.random() * 16,
      y: 92 + Math.random() * 14,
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
    spectating = false;
    fallSpin = 0;
    lastOmegaMp = 0;
    surgeEdge = false;
    mpView = null;
    ridersNow = null;
    for (const k of FINGER_KEYS) fingers[k] = false;
    updateHint();
    if (mp) {
      omega = 0.3;
      hint = "";
    }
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
        if (e.repeat) {
          // a key held through a screen change still counts as gripping
          fingers[e.code] = true;
          return;
        }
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

  /** Bit k (0 = index .. 3 = pinky) for the left hand, 4 + k for the right. */
  function fingerMask() {
    let m = 0;
    for (let k = 0; k < 4; k++) {
      if (fingers[LEFT_KEYS[3 - k]]) m |= 1 << k;
      if (fingers[RIGHT_KEYS[k]]) m |= 1 << (4 + k);
    }
    return m;
  }

  let lookCache = null;
  let lookCacheKey = "";
  function handLook() {
    const key = [save.character.skin, save.outfit.top, save.outfit.gloves].join("|");
    if (key === lookCacheKey) return lookCache;
    const top = OUTFITS.tops.find((t) => t.id === save.outfit.top) || OUTFITS.tops[0];
    const sleeve = SLEEVE_MAPS[top.sleeveKey] || SLEEVE_MAPS.tee;
    const skin = skinMap(save.character.skin);
    const glove = GLOVE_MAPS[save.outfit.gloves] || null;
    const bare = (c) => PAL[skin[c] || c] || PAL[c];
    const ch = (c) => {
      if (glove && glove[c] !== undefined) return PAL[glove[c]] || PAL[c];
      return bare(c);
    };
    lookCache = makeLook({
      skin: [ch("E"), ch("F"), ch("G")],
      arm: [bare("E"), bare("F"), bare("G")],
      sleeve: [PAL[sleeve.U || "U"], PAL[sleeve.S || "S"], PAL[sleeve.T || "T"]],
      longSleeve: top.sleeveKey !== "tee",
      nail: glove ? ch("F") : PAL["8"],
    });
    lookCacheKey = key;
    return lookCache;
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
      // centred tag just under the timer row, clear of the hands and blade
      const tw = hint.length * 6 - 1;
      const hx = ((W - tw) / 2) | 0;
      ctx.fillStyle = PAL["1"];
      ctx.fillRect(hx - 4, 27, tw + 8, 13);
      ctx.fillStyle = PAL["8"];
      ctx.fillRect(hx - 3, 28, tw + 6, 11);
      ctx.fillStyle = PAL["7"];
      ctx.fillRect(hx - 3, 37, tw + 6, 2);
      drawFont(ctx, hint, hx, 30, C.text, 1);
    }
    if (surgeWarn > 0) {
      drawFont(ctx, "SURGE", W / 2 - 14, 44, C.danger, 1);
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
    if (mp) {
      updateMp(dt);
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

  function updateMp(dt) {
    const v = mp.view(dt);
    mpView = v;
    omega = v.omega;
    ridersNow = mp.riders();
    setFanSpeed(omega);
    updateParticles(dt);
    if (fallAnim !== null) {
      fallAnim += dt;
      fallSpin += 10 * dt;
      angle = v.angle + mp.seatOffset + fallSpin;
      shake = 5;
      clearFingers();
      if (!fell) {
        fell = true;
        thump();
        spawnDust(10);
      }
      mp.local({ gripPos, mask: 0, fallen: true });
      if (fallAnim > 1.5) {
        fallAnim = null;
        spectating = true;
        shake = 0;
      }
      return;
    }
    angle = v.angle + mp.seatOffset;
    // surge: the host just kicked the speed up
    const jump = v.phase === "play" && lastOmegaMp > 0 && omega - lastOmegaMp > 0.04;
    if (jump && !surgeEdge) {
      whoosh();
      shake = 4;
      spawnDust(6);
    }
    surgeEdge = jump;
    lastOmegaMp = omega;
    if (spectating) {
      shake = Math.max(0, shake - dt * 5);
      return;
    }
    if (mp.isOut()) {
      fallAnim = 0.001;
      return;
    }
    time = v.phase === "count" ? 0 : v.t;
    if (handTimer > 0) handTimer -= dt;
    if (v.phase === "count") hint = "GET A GRIP. ASDF + JKL;";
    else if (v.phase === "play" && v.t < 5) hint = "MORE SPEED NEEDS MORE FINGERS";
    else if (v.phase === "play" && v.t > 40 && v.t < 46) hint = "TOO FAST? ARROWS CRAWL IN";
    else hint = "";
    surgeWarn = v.surge ? 1 : 0;

    const n = fingersDown();
    if (n > lastFingerCount) squeak();
    lastFingerCount = n;
    const strength = gripStrength();
    grip = strength;
    if (v.phase === "play") {
      const need = neededStrength();
      const deficit = need - strength;
      if (deficit > 0.02) {
        const slipRate = 0.035 + deficit * 0.22 + omega * 0.008;
        gripPos += slipRate * dt;
        if (Math.random() < dt * (1 + deficit * 3)) spawnSweat();
        shake = Math.max(shake, 0.6 + deficit * 2);
      } else if (strength >= need && n > 0) {
        gripPos -= (0.04 + strength * 0.05) * dt;
      } else if (n === 0) {
        gripPos += (0.05 + omega * 0.01) * dt;
      }
      gripPos = Math.max(0.18, Math.min(1.05, gripPos));
    }
    const tipTarget = (gripPos - 0.3) * 20;
    tipLiftSmooth += (tipTarget - tipLiftSmooth) * Math.min(1, dt * 10);
    gripBarSmooth += (strength - gripBarSmooth) * Math.min(1, easeOutCubic(Math.min(1, dt * 12)));
    const slipTarget = Math.max(0, Math.min(1, (gripPos - 0.2) / 0.8));
    slipMeterSmooth += (slipTarget - slipMeterSmooth) * Math.min(1, dt * 10);
    if (omega > 2 && time - lastCreak > 1.4) {
      creak();
      lastCreak = time;
    }
    if (v.phase === "play" && gripPos >= 1) {
      fallAnim = 0.001;
      mp.local({ gripPos, mask: 0, fallen: true });
      return;
    }
    mp.local({ gripPos, mask: fingerMask(), fallen: false });
    shake = Math.max(0, shake - dt * 5) + (omega > 3.5 ? 0.5 : 0);
  }

  function plate(x, y, w, h) {
    ctx.fillStyle = PAL["1"];
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = PAL["8"];
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    ctx.fillStyle = PAL["7"];
    ctx.fillRect(x + 1, y + h - 3, w - 2, 2);
  }

  function drawNameTags(camGrip) {
    if (!ridersNow) return;
    for (const r of ridersNow) {
      if (r.fall !== null) continue;
      const hp = riderHeadPoint(r.blade, r.gripPos, null);
      const p = fpv.projectFanPoint([hp[0], hp[1] + 0.28, hp[2]], camGrip);
      if (!p) continue;
      const label = r.name || "?";
      const tw = label.length * 6 - 1;
      let x = Math.round(p[0] - tw / 2);
      let y = Math.round(p[1] - 14);
      x = Math.max(3, Math.min(W - tw - 5, x));
      y = Math.max(44, Math.min(H - 40, y));
      plate(x - 3, y - 2, tw + 6, 12);
      drawFont(ctx, label, x, y, C.text, 1);
      ctx.fillStyle = PAL["1"];
      const px = Math.max(x, Math.min(x + tw - 1, Math.round(p[0])));
      ctx.fillRect(px - 1, y + 10, 3, 1);
      ctx.fillRect(px, y + 11, 1, 1);
    }
  }

  function drawMpHud() {
    const v = mpView;
    if (!v) return;
    const left = v.phase === "count" ? v.total + " ON THE FAN" : v.alive + " LEFT";
    const tw = left.length * 6 - 1;
    const lx = ((W - tw) / 2) | 0;
    plate(lx - 5, 4, tw + 10, 14);
    drawFont(ctx, left, lx, 7, v.alive <= 2 && v.phase === "play" ? C.danger : C.text, 1);
    if (v.phase === "count") {
      const n = String(Math.max(1, Math.ceil(v.count)));
      plate(W / 2 - 15, 66, 30, 32);
      drawFont(ctx, n, W / 2 - 7, 71, C.danger, 3);
    } else if (v.phase === "play" && v.t < 0.9) {
      plate(W / 2 - 30, 66, 60, 20);
      drawFont(ctx, "HOLD ON", W / 2 - 20, 72, C.danger, 1);
    }
    let banner = "";
    if (v.phase === "end") banner = mp.endText();
    else if (spectating) banner = "YOU FLEW. WATCHING...";
    if (banner) {
      const bw = banner.length * 6 - 1;
      const bx = ((W - bw) / 2) | 0;
      plate(bx - 6, 92, bw + 12, 16);
      drawFont(ctx, banner, bx, 96, v.phase === "end" ? C.danger : C.text, 1);
    }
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
      fpv.render(ctx, { angle, gripPos, omega: 8, fall: fallAnim, sx, sy, riders: ridersNow });
      drawParticles();
      ctx.fillStyle = PAL["1"];
      ctx.fillRect(W / 2 - 26, H / 2 - 3, 52, 13);
      ctx.fillStyle = PAL["8"];
      ctx.fillRect(W / 2 - 25, H / 2 - 2, 50, 11);
      drawFont(ctx, "FALLING", W / 2 - 21, H / 2, C.danger, 1);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      present();
      return;
    }

    if (mp && spectating) {
      fpv.render(ctx, { angle, gripPos: 0.35, omega, fall: null, sx, sy, fingerMask: 0, time: ts / 1000, look: null, riders: ridersNow });
      drawParticles();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      drawNameTags(0.35);
      drawMpHud();
      present();
      return;
    }
    fpv.render(ctx, {
      angle,
      gripPos,
      omega,
      fall: null,
      sx,
      sy,
      fingerMask: fingerMask(),
      time: ts / 1000,
      look: window.__fanNoHands ? null : handLook(),
      riders: ridersNow,
    });
    drawParticles();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (mp) drawNameTags(gripPos);
    drawHud();
    if (mp) drawMpHud();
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

  async function start(mpSession = null) {
    mp = mpSession;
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
    isOnline: () => !!mp,
    getState: () => ({
      spectating,
      online: !!mp,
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
