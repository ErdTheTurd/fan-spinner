import { loadSave, writeSave } from "./storage.js";
import { runIntro } from "./intro.js";
import { initCreator } from "./creator.js";
import { initDressup } from "./dressup.js";
import { createGame } from "./game.js";
import { warmCharacterCache, mountPreview } from "./character.js";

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

async function gotoMenu() {
  show("menu");
  await warmCharacterCache();
  const save = loadSave();
  mountPreview(document.getElementById("menu-preview"), save.character, save.outfit, 0);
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
