import { OUTFITS } from "./paper.js";
import { mountPreview } from "./character.js";
import { loadSave, writeSave } from "./storage.js";

const CATEGORIES = [
  { key: "top", list: OUTFITS.tops, field: "tops" },
  { key: "bottom", list: OUTFITS.bottoms, field: "bottoms" },
  { key: "hat", list: OUTFITS.hats, field: "hats" },
  { key: "accessory", list: OUTFITS.accessories, field: "accessories" },
];

export function initDressup(onPlay, onBack) {
  const save = loadSave();
  let outfit = { ...save.outfit };
  let tab = "top";
  const preview = document.getElementById("dressup-preview");
  const tabs = document.getElementById("dressup-tabs");
  const hint = document.getElementById("dressup-unlock-hint");

  function isUnlocked(item, data) {
    return data.bestScore >= item.unlock || data.unlocks.includes(item.id);
  }

  function persist() {
    const data = loadSave();
    data.outfit = outfit;
    writeSave(data);
  }

  function render() {
    const data = loadSave();
    hint.textContent = `Best score: ${data.bestScore} — earn more to snip new outfits.`;
    mountPreview(preview, data.character, outfit);

    const tabRow = document.createElement("div");
    tabRow.className = "tab-row";
    for (const cat of CATEGORIES) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn-paper tab-btn";
      b.setAttribute("aria-selected", String(cat.key === tab));
      b.textContent = cat.key;
      b.onclick = () => {
        tab = cat.key;
        render();
      };
      tabRow.appendChild(b);
    }

    const items = document.createElement("div");
    items.className = "option-row";
    const cat = CATEGORIES.find((c) => c.key === tab);
    for (const item of cat.list) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "opt-chip";
      if (!isUnlocked(item, data)) btn.classList.add("locked");
      btn.setAttribute("aria-pressed", String(outfit[cat.key] === item.id));
      btn.textContent = item.label;
      btn.onclick = () => {
        if (!isUnlocked(item)) return;
        outfit[cat.key] = item.id;
        persist();
        render();
      };
      items.appendChild(btn);
    }

    tabs.replaceChildren(tabRow, items);
  }

  document.getElementById("btn-dressup-play").onclick = () => {
    persist();
    onPlay();
  };
  document.getElementById("btn-dressup-back").onclick = onBack;
  render();
}