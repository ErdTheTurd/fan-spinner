import { warmCharacterCache } from "./character.js";

document.getElementById("boot").textContent = "LOADING SPRITES...";
await warmCharacterCache();
await import("./main.js");
document.getElementById("boot").hidden = true;
document.getElementById("app").hidden = false;
