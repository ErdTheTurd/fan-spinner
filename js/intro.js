import { blitSprite, loadSprite } from "./spritemap.js";
import { C, PAL } from "./palette.js";
import { drawFont, wrapFont } from "./font.js";
import { loadSave } from "./storage.js";
import { warmCharacterCache, paintCharacter } from "./character.js";

const W = 384;
const H = 216;

function name() {
  return (loadSave().character?.name || "Pip").trim() || "Pip";
}

export async function runIntro(onDone) {
  await warmCharacterCache();
  const bgs = await Promise.all([
    loadSprite("sprites/intro/panel1_bg.txt"),
    loadSprite("sprites/intro/panel2_bg.txt"),
    loadSprite("sprites/intro/panel3_bg.txt"),
    loadSprite("sprites/intro/panel4_bg.txt"),
    loadSprite("sprites/ui/textbox.txt"),
  ]);
  const textbox = bgs[4];
  const save = loadSave();
  const n = name();

  const panels = [
    {
      caption: `${n} PROMISED A QUICK THERMOSTAT FIX. FORTY FEET UP BY A PICKLE-TRUCK FAN.`,
      draw(ctx) {
        blitSprite(ctx, bgs[0], 92, 8);
        // character acting — standing looking up
              },
    },
    {
      caption: `${n}'S LADDER WAS SHORT. REACH WAS AMBITIOUS. YOGURT HELMET: WISE.`,
      draw(ctx) {
        blitSprite(ctx, bgs[1], 92, 8);
              },
    },
    {
      caption: `CLICK. NOT THE THERMOSTAT — THE FAN. ${n} GRABBED ON.`,
      draw(ctx) {
        blitSprite(ctx, bgs[2], 92, 8);
              },
    },
    {
      caption: `NOW ${n} SPINS FOR GLORY. HOLD ON. THAT CUP ISN'T RATED FOR THIS.`,
      draw(ctx) {
        blitSprite(ctx, bgs[3], 92, 8);
        drawFont(ctx, "FAN SPINNER", 120, 42, C.warn, 1);
        drawFont(ctx, "HOLD ON", 130, 80, C.gold, 1);
      },
    },
  ];

  const display = document.getElementById("intro-canvas");
  const buffer = document.createElement("canvas");
  buffer.width = W;
  buffer.height = H;
  const bctx = buffer.getContext("2d");
  bctx.imageSmoothingEnabled = false;
  let i = 0;

  function layout() {
    const maxW = Math.min(window.innerWidth - 16, 960);
    const scale = Math.max(1, Math.floor(maxW / W));
    display.width = W * scale;
    display.height = H * scale;
    display.style.width = `${W * scale}px`;
    display.style.height = `${H * scale}px`;
    return scale;
  }

  function show() {
    if (i >= panels.length) {
      onDone();
      return;
    }
    const scale = layout();
    const dctx = display.getContext("2d");
    dctx.imageSmoothingEnabled = false;
    bctx.fillStyle = PAL["1"];
    bctx.fillRect(0, 0, W, H);
    // wood frame border
    bctx.fillStyle = PAL["6"];
    bctx.fillRect(4, 4, W - 8, H - 8);
    bctx.fillStyle = PAL["2"];
    bctx.fillRect(8, 8, W - 16, H - 16);
    panels[i].draw(bctx);
    // character on panel 0-2 drawn small — upscale blit
    if (i < 3) {
      const tmp = document.createElement("canvas");
      tmp.width = 32;
      tmp.height = 48;
      const tctx = tmp.getContext("2d");
      const outfit = i === 1 ? { ...save.outfit, hat: "cap" } : save.outfit;
      paintCharacter(tctx, 0, 0, save.character, outfit, 1, 0);
      bctx.imageSmoothingEnabled = false;
      const px = i === 0 ? 110 : i === 1 ? 148 : 210;
      const py = i === 0 ? 48 : i === 1 ? 22 : 35;
      bctx.drawImage(tmp, 0, 0, 32, 48, px, py, 64, 96);
    }
    blitSprite(bctx, textbox, 12, H - 56);
    const lines = wrapFont(panels[i].caption, 50);
    lines.slice(0, 3).forEach((ln, li) => drawFont(bctx, ln, 22, H - 48 + li * 12, C.text, 1));
    dctx.drawImage(buffer, 0, 0, W, H, 0, 0, W * scale, H * scale);
    document.getElementById("btn-intro-next").textContent = i === panels.length - 1 ? "GO" : "NEXT";
  }

  document.getElementById("btn-intro-next").onclick = () => {
    i += 1;
    show();
  };
  document.getElementById("btn-skip-intro").onclick = () => onDone();
  show();
}
