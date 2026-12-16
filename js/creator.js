import {
  SKIN_TONES,
  HAIR_STYLES,
  EYE_STYLES,
  MOUTH_STYLES,
  BODY_SHAPES,
} from "./paper.js";
import { mountPreview } from "./character.js";
import { loadSave, writeSave } from "./storage.js";

function chipRow(label, options, current, onPick, render) {
  const row = document.createElement("div");
  row.className = "option-row";
  const lbl = document.createElement("span");
  lbl.className = "option-label";
  lbl.textContent = label;
  row.appendChild(lbl);
  for (const opt of options) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "opt-chip";
    const match = opt === current || opt?.id === current || opt?.hex === current;
    btn.setAttribute("aria-pressed", String(!!match));
    if (render) render(btn, opt);
    else btn.textContent = typeof opt === "string" ? opt : opt.label;
    btn.onclick = () => onPick(opt);
    row.appendChild(btn);
  }
  return row;
}

export function initCreator(onDone) {
  const save = loadSave();
  let character = { ...save.character };
  const preview = document.getElementById("creator-preview");
  const container = document.getElementById("creator-options");
  const nameInput = document.getElementById("creator-name");
  nameInput.value = character.name || "Pip";

  function refresh() {
    character.name = (nameInput.value || "Pip").trim() || "Pip";
    mountPreview(preview, character, save.outfit);
    container.replaceChildren(
      chipRow("Body", BODY_SHAPES, character.body, (v) => {
        character.body = v;
        refresh();
      }),
      chipRow("Skin", SKIN_TONES, character.skin, (v) => {
        character.skin = v.hex;
        refresh();
      }, (btn, opt) => {
        btn.classList.add("opt-swatch");
        btn.style.background = opt.hex;
        btn.title = opt.id;
        btn.textContent = "";
      }),
      chipRow("Hair", HAIR_STYLES, character.hairStyle, (v) => {
        character.hairStyle = v;
        refresh();
      }),
      chipRow("Hair color", ["#4a3728", "#1a1a1a", "#d94f4f", "#f0c14b", "#9ec9e0"], character.hairColor, (v) => {
        character.hairColor = v;
        refresh();
      }, (btn, hex) => {
        btn.classList.add("opt-swatch");
        btn.style.background = hex;
        btn.textContent = "";
      }),
      chipRow("Eyes", EYE_STYLES, character.eyes, (v) => {
        character.eyes = v;
        refresh();
      }),
      chipRow("Mouth", MOUTH_STYLES, character.mouth, (v) => {
        character.mouth = v;
        refresh();
      })
    );
  }

  nameInput.oninput = () => refresh();

  document.getElementById("btn-creator-done").onclick = () => {
    const data = loadSave();
    character.name = (nameInput.value || "Pip").trim() || "Pip";
    data.character = character;
    data.completedCreator = true;
    writeSave(data);
    onDone();
  };

  refresh();
}