import {
  SKIN_TONES, HAIR_COLORS, BODY_SHAPES, HAIR_STYLES, EYE_STYLES, MOUTH_STYLES, PAL,
} from "./palette.js";
import { warmCharacterCache, mountPreview } from "./character.js";
import { loadSave, writeSave } from "./storage.js";

function cycle(list, current, dir) {
  const i = list.indexOf(current);
  const n = list.length;
  return list[((i < 0 ? 0 : i) + dir + n) % n];
}

function arrowRow(parent, label, valueText, onPrev, onNext) {
  const wrap = document.createElement("div");
  wrap.className = "pix-row";
  const lab = document.createElement("div");
  lab.className = "pix-label";
  lab.textContent = label;
  wrap.appendChild(lab);
  const row = document.createElement("div");
  row.className = "arrow-row";
  const prev = document.createElement("button");
  prev.type = "button";
  prev.className = "arrow-btn";
  prev.textContent = "<";
  prev.onclick = onPrev;
  const val = document.createElement("div");
  val.className = "arrow-val";
  val.textContent = valueText;
  const next = document.createElement("button");
  next.type = "button";
  next.className = "arrow-btn";
  next.textContent = ">";
  next.onclick = onNext;
  row.append(prev, val, next);
  wrap.appendChild(row);
  parent.appendChild(wrap);
}

function swatchRow(parent, label, options, current, onPick) {
  const wrap = document.createElement("div");
  wrap.className = "pix-row";
  const lab = document.createElement("div");
  lab.className = "pix-label";
  lab.textContent = label;
  wrap.appendChild(lab);
  const row = document.createElement("div");
  row.className = "swatch-row";
  for (const opt of options) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "swatch-btn" + (current === opt.id ? " on" : "");
    btn.style.background = opt.color;
    btn.title = opt.id;
    btn.onclick = () => onPick(opt.id);
    row.appendChild(btn);
  }
  wrap.appendChild(row);
  parent.appendChild(wrap);
}

export async function initCreator(onDone) {
  await warmCharacterCache();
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

    arrowRow(
      opts,
      "BODY",
      character.body,
      () => { character.body = cycle(BODY_SHAPES, character.body, -1); paint(); },
      () => { character.body = cycle(BODY_SHAPES, character.body, 1); paint(); }
    );

    swatchRow(
      opts,
      "SKIN",
      SKIN_TONES.map((s) => ({
        id: s.id,
        color: PAL[(s.map.F || s.map.E || s.map.a || "F")],
      })),
      character.skin,
      (id) => { character.skin = id; paint(); }
    );

    arrowRow(
      opts,
      "HAIR",
      character.hairStyle,
      () => { character.hairStyle = cycle(HAIR_STYLES, character.hairStyle, -1); paint(); },
      () => { character.hairStyle = cycle(HAIR_STYLES, character.hairStyle, 1); paint(); }
    );

    swatchRow(
      opts,
      "HAIR COLOR",
      HAIR_COLORS.map((h) => ({ id: h.id, color: PAL[h.ch] })),
      character.hairColor,
      (id) => { character.hairColor = id; paint(); }
    );

    arrowRow(
      opts,
      "EYES",
      character.eyes,
      () => { character.eyes = cycle(EYE_STYLES, character.eyes, -1); paint(); },
      () => { character.eyes = cycle(EYE_STYLES, character.eyes, 1); paint(); }
    );

    arrowRow(
      opts,
      "MOUTH",
      character.mouth,
      () => { character.mouth = cycle(MOUTH_STYLES, character.mouth, -1); paint(); },
      () => { character.mouth = cycle(MOUTH_STYLES, character.mouth, 1); paint(); }
    );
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
