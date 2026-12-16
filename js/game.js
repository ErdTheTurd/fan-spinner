import { drawCharacter } from "./character.js";
import { irregularRect, paperLayer } from "./paper.js";
import { loadSave, recordRun } from "./storage.js";
import { OUTFITS } from "./paper.js";

const FLAVOR_LINES = [
  "You became a very small weather system.",
  "The yogurt cup achieved orbit. You did not.",
  "Somewhere, the thermostat is still wrong.",
  "Pip landed in a cardboard box labeled “fragile ego.”",
];

export function createGame(canvas, onGameOver) {
  const ctx = canvas.getContext("2d");
  let save = loadSave();
  let running = false;
  let raf = 0;

  let angle = -Math.PI / 2;
  let omega = 0.8;
  let grip = 1;
  let gripPos = 0.55;
  let holding = false;
  let time = 0;
  let rotations = 0;
  let lastAngle = angle;
  let surgeTimer = 0;
  let fallAnim = null;

  const bladeLen = 200;
  const hubR = 28;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor((rect.width * 0.75) * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function reset() {
    save = loadSave();
    angle = -Math.PI / 2;
    omega = 0.85;
    grip = 1;
    gripPos = 0.5;
    holding = false;
    time = 0;
    rotations = 0;
    lastAngle = angle;
    surgeTimer = 8 + Math.random() * 6;
    fallAnim = null;
  }

  function shiftInward() {
    if (grip < 0.05) return;
    gripPos = Math.max(0.32, gripPos - 0.045);
    grip -= 0.06;
  }

  function bindInput() {
    const down = (e) => {
      if (e.type === "keydown" && e.code !== "Space" && e.code !== "Enter") return;
      e.preventDefault();
      holding = true;
    };
    const up = () => {
      holding = false;
    };
    const key = (e) => {
      if (e.code === "ArrowLeft" || e.code === "KeyA") shiftInward();
      if (e.code === "ArrowRight" || e.code === "KeyD") shiftInward();
    };

    canvas.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("keydown", key);

    return () => {
      canvas.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("keydown", key);
    };
  }

  let unbind = null;

  function drawFan(cx, cy, t) {
    paperLayer(ctx, (c) => {
      irregularRect(c, cx - 260, cy - 180, 520, 320, 9);
      c.fillStyle = "#c4a882";
      c.fill();
      c.strokeStyle = "#5c534a";
      c.lineWidth = 2;
      c.stroke();
    });

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    for (let b = 0; b < 4; b++) {
      ctx.save();
      ctx.rotate((b * Math.PI) / 2);
      paperLayer(ctx, (c, shadow) => {
        c.fillStyle = shadow ? "#8f3d2a" : "#c45c3e";
        c.beginPath();
        c.moveTo(hubR, -10);
        c.lineTo(bladeLen, -16);
        c.lineTo(bladeLen, 16);
        c.lineTo(hubR, 10);
        c.closePath();
        c.fill();
        if (!shadow) {
          c.strokeStyle = "#2d2926";
          c.lineWidth = 2;
          c.stroke();
        }
      }, { seed: b });
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(0, 0, hubR, 0, Math.PI * 2);
    ctx.fillStyle = "#8f3d2a";
    ctx.fill();
    ctx.strokeStyle = "#2d2926";
    ctx.lineWidth = 3;
    ctx.stroke();

    const r = hubR + gripPos * (bladeLen - hubR - 20);
    ctx.save();
    ctx.translate(r, 0);
    const wob = Math.sin(t * 0.02) * (holding ? 0.03 : 0.08);
    const saveChar = loadSave();
    drawCharacter(ctx, saveChar.character, saveChar.outfit, {
      scale: 0.9,
      time: t,
      wobble: wob + (holding ? 0 : Math.sin(t * 0.05) * 0.12),
    });
    ctx.restore();

    ctx.restore();
  }

  function drawBackground(w, h) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#9ec9e0");
    g.addColorStop(1, "#e8d9c4");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(244,237,224,0.5)";
    for (let i = 0; i < 6; i++) {
      irregularRect(ctx, 40 + i * 90, h - 40, 70, 18, i);
      ctx.fill();
    }
  }

  function update(dt) {
    if (fallAnim) {
      fallAnim += dt;
      if (fallAnim > 1.2) endRun();
      return;
    }

    time += dt;
    omega = 0.85 + time * 0.045 + Math.min(time * 0.002, 2.5);

    surgeTimer -= dt;
    if (surgeTimer <= 0) {
      omega += 1.8;
      surgeTimer = 10 + Math.random() * 8;
    }

    const drain = (0.22 + omega * omega * 0.012) * dt;
    if (holding) {
      grip -= drain;
      gripPos += (0.015 + omega * 0.004) * dt * (omega > 4 ? 1 : 0.3);
    } else {
      grip = Math.min(1, grip + 0.35 * dt);
      gripPos += (0.12 + omega * omega * 0.008) * dt;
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
    lastAngle = angle;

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
    onGameOver({
      time,
      rotations: Math.floor(rotations),
      score,
      flavor: FLAVOR_LINES[Math.floor(Math.random() * FLAVOR_LINES.length)],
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
    drawBackground(w, h);
    const cx = w / 2;
    const cy = h * 0.52;
    drawFan(cx, cy, ts);

    if (fallAnim) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = "rgba(217,79,79,0.2)";
      ctx.font = "24px Delicious Handrawn, cursive";
      ctx.fillText("letting go...", -40, -bladeLen - 30);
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

  window.addEventListener("resize", resize);
  return { start, stop, resize };
}