import { loadSave, writeSave } from "./storage.js";
import { runIntro } from "./intro.js";
import { initCreator } from "./creator.js";
import { initDressup } from "./dressup.js";
import { createGame } from "./game.js";
import { createOnline, cleanCode } from "./online.js";
import { warmCharacterCache, mountPreview } from "./character.js";
import { loadMutePref, setMuted, isMuted, unlockAudio, blip, blipOk } from "./audio.js";

const screens = {
  intro: document.getElementById("screen-intro"),
  creator: document.getElementById("screen-creator"),
  dressup: document.getElementById("screen-dressup"),
  menu: document.getElementById("screen-menu"),
  game: document.getElementById("screen-game"),
  gameover: document.getElementById("screen-gameover"),
  online: document.getElementById("screen-online"),
  lobby: document.getElementById("screen-lobby"),
  mpresult: document.getElementById("screen-mpresult"),
};

// ?room=CODE share links auto-join once the player has a character
let pendingRoom = cleanCode(new URLSearchParams(location.search).get("room"));
if (pendingRoom.length !== 4) pendingRoom = "";

const muteBtn = document.getElementById("mute-toggle");

function refreshMuteLabel() {
  muteBtn.textContent = isMuted() ? "SOUND OFF" : "SOUND ON";
  muteBtn.hidden = false;
}

loadMutePref();
refreshMuteLabel();
muteBtn.onclick = () => {
  unlockAudio();
  setMuted(!isMuted());
  refreshMuteLabel();
  blip();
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
    blipOk();
    const d = loadSave();
    d.completedCreator = true;
    writeSave(d);
    show("dressup");
    initDressup(
      () => (firstRun ? (pendingRoom ? joinPending() : startGame()) : gotoMenu()),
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
    u.textContent = `NEW: ${result.unlocks.join(", ").toUpperCase()}`;
  } else u.hidden = true;
});

const online = createOnline({ show, game, gotoMenu });

function joinPending() {
  const c = pendingRoom;
  pendingRoom = "";
  if (!online.joinCode(c)) gotoMenu();
}

function startGame() {
  unlockAudio();
  show("game");
  game.layout();
  game.start();
}

function clickBlip(fn) {
  return (...args) => {
    unlockAudio();
    blip();
    return fn(...args);
  };
}

document.getElementById("btn-menu-play").onclick = clickBlip(startGame);
document.getElementById("btn-menu-online").onclick = clickBlip(() => online.open());
document.getElementById("btn-menu-dress").onclick = clickBlip(() => {
  show("dressup");
  initDressup(startGame, () => {
    show("creator");
    initCreator(gotoMenu);
  });
});
document.getElementById("btn-menu-story").onclick = clickBlip(() => {
  show("intro");
  runIntro(gotoMenu);
});
document.getElementById("btn-retry").onclick = clickBlip(startGame);
document.getElementById("btn-go-menu").onclick = clickBlip(() => {
  game.stop();
  gotoMenu();
});

const save = loadSave();
if (!save.seenIntro) {
  show("intro");
  runIntro(finishIntro);
} else if (pendingRoom && save.completedCreator) {
  warmCharacterCache().then(joinPending);
} else {
  gotoMenu();
}
window.__fanOnline = online;
