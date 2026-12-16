import { blitSprite, loadSprite } from "./spritemap.js";
import { C, PAL } from "./palette.js";
import { drawFont, wrapFont } from "./font.js";
import { loadSave } from "./storage.js";
import { warmCharacterCache, paintCharacter } from "./character.js";
import { unlockAudio, blip } from "./audio.js";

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
  ]);
  const save = loadSave();
  const n = name();

  const panels = [
    { caption: `${n} SAW A PAPER PLANE ON THE FAN.`, i: 0, char: true, px: 40, py: 70 },
    { caption: `STEPLADDER. STRETCH. SOMEONE HIT HIGH.`, i: 1, char: true, px: 30, py: 50 },
    { caption: `${n} GRABBED THE BLADE AND HELD ON.`, i: 2, char: false },
    { caption: `HOLD TIGHT. THE ROOM KEEPS SPINNING.`, i: 3, char: false },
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
    // lots of cream negative space
    bctx.fillStyle = PAL["5"];
    bctx.fillRect(0, 0, W, H);

    const p = panels[i];
    // panel art centered with breathing room
    blitSprite(bctx, bgs[p.i], 92, 16);
    if (p.char) {
      const tmp = document.createElement("canvas");
      tmp.width = 32;
      tmp.height = 48;
      const tctx = tmp.getContext("2d");
      paintCharacter(tctx, 0, 0, save.character, save.outfit, 1, 0);
      bctx.drawImage(tmp, 0, 0, 32, 48, p.px, p.py, 48, 72);
    }

    // simple caption strip
    bctx.fillStyle = PAL["6"];
    bctx.fillRect(24, H - 44, W - 48, 28);
    bctx.fillStyle = PAL["2"];
    bctx.fillRect(24, H - 44, W - 48, 2);
    const lines = wrapFont(p.caption, 42);
    lines.slice(0, 2).forEach((ln, li) => drawFont(bctx, ln, 32, H - 36 + li * 12, C.text, 1));

    dctx.drawImage(buffer, 0, 0, W, H, 0, 0, W * scale, H * scale);
    document.getElementById("btn-intro-next").textContent = i === panels.length - 1 ? "GO" : "NEXT";
  }

  document.getElementById("btn-intro-next").onclick = () => {
    unlockAudio();
    blip();
    i += 1;
    show();
  };
  document.getElementById("btn-skip-intro").onclick = () => {
    unlockAudio();
    blip();
    onDone();
  };
  show();
}
