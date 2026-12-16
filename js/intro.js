import { W, H, fillRect, ditherRect, drawPanel, drawText, wrapText, present } from "./pixel.js";
import { C, PAL } from "./palette.js";
import { loadSave } from "./storage.js";

function playerName() {
  return (loadSave().character?.name || "Pip").trim() || "Pip";
}

function panels(n) {
  return [
    {
      caption: `${n} PROMISED A QUICK THERMOSTAT FIX. IT WAS 40 FEET UP NEXT TO A PICKLE-TRUCK FAN.`,
      draw(ctx) {
        fillRect(ctx, 0, 0, W, H, C.ink);
        ditherRect(ctx, 0, 0, W, 110, C.panel, C.ink);
        // ceiling beams
        for (let i = 0; i < 8; i++) fillRect(ctx, 0, 8 + i * 2, W, 1, i % 2 ? C.woodDk : C.panel);
        for (let i = 0; i < 6; i++) {
          fillRect(ctx, 24 + i * 58, 16, 10, 96, C.wood);
          fillRect(ctx, 26 + i * 58, 16, 2, 96, C.woodDk);
        }
        // windows
        ditherRect(ctx, 48, 28, 28, 20, C.sky, C.skyDk);
        ditherRect(ctx, 180, 32, 28, 20, C.sky, C.skyDk);
        fillRect(ctx, 0, 112, W, 48, C.woodDk);
        ditherRect(ctx, 0, 112, W, 8, C.wood, C.woodDk);
        // crates
        fillRect(ctx, 16, 96, 28, 20, C.fan);
        fillRect(ctx, 18, 98, 24, 2, C.cream);
        fillRect(ctx, 200, 100, 32, 16, C.wood);
        fillRect(ctx, 202, 102, 28, 2, C.cream);
        // sign (right, clear of char)
        fillRect(ctx, 240, 118, 120, 28, C.cream);
        fillRect(ctx, 242, 120, 116, 24, C.ink);
        drawText(ctx, "WAREHOUSE 7", 248, 124, C.warn, 1);
        drawText(ctx, "GENTLE BREEZE", 248, 136, C.textDim, 1);
        // industrial fan on wall
        fillRect(ctx, 300, 28, 56, 56, C.panelHi);
        fillRect(ctx, 308, 36, 8, 40, C.cream);
        fillRect(ctx, 292, 52, 72, 8, C.cream);
        fillRect(ctx, 318, 50, 16, 12, C.fanDk);
        fillRect(ctx, 322, 54, 8, 4, C.fan);
        // character left with more pixels
        fillRect(ctx, 72, 58, 8, 4, PAL.G); // hair
        fillRect(ctx, 68, 62, 16, 14, PAL.B);
        fillRect(ctx, 72, 66, 2, 2, PAL["1"]);
        fillRect(ctx, 78, 66, 2, 2, PAL["1"]);
        fillRect(ctx, 74, 72, 4, 1, PAL["1"]);
        fillRect(ctx, 66, 76, 20, 22, C.fan);
        fillRect(ctx, 62, 80, 6, 14, PAL.B);
        fillRect(ctx, 84, 80, 6, 14, PAL.B);
        fillRect(ctx, 68, 96, 8, 6, C.gripOk);
        fillRect(ctx, 78, 96, 8, 6, C.gripOk);
        fillRect(ctx, 66, 100, 10, 4, C.ink);
        fillRect(ctx, 78, 100, 10, 4, C.ink);
        drawText(ctx, n.toUpperCase(), 64, 108, C.warn, 1);
      },
    },
    {
      caption: `${n}'S LADDER WAS SHORT. REACH WAS AMBITIOUS. YOGURT CUP HELMET: ONLY SMART MOVE.`,
      draw(ctx) {
        fillRect(ctx, 0, 0, W, H, C.skyDk);
        ditherRect(ctx, 0, 140, W, 76, C.wood, C.woodDk);
        // ladder
        fillRect(ctx, 120, 40, 4, 120, C.panelHi);
        fillRect(ctx, 150, 50, 4, 110, C.panelHi);
        for (let i = 0; i < 6; i++) fillRect(ctx, 120, 50 + i * 18, 34, 3, C.wood);
        // stretch
        fillRect(ctx, 128, 36, 16, 16, PAL.B);
        fillRect(ctx, 126, 28, 20, 8, C.warn);
        fillRect(ctx, 144, 44, 24, 4, PAL.B);
        fillRect(ctx, 164, 40, 8, 8, PAL.B);
        // thermostat
        fillRect(ctx, 260, 24, 40, 28, C.cream);
        fillRect(ctx, 272, 32, 12, 12, C.gripOk);
        drawText(ctx, "STRETCH!", 200, 100, C.fan, 1);
      },
    },
    {
      caption: `CLICK. NOT THE THERMOSTAT. THE FAN. ${n} CLICKED ONTO IT.`,
      draw(ctx) {
        fillRect(ctx, 0, 0, W, H, C.sky);
        // motion dashes
        for (let i = 0; i < 20; i++) fillRect(ctx, 10 + i * 18, 30 + (i % 5) * 20, 12, 2, C.cream);
        // spinning fan
        const cx = 192, cy = 100;
        fillRect(ctx, cx - 6, cy - 50, 12, 100, C.fan);
        fillRect(ctx, cx - 50, cy - 6, 100, 12, C.fan);
        fillRect(ctx, cx - 10, cy - 10, 20, 20, C.fanDk);
        // stuck
        fillRect(ctx, cx + 30, cy - 30, 12, 12, PAL.B);
        fillRect(ctx, cx + 28, cy - 18, 16, 14, C.gripOk);
        drawText(ctx, "WHIRRRR", 24, 24, C.ink, 1);
      },
    },
    {
      caption: `NOW ${n} SPINS FOR GLORY. HOLD ON. THE YOGURT CUP IS NOT RATED FOR THIS.`,
      draw(ctx) {
        fillRect(ctx, 0, 0, W, H, C.ink);
        drawPanel(ctx, 40, 40, 200, 50, { fill: C.fan, edge: C.cream });
        drawText(ctx, "FAN SPINNER", 56, 60, C.cream, 1);
        drawPanel(ctx, 40, 100, 240, 30);
        drawText(ctx, "HOLD - BREATHE - DON'T FLY", 48, 112, C.warn, 1);
        drawPanel(ctx, 40, 150, 120, 28, { fill: C.gripOk, edge: C.cream });
        drawText(ctx, "YOU'RE UP!", 52, 160, C.ink, 1);
      },
    },
  ];
}

