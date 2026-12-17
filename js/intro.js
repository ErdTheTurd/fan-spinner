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
    loadSprite("sprites/ui/textbox.txt"),
  ]);
  const textbox = bgs[4];
  const save = loadSave();
  const n = name();

  const panels = [
    {
      caption: `${n} SPOTTED A PAPER PLANE STUCK ON THE CEILING FAN.`,
      i: 0,
      char: true,
      px: 48,
      py: 88,
      scale: 2,
    },
    {
      caption: `COFFEE TABLE. STEPLADDER. TWO SECONDS, THEY SAID.`,
      i: 1,
      char: true,
      px: 36,
      py: 70,
      scale: 2,
    },
    {
      caption: `SOMEONE HIT HIGH. ${n} GRABBED THE WOOD BLADE.`,
      i: 2,
      char: false,
    },
    {
      caption: `NOW THE ROOM SPINS. ASDF JKL; HOLD EACH FINGER.`,
      i: 3,
      char: false,
    },
  ];

  const display = document.getElementById("intro-canvas");
  const buffer = document.createElement("canvas");
  buffer.width = W;
  buffer.height = H;
  const bctx = buffer.getContext("2d", { alpha: false });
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
    const dctx = display.getContext("2d", { alpha: false });
    dctx.imageSmoothingEnabled = false;
    bctx.fillStyle = PAL["7"];
    bctx.fillRect(0, 0, W, H);
    // wood bezel
    bctx.fillStyle = PAL["4"];
    bctx.fillRect(6, 6, W - 12, H - 12);
    bctx.fillStyle = PAL["6"];
    bctx.fillRect(6, 6, W - 12, 3);
    bctx.fillStyle = PAL["2"];
    bctx.fillRect(6, H - 9, W - 12, 3);
    bctx.fillStyle = PAL["8"];
    bctx.fillRect(12, 12, W - 24, H - 24);

    const p = panels[i];
    // fill the frame with the illustration
    blitSprite(bctx, bgs[p.i], 72, 14);
    if (p.char) {
      const tmp = document.createElement("canvas");
      tmp.width = 32;
      tmp.height = 48;
      const tctx = tmp.getContext("2d");
      const outfit = i === 1 ? { ...save.outfit, hat: "backwards-cap" } : save.outfit;
      paintCharacter(tctx, 0, 0, save.character, outfit, 1, 0);
      const s = (p.scale || 2) * 32;
      bctx.drawImage(tmp, 0, 0, 32, 48, p.px, p.py, s, s * 1.5);
    }

    blitSprite(bctx, textbox, 12, H - 56);
    const lines = wrapFont(p.caption, 46);
    lines.slice(0, 2).forEach((ln, li) => drawFont(bctx, ln, 24, H - 44 + li * 12, C.text, 1));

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
