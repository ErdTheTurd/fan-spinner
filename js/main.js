import { loadSave, writeSave } from "./storage.js";
import { runIntro } from "./intro.js";
import { initCreator } from "./creator.js";
import { initDressup } from "./dressup.js";
import { createGame } from "./game.js";
import { drawPortrait } from "./sprites.js";

const screens = {
  intro: document.getElementById("screen-intro"),
  creator: document.getElementById("screen-creator"),
  dressup: document.getElementById("screen-dressup"),
  menu: document.getElementById("screen-menu"),
  game: document.getElementById("screen-game"),
  gameover: document.getElementById("screen-gameover"),
};

function show(name) {
  for (const [k, el] of Object.entries(screens)) el.hidden = k !== name;
}

function finishIntro() {
  const data = loadSave();
  data.seenIntro = true;
  writeSave(data);
  if (!data.completedCreator) openCreatorFlow(true);
  else gotoMenu();
}

function openCreatorFlow(firstRun) {
  show("creator");
  initCreator(() => {
    const d = loadSave();
    d.completedCreator = true;
    writeSave(d);
    show("dressup");
    initDressup(
      () => (firstRun ? startGame() : gotoMenu()),
      () => openCreatorFlow(false)
    );
  });
}

function paintMenuPreview() {
  const save = loadSave();
  const c = document.getElementById("menu-preview");
  const s = 2;
  c.width = 32 * s + 8;
  c.height = 48 * s + 8;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#1a1c2c";
  ctx.fillRect(0, 0, c.width, c.height);
  drawPortrait(ctx, 4, 2, save.character, save.outfit, s);
}

function gotoMenu() {
  show("menu");
  paintMenuPreview();
}

const canvas = document.getElementById("game-canvas");
const game = createGame(canvas, (result) => {
  show("gameover");
  document.getElementById("go-time").textContent = `${result.time.toFixed(1)}S`;
  document.getElementById("go-spins").textContent = String(result.rotations);
  document.getElementById("go-score").textContent = String(result.score);
  document.getElementById("go-flavor").textContent = result.flavor;
  const u = document.getElementById("go-unlock");
  if (result.unlocks.length) {
    u.hidden = false;
    u.textContent = `UNLOCKED: ${result.unlocks.join(", ").toUpperCase()}`;
  } else u.hidden = true;
});

function startGame() {
  show("game");
  game.layout();
  game.start();
}

document.getElementById("btn-menu-play").onclick = startGame;
document.getElementById("btn-menu-dress").onclick = () => {
  show("dressup");
  initDressup(startGame, () => {
    show("creator");
    initCreator(gotoMenu);
  });
};
document.getElementById("btn-menu-story").onclick = () => {
  show("intro");
  runIntro(gotoMenu);
};
document.getElementById("btn-retry").onclick = startGame;
document.getElementById("btn-go-menu").onclick = () => {
  game.stop();
  gotoMenu();
};

const save = loadSave();
if (!save.seenIntro) {
  show("intro");
  runIntro(finishIntro);
} else {
  gotoMenu();
}
