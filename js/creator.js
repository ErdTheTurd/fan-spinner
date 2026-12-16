import {
  SKIN_TONES, HAIR_COLORS, BODY_SHAPES, HAIR_STYLES, EYE_STYLES, MOUTH_STYLES, PAL,
} from "./palette.js";
import { warmCharacterCache, mountPreview } from "./character.js";
import { loadSave, writeSave } from "./storage.js";
import { loadSprite, blitSprite } from "./spritemap.js";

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
    const id = typeof opt === "string" ? opt : opt.id;
    if (current === id || current === opt) btn.classList.add("on");
    if (render) render(btn, opt);
    else btn.textContent = String(id).toUpperCase();
    btn.onclick = () => onPick(opt);
    row.appendChild(btn);
  }
  wrap.appendChild(row);
  parent.appendChild(wrap);
}

export async function initCreator(onDone) {
  await warmCharacterCache();
  const frame = await loadSprite("sprites/ui/frame_wood.txt");
  const save = loadSave();
  let character = { ...save.character };
  const preview = document.getElementById("creator-preview");
  const opts = document.getElementById("creator-options");
  const nameInput = document.getElementById("creator-name");
  nameInput.value = character.name || "Pip";
  let t0 = performance.now();
  let raf = 0;

  function paint() {
    character.name = (nameInput.value || "Pip").trim() || "Pip";
    mountPreview(preview, character, save.outfit, performance.now() - t0);
    opts.replaceChildren();
    chipRow(opts, "BODY", BODY_SHAPES, character.body, (v) => { character.body = v; paint(); });
    chipRow(opts, "SKIN", SKIN_TONES, character.skin, (v) => { character.skin = v.id; paint(); }, (btn, opt) => {
      btn.classList.add("swatch");
      const m = opt.map;
      const ch = m.h || m.g || "h";
      btn.style.background = PAL[ch] || PAL.h;
      btn.textContent = "";
      btn.title = opt.id;
    });
    chipRow(opts, "HAIR", HAIR_STYLES, character.hairStyle, (v) => { character.hairStyle = v; paint(); });
    chipRow(opts, "HAIR COLOR", HAIR_COLORS, character.hairColor, (v) => { character.hairColor = v.id; paint(); }, (btn, opt) => {
      btn.classList.add("swatch");
      btn.style.background = PAL[opt.ch];
      btn.textContent = "";
    });
    chipRow(opts, "EYES", EYE_STYLES, character.eyes, (v) => { character.eyes = v; paint(); });
    chipRow(opts, "MOUTH", MOUTH_STYLES, character.mouth, (v) => { character.mouth = v; paint(); });
  }

  function tick() {
    mountPreview(preview, character, save.outfit, performance.now() - t0);
    raf = requestAnimationFrame(tick);
  }

  nameInput.oninput = paint;
  document.getElementById("btn-creator-done").onclick = () => {
    cancelAnimationFrame(raf);
    const data = loadSave();
    character.name = (nameInput.value || "Pip").trim() || "Pip";
    data.character = character;
    data.completedCreator = true;
    writeSave(data);
    onDone();
  };
  paint();
  raf = requestAnimationFrame(tick);
}