export function runIntro(onDone) {
  const display = document.getElementById("intro-canvas");
  const buffer = document.createElement("canvas");
  buffer.width = W;
  buffer.height = H;
  const bctx = buffer.getContext("2d");
  bctx.imageSmoothingEnabled = false;

  const list = panels(playerName());
  let i = 0;

  function layout() {
    const maxW = Math.min(window.innerWidth - 24, 768);
    const scale = Math.max(1, Math.floor(maxW / W));
    display.width = W * scale;
    display.height = H * scale;
    display.style.width = `${W * scale}px`;
    display.style.height = `${H * scale}px`;
    return scale;
  }

  function show() {
    if (i >= list.length) {
      onDone();
      return;
    }
    const scale = layout();
    const dctx = display.getContext("2d");
    dctx.imageSmoothingEnabled = false;
    list[i].draw(bctx);
    // text box
    drawPanel(bctx, 8, H - 56, W - 16, 48);
    const lines = wrapText(list[i].caption, 48);
    lines.slice(0, 3).forEach((ln, li) => drawText(bctx, ln, 14, H - 48 + li * 12, C.text, 1));
    present(dctx, buffer, scale);
    document.getElementById("btn-intro-next").textContent = i === list.length - 1 ? "GO!" : "NEXT";
  }

  document.getElementById("btn-intro-next").onclick = () => {
    i += 1;
    show();
  };
  document.getElementById("btn-skip-intro").onclick = () => onDone();
  show();
}
