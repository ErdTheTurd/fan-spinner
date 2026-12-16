import { drawCharacter } from "./character.js";
import { irregularRect, paperLayer, OUTFITS } from "./paper.js";
import { loadSave, recordRun } from "./storage.js";

function flavorLines(name) {
  return [
    `${name} became a very small weather system.`,
    `The yogurt cup achieved orbit. ${name} did not.`,
    "Somewhere, the thermostat is still wrong.",
    `${name} landed in a cardboard box labeled “fragile ego.”`,
  ];
}

export function createGame(canvas, onGameOver) {
  const ctx = canvas.getContext("2d");
  const hintEl = document.getElementById("game-hint");
  const surgeEl = document.getElementById("surge-warn");
  const btnIn = document.getElementById("btn-shift-in");

  let save = loadSave();
  let running = false;
  let raf = 0;
  let unbind = null;

  let angle = -Math.PI / 2;
  let omega = 0.55;
  let grip = 1;
  let gripPos = 0.45;
  let holding = false;
  let time = 0;
  let rotations = 0;
  let surgeTimer = 14;
  let surgeWarn = 0;
  let fallAnim = null;
  let tutorialPhase = 0;

  const bladeLen = 210;
  const hubR = 30;
  const TUTORIAL_SEC = 10;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = rect.width || 800;
    const cssH = Math.max(cssW * 0.72, 360);
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    canvas.style.height = `${cssH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function reset() {
    save = loadSave();
    angle = -Math.PI / 2;
    omega = 0.55;
    grip = 1;
    gripPos = 0.42;
    holding = false;
    time = 0;
    rotations = 0;
    surgeTimer = 14;
    surgeWarn = 0;
    fallAnim = null;
    tutorialPhase = 0;
    updateHint();
    if (surgeEl) surgeEl.hidden = true;
  }

  function updateHint() {
    if (!hintEl) return;
    if (time < 3) {
      hintEl.textContent = "Hold the canvas (or Space) to grip the blade.";
      tutorialPhase = 1;
    } else if (time < 6.5) {
      hintEl.textContent = "Release to rest — grip recovers, but you slide outward!";
      tutorialPhase = 2;
    } else if (time < TUTORIAL_SEC) {
      hintEl.textContent = "Tap INWARD (or ←→) to scoot toward the hub.";
      tutorialPhase = 3;
    } else {
      hintEl.textContent = "Hold to grip · release to rest · slide kills · watch for SURGE!";
      tutorialPhase = 0;
    }
  }

  function shiftInward() {
    if (grip < 0.05 || fallAnim) return;
    gripPos = Math.max(0.28, gripPos - 0.05);
    grip -= 0.055;
  }

  function bindInput() {
    const down = (e) => {
      if (e.target === btnIn) return;
      if (e.type === "keydown" && e.code !== "Space" && e.code !== "Enter") return;
      if (e.type === "keydown") e.preventDefault();
      holding = true;
    };
    const up = (e) => {
      if (e.type === "keyup" && e.code !== "Space" && e.code !== "Enter") return;
      holding = false;
    };
    const key = (e) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA" || e.code === "ArrowRight" || e.code === "KeyD") {
        e.preventDefault();
        shiftInward();
      }
    };
    const onIn = (e) => {
      e.preventDefault();
      e.stopPropagation();
      shiftInward();
    };

    canvas.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("keydown", key);
    btnIn?.addEventListener("pointerdown", onIn);

    return () => {
      canvas.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("keydown", key);
      btnIn?.removeEventListener("pointerdown", onIn);
    };
  }

  function drawWarehouse(w, h) {
    // layered paper diorama background
    ctx.fillStyle = "#9ec9e0";
    irregularRect(ctx, -4, -4, w + 8, h + 8, 1, 3);
    ctx.fill();

    paperLayer(ctx, (c) => {
      irregularRect(c, 0, 0, w, h * 0.55, 2, 2);
      c.fillStyle = "#cfe0ea";
      c.fill();
    });

    // wall beams
    for (let i = 0; i < 4; i++) {
      paperLayer(ctx, (c) => {
        irregularRect(c, 40 + i * (w / 4), 20, 18, h * 0.45, 3 + i, 1.5);
        c.fillStyle = "#c4a882";
        c.fill();
        c.strokeStyle = "#5c534a";
        c.lineWidth = 1.5;
        c.stroke();
      });
    }

    // floor paper
    paperLayer(ctx, (c) => {
      irregularRect(c, -10, h * 0.72, w + 20, h * 0.35, 8, 2);
      c.fillStyle = "#b8956a";
      c.fill();
      c.strokeStyle = "#5c534a";
      c.stroke();
    });

    // foreground scrap crates
    for (let i = 0; i < 5; i++) {
      paperLayer(ctx, (c) => {
        irregularRect(c, 24 + i * (w / 5), h - 48, 56, 28, 10 + i, 2);
        c.fillStyle = i % 2 ? "#c45c3e" : "#8f3d2a";
        c.fill();
        c.strokeStyle = "#2d2926";
        c.stroke();
      });
    }
  }

  function drawFan(cx, cy, t) {
    // mounting plate behind hub
    paperLayer(ctx, (c) => {
      irregularRect(c, cx - 48, cy - 48, 96, 96, 20, 2);
      c.fillStyle = "#8f6a4a";
      c.fill();
      c.strokeStyle = "#2d2926";
      c.lineWidth = 2;
      c.stroke();
    });

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    for (let b = 0; b < 4; b++) {
      ctx.save();
      ctx.rotate((b * Math.PI) / 2);
      // shadow then blade
      ctx.save();
      ctx.translate(2, 3);
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.moveTo(hubR, -14);
      ctx.quadraticCurveTo(bladeLen * 0.6, -22, bladeLen, -18);
      ctx.lineTo(bladeLen, 18);
      ctx.quadraticCurveTo(bladeLen * 0.6, 22, hubR, 14);
      ctx.closePath();
      ctx.fillStyle = "#2d2926";
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      ctx.moveTo(hubR, -14);
      ctx.quadraticCurveTo(bladeLen * 0.6, -22, bladeLen, -18);
      ctx.lineTo(bladeLen, 18);
      ctx.quadraticCurveTo(bladeLen * 0.6, 22, hubR, 14);
      ctx.closePath();
      ctx.fillStyle = b % 2 ? "#c45c3e" : "#b55238";
      ctx.fill();
      ctx.strokeStyle = "#2d2926";
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // paper seam
      ctx.beginPath();
      ctx.moveTo(hubR + 10, 0);
      ctx.lineTo(bladeLen - 12, 0);
      ctx.strokeStyle = "rgba(244,237,224,0.35)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // hub layers
    ctx.beginPath();
    ctx.arc(3, 4, hubR + 2, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(45,41,38,0.25)";
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, hubR, 0, Math.PI * 2);
    ctx.fillStyle = "#8f3d2a";
    ctx.fill();
    ctx.strokeStyle = "#2d2926";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, hubR * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = "#f4ede0";
    ctx.fill();
    ctx.stroke();

    const r = hubR + gripPos * (bladeLen - hubR - 28);
    ctx.save();
    ctx.translate(r, 0);
    // rotate character so feet point roughly outward-ish / readable
    ctx.rotate(Math.PI / 2);
    const wob = Math.sin(t * 0.02) * (holding ? 0.025 : 0.07);
    drawCharacter(ctx, save.character, save.outfit, {
      scale: 1.45,
      time: t,
      wobble: wob + (holding ? 0 : Math.sin(t * 0.05) * 0.1),
      gripPose: holding,
    });
    ctx.restore();
    ctx.restore();
  }

  function drawHudOverlays(w, h) {
    if (surgeWarn > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 12);
      ctx.save();
      ctx.globalAlpha = 0.55 + pulse * 0.35;
      irregularRect(ctx, w / 2 - 90, 16, 180, 42, 50, 2);
      ctx.fillStyle = "#f0c14b";
      ctx.fill();
      ctx.strokeStyle = "#2d2926";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#2d2926";
      ctx.font = "26px Delicious Handrawn, cursive";
      ctx.textAlign = "center";
      ctx.fillText("SURGE!", w / 2, 46);
      ctx.restore();
    }

    if (time < TUTORIAL_SEC && !fallAnim) {
      ctx.save();
      ctx.globalAlpha = 0.9;
      irregularRect(ctx, 12, h - 54, 160, 36, 60, 2);
      ctx.fillStyle = "#f4ede0";
      ctx.fill();
      ctx.strokeStyle = "#2d2926";
      ctx.stroke();
      ctx.fillStyle = "#5c534a";
      ctx.font = "16px Delicious Handrawn, cursive";
      ctx.fillText(`Tutorial ${Math.max(0, TUTORIAL_SEC - time).toFixed(0)}s`, 28, h - 30);
      ctx.restore();
    }
  }

  function update(dt) {
    if (fallAnim) {
      fallAnim += dt;
      if (fallAnim > 1.1) endRun();
      return;
    }

    time += dt;
    updateHint();

    // gentle tutorial: slow spin, easier drain
    const tutorial = time < TUTORIAL_SEC;
    const base = tutorial ? 0.45 + time * 0.02 : 0.85 + (time - TUTORIAL_SEC) * 0.05;
    omega = base + Math.min(time * 0.002, 2.2);

    surgeTimer -= dt;
    if (surgeTimer <= 2.2 && surgeTimer > 0) {
      surgeWarn = surgeTimer;
      if (surgeEl) {
        surgeEl.hidden = false;
        surgeEl.textContent = "Fan surge incoming!";
      }
    } else if (surgeTimer <= 0) {
      omega += tutorial ? 0.9 : 1.85;
      surgeTimer = 11 + Math.random() * 7;
      surgeWarn = 0;
      if (surgeEl) {
        surgeEl.hidden = false;
        surgeEl.textContent = "SURGE!";
        setTimeout(() => {
          if (surgeEl && surgeWarn <= 0) surgeEl.hidden = true;
        }, 700);
      }
    } else {
      surgeWarn = 0;
      if (surgeEl && surgeEl.textContent !== "SURGE!") surgeEl.hidden = true;
    }

    const drainMul = tutorial ? 0.55 : 1;
    const drain = (0.18 + omega * omega * 0.011) * dt * drainMul;
    if (holding) {
      grip -= drain;
      gripPos += (0.012 + omega * 0.0035) * dt * (omega > 3.5 ? 1 : 0.25);
    } else {
      grip = Math.min(1, grip + (tutorial ? 0.45 : 0.35) * dt);
      gripPos += (0.09 + omega * omega * 0.007) * dt * (tutorial ? 0.55 : 1);
    }

    grip = Math.max(0, Math.min(1, grip));
    gripPos = Math.min(1.02, gripPos);

    if (grip <= 0 && holding) holding = false;
    if (gripPos >= 1) {
      fallAnim = 0.001;
      return;
    }

    const prev = angle;
    angle += omega * dt;
    rotations += Math.abs(angle - prev) / (Math.PI * 2);

    document.getElementById("hud-time").textContent = time.toFixed(1);
    document.getElementById("hud-spins").textContent = Math.floor(rotations);
    const fill = document.getElementById("hud-grip");
    fill.style.width = `${grip * 100}%`;
    fill.classList.toggle("low", grip < 0.25);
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
    const lines = flavorLines(n);
    onGameOver({
      time,
      rotations: Math.floor(rotations),
      score,
      flavor: lines[Math.floor(Math.random() * lines.length)],
      unlocks,
    });
  }

  function loop(ts) {
    if (!running) return;
    const dt = Math.min(0.05, (ts - (loop.last || ts)) / 1000);
    loop.last = ts;
    update(dt);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    drawWarehouse(w, h);
    const cx = w / 2;
    const cy = h * 0.48;
    drawFan(cx, cy, ts);
    drawHudOverlays(w, h);

    if (fallAnim) {
      ctx.save();
      ctx.fillStyle = "rgba(217,79,79,0.85)";
      ctx.font = "28px Delicious Handrawn, cursive";
      ctx.textAlign = "center";
      ctx.fillText("letting go...", w / 2, 70);
      ctx.restore();
    }

    raf = requestAnimationFrame(loop);
  }

  function start() {
    reset();
    resize();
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

  /** Snapshot helpers for automated capture */
  function getState() {
    return { time, grip, gripPos, rotations, fallAnim, holding };
  }

  window.addEventListener("resize", () => {
    if (running) resize();
  });

  return { start, stop, resize, getState, shiftInward };
}