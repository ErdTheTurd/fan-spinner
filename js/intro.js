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
      caption: `${n} SPOTTED A PAPER AIRPLANE STUCK ON THE CEILING FAN. TWO SECONDS, THEY SAID.`,
      i: 0,
    },
    {
      caption: `COFFEE TABLE. STEPLADDER. STRETCH. THE PLANE WAS SO CLOSE. THE WALL SWITCH WAS CLOSER.`,
      i: 1,
    },
    {
      caption: `SOMEONE HIT HIGH. THE ROOM WENT BLUR. ${n} GRABBED A WOOD BLADE AND HELD ON.`,
      i: 2,
    },
    {
      caption: `NOW ${n} RIDES THE LIVING ROOM CAROUSEL. HOLD TIGHT. REMOTE IS SOMEWHERE DOWN THERE.`,
      i: 3,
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
    bctx.fillStyle = PAL["7"];
    bctx.fillRect(0, 0, W, H);
    // wood frame
    bctx.fillStyle = PAL.c;
    bctx.fillRect(4, 4, W - 8, H - 8);
    bctx.fillStyle = PAL["8"];
    bctx.fillRect(10, 10, W - 20, H - 20);

    blitSprite(bctx, bgs[panels[i].i], 82, 12);
    if (i < 3) {
      const tmp = document.createElement("canvas");
      tmp.width = 32;
      tmp.height = 48;
      const tctx = tmp.getContext("2d");
      const outfit = i === 1 ? { ...save.outfit, hat: "backwards-cap" } : save.outfit;
      paintCharacter(tctx, 0, 0, save.character, outfit, 1, 0);
      bctx.imageSmoothingEnabled = false;
      const px = i === 0 ? 100 : i === 1 ? 140 : 200;
      const py = i === 0 ? 40 : i === 1 ? 18 : 30;
      bctx.drawImage(tmp, 0, 0, 32, 48, px, py, 64, 96);
    } else {
      drawFont(bctx, "FAN SPINNER", 120, 48, C.mauve, 1);
      drawFont(bctx, "HOLD ON!", 140, 78, C.warn, 1);
    }

    blitSprite(bctx, textbox, 12, H - 60);
    const lines = wrapFont(panels[i].caption, 48);
    lines.slice(0, 3).forEach((ln, li) => drawFont(bctx, ln, 22, H - 50 + li * 12, C.text, 1));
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
