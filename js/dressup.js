import { OUTFITS, PAL } from "./palette.js";
import { drawPortrait } from "./sprites.js";
import { loadSave, writeSave } from "./storage.js";

const CATS = [
  { key: "top", list: OUTFITS.tops },
  { key: "bottom", list: OUTFITS.bottoms },
  { key: "hat", list: OUTFITS.hats },
  { key: "gloves", list: OUTFITS.gloves },
  { key: "accessory", list: OUTFITS.accessories },
];

export function initDressup(onPlay, onBack) {
  let outfit = { ...loadSave().outfit };
  let tab = "top";
  const preview = document.getElementById("dressup-preview");
  const tabs = document.getElementById("dressup-tabs");
  const hint = document.getElementById("dressup-unlock-hint");

  function unlocked(item, data) {
    return item.unlock === 0 || data.bestScore >= item.unlock || data.unlocks.includes(item.id);
  }

  function persist() {
    const data = loadSave();
    data.outfit = outfit;
    writeSave(data);
  }

  function paint() {
    const data = loadSave();
    hint.textContent = `BEST ${data.bestScore} — EARN SCORE TO UNLOCK`;
    const s = 3;
    const w = 32 * s + 16;
    const h = 48 * s + 16;
    preview.width = w;
    preview.height = h;
    const ctx = preview.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    for (let y = 0; y < h; y += 8) for (let x = 0; x < w; x += 8) {
      ctx.fillStyle = ((x + y) / 8) % 2 ? "#333c57" : "#1a1c2c";
      ctx.fillRect(x, y, 8, 8);
    }
    drawPortrait(ctx, 8, 4, data.character, outfit, s);

    const tabRow = document.createElement("div");
    tabRow.className = "pix-chips";
    for (const c of CATS) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pix-chip" + (c.key === tab ? " on" : "");
      b.textContent = c.key.toUpperCase();
      b.onclick = () => { tab = c.key; paint(); };
      tabRow.appendChild(b);
    }

    const items = document.createElement("div");
    items.className = "pix-chips outfit-list";
    const cat = CATS.find((c) => c.key === tab);
    for (const item of cat.list) {
      const ok = unlocked(item, data);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "pix-outfit" + (outfit[cat.key] === item.id ? " on" : "") + (ok ? "" : " locked");
      btn.disabled = !ok;
      const label = document.createElement("span");
      label.textContent = item.label;
      btn.appendChild(label);
      if (!ok) {
        const badge = document.createElement("span");
        badge.className = "need";
        badge.textContent = `NEED ${item.unlock}`;
        btn.appendChild(badge);
      }
      btn.onclick = () => {
        if (!unlocked(item, loadSave())) return;
        outfit[cat.key] = item.id;
        persist();
        paint();
      };
      items.appendChild(btn);
    }
    tabs.replaceChildren(tabRow, items);
  }

  document.getElementById("btn-dressup-play").onclick = () => { persist(); onPlay(); };
  document.getElementById("btn-dressup-back").onclick = onBack;
  paint();
}
