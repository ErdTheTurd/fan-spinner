import {
  SKIN, HAIR_COLORS, BODY_SHAPES, HAIR_STYLES, EYE_STYLES, MOUTH_STYLES, PAL,
} from "./palette.js";
import { drawPortrait } from "./sprites.js";
import { loadSave, writeSave } from "./storage.js";

function chipRow(parent, label, options, current, onPick, render) {
  const wrap = document.createElement("div");
  wrap.className = "pix-row";
  const lab = document.createElement("div");
  lab.className = "pix-label";
  lab.textContent = label;
  wrap.appendChild(lab);
  const row = document.createElement("div");
  row.className = "pix-chips";
  for (const opt of options) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pix-chip";
    const id = typeof opt === "string" ? opt : opt.id || opt.ch;
    const match = current === opt || current === id || current === opt.ch;
    if (match) btn.classList.add("on");
    if (render) render(btn, opt);
    else btn.textContent = String(id).toUpperCase();
    btn.onclick = () => onPick(opt);
    row.appendChild(btn);
  }
  wrap.appendChild(row);
  parent.appendChild(wrap);
}

export function initCreator(onDone) {
  const save = loadSave();
  let character = { ...save.character };
  const preview = document.getElementById("creator-preview");
  const opts = document.getElementById("creator-options");
  const nameInput = document.getElementById("creator-name");
  nameInput.value = character.name || "Pip";

  function paint() {
    character.name = (nameInput.value || "Pip").trim() || "Pip";
    const s = 3;
    const w = 32 * s + 16;
    const h = 48 * s + 16;
    preview.width = w;
    preview.height = h;
    const ctx = preview.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#1a1c2c";
    ctx.fillRect(0, 0, w, h);
    // checker bg
    for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) {
      ctx.fillStyle = ((x + y) / 8) % 2 ? "#333c57" : "#1a1c2c";
      ctx.fillRect(x, y, 8, 8);
    }
    drawPortrait(ctx, 8, 4, character, save.outfit, s);

    opts.replaceChildren();
    chipRow(opts, "BODY", BODY_SHAPES, character.body, (v) => { character.body = v; paint(); });
    chipRow(opts, "SKIN", SKIN, character.skin, (v) => { character.skin = v.ch; paint(); }, (btn, opt) => {
      btn.style.background = PAL[opt.ch];
      btn.textContent = "";
      btn.title = opt.id;
      btn.classList.add("swatch");
    });
    chipRow(opts, "HAIR", HAIR_STYLES, character.hairStyle, (v) => { character.hairStyle = v; paint(); });
    chipRow(opts, "HAIR COLOR", HAIR_COLORS, character.hairColor, (v) => { character.hairColor = v.ch; paint(); }, (btn, opt) => {
      btn.style.background = PAL[opt.ch];
      btn.textContent = "";
      btn.classList.add("swatch");
    });
    chipRow(opts, "EYES", EYE_STYLES, character.eyes, (v) => { character.eyes = v; paint(); });
    chipRow(opts, "MOUTH", MOUTH_STYLES, character.mouth, (v) => { character.mouth = v; paint(); });
  }

  nameInput.oninput = paint;
  document.getElementById("btn-creator-done").onclick = () => {
    const data = loadSave();
    character.name = (nameInput.value || "Pip").trim() || "Pip";
    data.character = character;
    data.completedCreator = true;
    writeSave(data);
    onDone();
  };
  paint();
}
